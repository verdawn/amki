export interface ParsedWord {
  word: string
  korean_def?: string
  english_def?: string
  pronunciation?: string
  etymology?: string
  synonyms?: string[]
  antonyms?: string[]
  derivatives?: Array<{ word: string; type: string }>
}

export interface ParseResult {
  words: ParsedWord[]
  errors: string[]
  totalLines: number
  skippedLines: number
}

/**
 * Parse CSV file with different column formats
 */
export async function parseCSVFile(file: File): Promise<ParseResult> {
  const result: ParseResult = {
    words: [],
    errors: [],
    totalLines: 0,
    skippedLines: 0
  }

  try {
    const text = await file.text()
    const lines = text.split('\n')
    result.totalLines = lines.length

    // Detect CSV format by examining the header
    const header = lines[0]?.toLowerCase().trim()
    let format: 'word_only' | 'word_with_definitions' | 'full_format' = 'word_only'

    if (header.includes('korean') || header.includes('english') || header.includes('pronunciation')) {
      format = header.includes('synonym') || header.includes('etymology') ? 'full_format' : 'word_with_definitions'
    }

    for (let i = format === 'word_only' ? 0 : 1; i < lines.length; i++) {
      const line = lines[i].trim()
      if (!line) {
        result.skippedLines++
        continue
      }

      try {
        const parsedWord = parseCSVLine(line, format)
        if (parsedWord) {
          result.words.push(parsedWord)
        } else {
          result.skippedLines++
        }
      } catch (error) {
        result.errors.push(`Line ${i + 1}: ${error instanceof Error ? error.message : '파싱 오류'}`)
        result.skippedLines++
      }
    }
  } catch (error) {
    result.errors.push(`파일 읽기 오류: ${error instanceof Error ? error.message : '알 수 없는 오류'}`)
  }

  return result
}

function parseCSVLine(line: string, format: 'word_only' | 'word_with_definitions' | 'full_format'): ParsedWord | null {
  // Simple CSV parsing (handles basic comma separation)
  const values = line.split(',').map(v => v.trim().replace(/^["']|["']$/g, ''))

  if (values.length === 0 || !values[0]) {
    return null
  }

  const word: ParsedWord = {
    word: values[0]
  }

  if (format === 'word_with_definitions' && values.length >= 2) {
    word.korean_def = values[1] || undefined
    word.english_def = values[2] || undefined
    word.pronunciation = values[3] || undefined
  } else if (format === 'full_format' && values.length >= 2) {
    word.korean_def = values[1] || undefined
    word.english_def = values[2] || undefined
    word.pronunciation = values[3] || undefined
    word.etymology = values[4] || undefined
    
    // Parse synonyms (comma-separated in a single field)
    if (values[5]) {
      word.synonyms = values[5].split(';').map(s => s.trim()).filter(s => s)
    }
    
    // Parse antonyms
    if (values[6]) {
      word.antonyms = values[6].split(';').map(a => a.trim()).filter(a => a)
    }
    
    // Parse derivatives (format: "word(type);word(type)")
    if (values[7]) {
      word.derivatives = values[7].split(';').map(d => {
        const match = d.trim().match(/^(.+?)\((.+?)\)$/)
        return match ? { word: match[1].trim(), type: match[2].trim() } : { word: d.trim(), type: 'unknown' }
      }).filter(d => d.word)
    }
  }

  return word
}

/**
 * Parse JSON file with different structures
 */
export async function parseJSONFile(file: File): Promise<ParseResult> {
  const result: ParseResult = {
    words: [],
    errors: [],
    totalLines: 0,
    skippedLines: 0
  }

  try {
    const text = await file.text()
    const data = JSON.parse(text)

    if (Array.isArray(data)) {
      result.totalLines = data.length
      
      for (let i = 0; i < data.length; i++) {
        try {
          const item = data[i]
          const parsedWord = parseJSONItem(item, i + 1)
          if (parsedWord) {
            result.words.push(parsedWord)
          } else {
            result.skippedLines++
          }
        } catch (error) {
          result.errors.push(`Item ${i + 1}: ${error instanceof Error ? error.message : '파싱 오류'}`)
          result.skippedLines++
        }
      }
    } else if (typeof data === 'object' && data.words && Array.isArray(data.words)) {
      // Handle format: { words: [...] }
      result.totalLines = data.words.length
      
      for (let i = 0; i < data.words.length; i++) {
        try {
          const item = data.words[i]
          const parsedWord = parseJSONItem(item, i + 1)
          if (parsedWord) {
            result.words.push(parsedWord)
          } else {
            result.skippedLines++
          }
        } catch (error) {
          result.errors.push(`Word ${i + 1}: ${error instanceof Error ? error.message : '파싱 오류'}`)
          result.skippedLines++
        }
      }
    } else {
      result.errors.push('지원되지 않는 JSON 형식입니다. 단어 배열 또는 {words: [...]} 형식이어야 합니다.')
    }
  } catch (error) {
    result.errors.push(`JSON 파싱 오류: ${error instanceof Error ? error.message : '알 수 없는 오류'}`)
  }

  return result
}

function parseJSONItem(item: any, index: number): ParsedWord | null {
  if (typeof item === 'string') {
    return { word: item }
  }

  if (typeof item === 'object' && item !== null) {
    const word: ParsedWord = {
      word: item.word || item.english || item.term || item.vocabulary
    }

    if (!word.word) {
      throw new Error(`단어가 없습니다 (지원되는 키: word, english, term, vocabulary)`)
    }

    // Map various possible field names
    word.korean_def = item.korean_def || item.korean || item.meaning || item.definition_ko
    word.english_def = item.english_def || item.definition || item.definition_en || item.meaning_en
    word.pronunciation = item.pronunciation || item.phonetic || item.ipa
    word.etymology = item.etymology || item.origin || item.history

    // Handle synonyms
    if (item.synonyms) {
      if (Array.isArray(item.synonyms)) {
        word.synonyms = item.synonyms.filter((s: any) => typeof s === 'string')
      } else if (typeof item.synonyms === 'string') {
        word.synonyms = item.synonyms.split(',').map((s: string) => s.trim()).filter(s => s)
      }
    }

    // Handle antonyms
    if (item.antonyms) {
      if (Array.isArray(item.antonyms)) {
        word.antonyms = item.antonyms.filter((a: any) => typeof a === 'string')
      } else if (typeof item.antonyms === 'string') {
        word.antonyms = item.antonyms.split(',').map((a: string) => a.trim()).filter(a => a)
      }
    }

    // Handle derivatives
    if (item.derivatives) {
      if (Array.isArray(item.derivatives)) {
        word.derivatives = item.derivatives.map((d: any) => {
          if (typeof d === 'string') {
            return { word: d, type: 'unknown' }
          } else if (typeof d === 'object' && d.word) {
            return { word: d.word, type: d.type || d.pos || d.part_of_speech || 'unknown' }
          }
          return null
        }).filter((d: any) => d !== null)
      }
    }

    return word
  }

  throw new Error(`지원되지 않는 데이터 형식`)
}

/**
 * Parse simple text file (one word per line)
 */
export async function parseTextFile(file: File): Promise<ParseResult> {
  const result: ParseResult = {
    words: [],
    errors: [],
    totalLines: 0,
    skippedLines: 0
  }

  try {
    const text = await file.text()
    const lines = text.split('\n')
    result.totalLines = lines.length

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim()
      if (!line) {
        result.skippedLines++
        continue
      }

      // Simple validation for English words
      if (!/^[a-zA-Z\s\-']+$/.test(line)) {
        result.errors.push(`Line ${i + 1}: "${line}"은 유효한 영어 단어가 아닙니다`)
        result.skippedLines++
        continue
      }

      result.words.push({ word: line })
    }
  } catch (error) {
    result.errors.push(`파일 읽기 오류: ${error instanceof Error ? error.message : '알 수 없는 오류'}`)
  }

  return result
}

/**
 * Auto-detect file format and parse accordingly
 */
export async function parseWordFile(file: File): Promise<ParseResult> {
  const fileName = file.name.toLowerCase()
  
  if (fileName.endsWith('.csv')) {
    return parseCSVFile(file)
  } else if (fileName.endsWith('.json')) {
    return parseJSONFile(file)
  } else if (fileName.endsWith('.txt')) {
    return parseTextFile(file)
  } else {
    return {
      words: [],
      errors: [`지원되지 않는 파일 형식: ${fileName.split('.').pop()}`],
      totalLines: 0,
      skippedLines: 0
    }
  }
}

/**
 * Validate parsed words
 */
export function validateWords(words: ParsedWord[]): { valid: ParsedWord[]; invalid: Array<{ word: ParsedWord; reason: string }> } {
  const valid: ParsedWord[] = []
  const invalid: Array<{ word: ParsedWord; reason: string }> = []

  for (const word of words) {
    if (!word.word || word.word.trim().length === 0) {
      invalid.push({ word, reason: '단어가 비어있습니다' })
      continue
    }

    if (word.word.length > 100) {
      invalid.push({ word, reason: '단어가 너무 깁니다 (100자 제한)' })
      continue
    }

    if (!/^[a-zA-Z\s\-']+$/.test(word.word)) {
      invalid.push({ word, reason: '유효한 영어 단어가 아닙니다' })
      continue
    }

    valid.push(word)
  }

  return { valid, invalid }
}

/**
 * Remove duplicate words
 */
export function removeDuplicates(words: ParsedWord[]): ParsedWord[] {
  const seen = new Set<string>()
  const unique: ParsedWord[] = []

  for (const word of words) {
    const key = word.word.toLowerCase().trim()
    if (!seen.has(key)) {
      seen.add(key)
      unique.push(word)
    }
  }

  return unique
}

/**
 * Generate sample CSV content for download template
 */
export function generateCSVTemplate(): string {
  const headers = ['word', 'korean_def', 'english_def', 'pronunciation', 'etymology', 'synonyms', 'antonyms', 'derivatives']
  const sampleRows = [
    ['apple', '사과', 'A round fruit that grows on trees', '/ˈæpəl/', 'Old English æppel', 'fruit', 'vegetable', 'apples(noun)'],
    ['beautiful', '아름다운', 'Having qualities that delight the senses', '/ˈbjuːtɪfʊl/', 'Middle English beaute', 'pretty;gorgeous', 'ugly;hideous', 'beauty(noun);beautifully(adverb)'],
    ['computer', '컴퓨터', 'An electronic device for processing data', '/kəmˈpjuːtər/', 'Latin computare', 'machine;device', '', 'computing(noun);computational(adjective)']
  ]

  return [headers.join(','), ...sampleRows.map(row => row.join(','))].join('\n')
}

/**
 * Generate sample JSON content for download template
 */
export function generateJSONTemplate(): string {
  const sampleData = {
    words: [
      {
        word: 'example',
        korean_def: '예시',
        english_def: 'A thing characteristic of its kind or illustrating a general rule',
        pronunciation: '/ɪɡˈzɑːmpəl/',
        etymology: 'Latin exemplum',
        synonyms: ['instance', 'sample'],
        antonyms: [],
        derivatives: [
          { word: 'exemplary', type: 'adjective' },
          { word: 'exemplify', type: 'verb' }
        ]
      },
      {
        word: 'knowledge',
        korean_def: '지식',
        english_def: 'Facts, information, and skills acquired through experience or education',
        pronunciation: '/ˈnɒlɪdʒ/',
        synonyms: ['wisdom', 'understanding'],
        antonyms: ['ignorance']
      }
    ]
  }

  return JSON.stringify(sampleData, null, 2)
}