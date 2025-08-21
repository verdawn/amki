import React, { useState } from 'react'
import { Button } from '../ui'
import { parseWordFile, validateWords, removeDuplicates, generateCSVTemplate, generateJSONTemplate, type ParsedWord, type ParseResult } from '../../utils/fileParser'

interface ImportStats {
  totalProcessed: number
  successfulImports: number
  skippedDuplicates: number
  failedImports: number
  errors: string[]
}

interface WordImportModalProps {
  isOpen: boolean
  onClose: () => void
  onImportComplete: () => void
  token: string
}

const WordImportModal: React.FC<WordImportModalProps> = ({
  isOpen,
  onClose,
  onImportComplete,
  token
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [importOptions, setImportOptions] = useState({
    skipDuplicates: true,
    autoGenerate: true,
    batchSize: 50
  })
  const [uploading, setUploading] = useState(false)
  const [importStats, setImportStats] = useState<ImportStats | null>(null)
  const [error, setError] = useState('')
  const [previewData, setPreviewData] = useState<ParsedWord[]>([])
  const [showPreview, setShowPreview] = useState(false)
  const [parseResult, setParseResult] = useState<ParseResult | null>(null)
  const [validationResult, setValidationResult] = useState<{ valid: ParsedWord[]; invalid: Array<{ word: ParsedWord; reason: string }> } | null>(null)

  if (!isOpen) return null

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    // File size validation (10MB limit)
    if (file.size > 10 * 1024 * 1024) {
      setError('파일 크기가 너무 큽니다. 10MB 이하의 파일을 선택해주세요.')
      return
    }

    setSelectedFile(file)
    setError('')
    setImportStats(null)
    setParseResult(null)
    setValidationResult(null)
    
    // Parse and validate file
    try {
      const result = await parseWordFile(file)
      setParseResult(result)
      
      if (result.errors.length > 0) {
        setError(`파싱 중 ${result.errors.length}개의 오류가 발생했습니다.`)
      }
      
      if (result.words.length > 0) {
        // Remove duplicates and validate
        const uniqueWords = removeDuplicates(result.words)
        const validation = validateWords(uniqueWords)
        setValidationResult(validation)
        
        // Show preview (first 10 valid words)
        setPreviewData(validation.valid.slice(0, 10))
        setShowPreview(true)
        
        if (validation.invalid.length > 0) {
          setError(prev => prev ? `${prev} ${validation.invalid.length}개의 유효하지 않은 단어가 발견되었습니다.` : `${validation.invalid.length}개의 유효하지 않은 단어가 발견되었습니다.`)
        }
      } else {
        setError('파일에서 유효한 단어를 찾을 수 없습니다.')
      }
    } catch (err) {
      setError('파일을 파싱할 수 없습니다: ' + (err instanceof Error ? err.message : '알 수 없는 오류'))
    }
  }

  const handleImport = async () => {
    if (!selectedFile) {
      setError('파일을 선택해주세요.')
      return
    }

    if (!validationResult || validationResult.valid.length === 0) {
      setError('가져올 유효한 단어가 없습니다.')
      return
    }

    setUploading(true)
    setError('')
    setImportStats(null)

    try {
      // Send parsed and validated words as JSON
      const wordsToImport = validationResult.valid.map(word => ({
        word: word.word,
        korean_def: word.korean_def || '',
        english_def: word.english_def || '',
        pronunciation: word.pronunciation || '',
        etymology: word.etymology || '',
        synonyms: word.synonyms ? word.synonyms.join(', ') : '',
        antonyms: word.antonyms ? word.antonyms.join(', ') : '',
        derivatives: word.derivatives ? word.derivatives.map(d => `${d.word} (${d.type})`).join(', ') : ''
      }))

      const response = await fetch('http://192.168.0.202:8081/admin/api/words/batch-import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          words: wordsToImport,
          skip_duplicates: importOptions.skipDuplicates,
          auto_generate: importOptions.autoGenerate,
          batch_size: importOptions.batchSize
        })
      })

      if (response.ok) {
        const result = await response.json()
        setImportStats({
          totalProcessed: result.total_processed || wordsToImport.length,
          successfulImports: result.successful_imports || 0,
          skippedDuplicates: result.skipped_duplicates || 0,
          failedImports: result.failed_imports || 0,
          errors: result.errors || []
        })
        onImportComplete()
      } else {
        const errorData = await response.json()
        setError(errorData.error || '가져오기에 실패했습니다.')
      }
    } catch (err) {
      setError('네트워크 오류가 발생했습니다.')
    } finally {
      setUploading(false)
    }
  }

  const handleClose = () => {
    setSelectedFile(null)
    setImportStats(null)
    setError('')
    setPreviewData([])
    setShowPreview(false)
    setParseResult(null)
    setValidationResult(null)
    onClose()
  }

  const downloadTemplate = (type: 'csv' | 'json') => {
    const content = type === 'csv' ? generateCSVTemplate() : generateJSONTemplate()
    const blob = new Blob([content], { type: type === 'csv' ? 'text/csv' : 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `word_import_template.${type}`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const getFileTypeIcon = (filename: string) => {
    const ext = filename.split('.').pop()?.toLowerCase()
    if (ext === 'csv') return '📊'
    if (ext === 'json') return '📄'
    if (ext === 'txt') return '📝'
    return '📁'
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-25 overflow-y-auto h-full w-full z-50">
      <div className="relative top-10 mx-auto p-6 border w-11/12 max-w-4xl shadow-lg rounded-lg bg-white">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-gray-200">
          <div className="flex items-center space-x-3">
            <div className="h-10 w-10 rounded-lg bg-blue-100 flex items-center justify-center">
              <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
            </div>
            <div>
              <h3 className="text-xl font-semibold text-gray-900">단어 일괄 가져오기</h3>
              <p className="text-sm text-gray-500">CSV, JSON, TXT 파일에서 단어를 가져옵니다</p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="mt-6 space-y-6">
          {/* Template Download Section */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <div className="flex items-start space-x-3">
              <svg className="w-5 h-5 text-blue-500 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
              </svg>
              <div className="flex-1">
                <h4 className="text-sm font-semibold text-blue-900 mb-2">템플릿 다운로드</h4>
                <p className="text-xs text-blue-700 mb-3">
                  올바른 형식으로 파일을 준비하려면 템플릿을 다운로드하세요.
                </p>
                <div className="flex space-x-2">
                  <button
                    onClick={() => downloadTemplate('csv')}
                    className="inline-flex items-center px-3 py-1 text-xs bg-white border border-blue-300 rounded text-blue-700 hover:bg-blue-50"
                  >
                    📊 CSV 템플릿
                  </button>
                  <button
                    onClick={() => downloadTemplate('json')}
                    className="inline-flex items-center px-3 py-1 text-xs bg-white border border-blue-300 rounded text-blue-700 hover:bg-blue-50"
                  >
                    📄 JSON 템플릿
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* File Upload Section */}
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                파일 선택
              </label>
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-gray-400 transition-colors">
                <input
                  type="file"
                  accept=".csv,.json,.txt"
                  onChange={handleFileSelect}
                  className="hidden"
                  id="file-upload"
                  disabled={uploading}
                />
                <label
                  htmlFor="file-upload"
                  className="cursor-pointer flex flex-col items-center space-y-2"
                >
                  <svg className="w-12 h-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                  </svg>
                  <span className="text-sm text-gray-600">
                    파일을 선택하거나 여기로 드래그하세요
                  </span>
                  <span className="text-xs text-gray-500">
                    CSV, JSON, TXT 파일만 지원됩니다
                  </span>
                </label>
              </div>

              {selectedFile && (
                <div className="mt-3 p-3 bg-gray-50 rounded-lg flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <span className="text-lg">{getFileTypeIcon(selectedFile.name)}</span>
                    <div>
                      <p className="text-sm font-medium text-gray-900">{selectedFile.name}</p>
                      <p className="text-xs text-gray-500">
                        {(selectedFile.size / 1024).toFixed(1)} KB
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setSelectedFile(null)
                      setPreviewData([])
                      setShowPreview(false)
                    }}
                    className="text-red-500 hover:text-red-700"
                    disabled={uploading}
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              )}
            </div>

            {/* Preview Section */}
            {showPreview && previewData.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-medium text-gray-700">파일 미리보기</h4>
                  {parseResult && validationResult && (
                    <div className="text-xs text-gray-500">
                      총 {parseResult.totalLines}줄 → 유효한 단어 {validationResult.valid.length}개
                    </div>
                  )}
                </div>
                <div className="bg-gray-50 rounded-lg p-4 border">
                  <div className="space-y-2">
                    {previewData.map((parsedWord, index) => (
                      <div key={index} className="border-b border-gray-200 pb-2 last:border-0">
                        <div className="flex items-center space-x-3">
                          <span className="text-xs text-gray-400 w-6">{index + 1}</span>
                          <span className="text-sm font-semibold text-gray-900">{parsedWord.word}</span>
                        </div>
                        {(parsedWord.korean_def || parsedWord.english_def) && (
                          <div className="ml-9 mt-1 space-y-1">
                            {parsedWord.korean_def && (
                              <div className="text-xs text-blue-600">🇰🇷 {parsedWord.korean_def}</div>
                            )}
                            {parsedWord.english_def && (
                              <div className="text-xs text-green-600">🇺🇸 {parsedWord.english_def}</div>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                    {validationResult && validationResult.valid.length > 10 && (
                      <div className="text-center text-xs text-gray-500 pt-2">
                        ... 그리고 {validationResult.valid.length - 10}개 더
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Validation Errors */}
            {validationResult && validationResult.invalid.length > 0 && (
              <div className="space-y-3">
                <h4 className="text-sm font-medium text-red-700">유효하지 않은 단어들 (처음 5개)</h4>
                <div className="bg-red-50 rounded-lg p-4 border border-red-200">
                  <div className="space-y-2">
                    {validationResult.invalid.slice(0, 5).map((item, index) => (
                      <div key={index} className="flex items-center justify-between">
                        <span className="text-sm text-red-800">{item.word.word}</span>
                        <span className="text-xs text-red-600 bg-red-100 px-2 py-1 rounded">{item.reason}</span>
                      </div>
                    ))}
                    {validationResult.invalid.length > 5 && (
                      <div className="text-center text-xs text-red-600 pt-2">
                        ... 그리고 {validationResult.invalid.length - 5}개 더
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Parse Errors */}
            {parseResult && parseResult.errors.length > 0 && (
              <div className="space-y-3">
                <h4 className="text-sm font-medium text-red-700">파싱 오류 (처음 5개)</h4>
                <div className="bg-red-50 rounded-lg p-4 border border-red-200">
                  <div className="space-y-1">
                    {parseResult.errors.slice(0, 5).map((error, index) => (
                      <div key={index} className="text-xs text-red-700">{error}</div>
                    ))}
                    {parseResult.errors.length > 5 && (
                      <div className="text-center text-xs text-red-600 pt-2">
                        ... 그리고 {parseResult.errors.length - 5}개 더
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Import Options */}
            <div className="space-y-4">
              <h4 className="text-sm font-medium text-gray-700">가져오기 옵션</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="flex items-center space-x-3">
                  <input
                    type="checkbox"
                    checked={importOptions.skipDuplicates}
                    onChange={(e) => setImportOptions(prev => ({
                      ...prev,
                      skipDuplicates: e.target.checked
                    }))}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    disabled={uploading}
                  />
                  <span className="text-sm text-gray-700">중복 단어 건너뛰기</span>
                </label>

                <label className="flex items-center space-x-3">
                  <input
                    type="checkbox"
                    checked={importOptions.autoGenerate}
                    onChange={(e) => setImportOptions(prev => ({
                      ...prev,
                      autoGenerate: e.target.checked
                    }))}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    disabled={uploading}
                  />
                  <span className="text-sm text-gray-700">정의 자동 생성</span>
                </label>
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700">
                  배치 크기: {importOptions.batchSize}
                </label>
                <input
                  type="range"
                  min="10"
                  max="100"
                  step="10"
                  value={importOptions.batchSize}
                  onChange={(e) => setImportOptions(prev => ({
                    ...prev,
                    batchSize: parseInt(e.target.value)
                  }))}
                  className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                  disabled={uploading}
                />
                <div className="flex justify-between text-xs text-gray-500">
                  <span>10 (느림, 안정적)</span>
                  <span>100 (빠름, 부하 높음)</span>
                </div>
              </div>
            </div>
          </div>

          {/* Error Display */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <div className="flex items-start space-x-2">
                <svg className="w-5 h-5 text-red-500 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <p className="text-sm text-red-700">{error}</p>
              </div>
            </div>
          )}

          {/* Import Results */}
          {importStats && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4">
              <h4 className="text-sm font-medium text-green-900 mb-3">가져오기 완료</h4>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-3">
                <div className="text-center">
                  <div className="text-lg font-semibold text-green-700">{importStats.totalProcessed}</div>
                  <div className="text-xs text-green-600">총 처리</div>
                </div>
                <div className="text-center">
                  <div className="text-lg font-semibold text-blue-700">{importStats.successfulImports}</div>
                  <div className="text-xs text-blue-600">성공</div>
                </div>
                <div className="text-center">
                  <div className="text-lg font-semibold text-yellow-700">{importStats.skippedDuplicates}</div>
                  <div className="text-xs text-yellow-600">중복 건너뜀</div>
                </div>
                <div className="text-center">
                  <div className="text-lg font-semibold text-red-700">{importStats.failedImports}</div>
                  <div className="text-xs text-red-600">실패</div>
                </div>
              </div>

              {importStats.errors.length > 0 && (
                <div className="mt-3">
                  <p className="text-sm font-medium text-red-900 mb-2">오류 목록:</p>
                  <div className="space-y-1 max-h-20 overflow-y-auto">
                    {importStats.errors.map((err, index) => (
                      <p key={index} className="text-xs text-red-700 bg-red-100 px-2 py-1 rounded">
                        {err}
                      </p>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Progress Indicator */}
          {uploading && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <div className="flex items-center space-x-3">
                <svg className="animate-spin h-5 w-5 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                <div>
                  <p className="text-sm font-medium text-blue-900">단어를 가져오는 중...</p>
                  <p className="text-xs text-blue-700">이 작업은 몇 분이 걸릴 수 있습니다.</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="mt-8 flex justify-end space-x-3 pt-4 border-t border-gray-200">
          <Button variant="ghost" onClick={handleClose} disabled={uploading}>
            {importStats ? '완료' : '취소'}
          </Button>
          {!importStats && (
            <Button
              variant="primary"
              onClick={handleImport}
              disabled={!selectedFile || uploading}
            >
              {uploading ? '가져오는 중...' : '가져오기 시작'}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

export default WordImportModal