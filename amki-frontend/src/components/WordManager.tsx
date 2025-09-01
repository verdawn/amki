import React, { useState, useEffect, useRef } from 'react'
import { EnhancedWordAPI } from '../services/enhanced-word-api'
import { WordHelpers } from '../utils/word-helpers'
import type { WordTypeEnum } from '../types/enhanced-word'

interface Word {
  id: number
  word: string
  korean_def: string
  english_def: string
  pronunciation: string
  etymology: string
  synonyms: Array<{ synonym: string }>
  antonyms: Array<{ antonym: string }>
  derivatives: Array<{ derivative: string; type: string }>
  user_progress?: {
    familiarity: number
    review_count: number
    correct_count: number
  }
  word_types?: Array<{ type: string; is_primary: boolean }>
  word_metadata?: {
    category?: string
  }
}

interface WordManagerProps {
  token: string
}

const WordManager: React.FC<WordManagerProps> = ({ token }) => {
  const [words, setWords] = useState<Word[]>([])
  const [expandedWords, setExpandedWords] = useState<Set<number>>(new Set())
  
  // Filter states
  const [searchTerm, setSearchTerm] = useState('')
  const [filterWordType, setFilterWordType] = useState<WordTypeEnum | ''>('')
  const [filterCategory, setFilterCategory] = useState<string>('')
  const [showFilters, setShowFilters] = useState(false)
  const [editingWord, setEditingWord] = useState<number | null>(null)
  const [editForm, setEditForm] = useState({
    korean_def: '',
    english_def: '',
    etymology: '',
    pronunciation: '',
    synonyms: [] as string[],
    antonyms: [] as string[],
    derivatives: [] as { word: string; type: string }[],
    word_type: '' as WordTypeEnum | '',
    category: ''
  })
  
  // Pagination states
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage] = useState(10)
  const [totalPages, setTotalPages] = useState(1)
  const [totalWords, setTotalWords] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string>('')
  
  // Debounce timer ref
  const debounceTimer = useRef<number | null>(null)
  // AbortController ref to cancel previous requests
  const abortControllerRef = useRef<AbortController | null>(null)

  const fetchWords = async (page?: number) => {
    // Cancel previous request if still pending
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
    }
    
    // Create new abort controller
    const abortController = new AbortController()
    abortControllerRef.current = abortController
    setIsLoading(true)
    
    const targetPage = page || currentPage
    
    try {
      // Build query parameters
      const params = new URLSearchParams({
        page: targetPage.toString(),
        pageSize: itemsPerPage.toString(),
      })
      
      if (searchTerm) {
        params.append('search', searchTerm)
      }
      if (filterWordType) {
        params.append('wordType', filterWordType)
      }
      if (filterCategory) {
        params.append('category', filterCategory)
      }
      
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/words?${params.toString()}`, {
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json'
        },
        signal: abortController.signal
      })

      if (response.ok) {
        const data = await response.json()
        
        // Handle paginated response
        if (data.words !== undefined) {
          // Ensure words is an array
          const wordsArray = Array.isArray(data.words) ? data.words : []
          
          const processedWords = wordsArray.map((item: any) => {
            // Check if item has Word property
            if (item.Word) {
              return {
                ...item.Word,
                user_progress: item.UserProgress
              }
            }
            // If item itself is the word object
            return item
          })
          
          // 중복 ID 체크 및 디버깅
          const idCounts = new Map()
          processedWords.forEach(word => {
            const count = idCounts.get(word.id) || 0
            idCounts.set(word.id, count + 1)
          })
          
          const duplicates = Array.from(idCounts.entries()).filter(([id, count]) => count > 1)
          if (duplicates.length > 0) {
            console.error('❌ Duplicate word IDs found:', duplicates)
            console.error('Raw API response:', data)
          }
          
          // 중복 제거
          const uniqueWords = Array.from(new Map(processedWords.map(word => [word.id, word])).values())
          
          setWords(uniqueWords)
          setTotalWords(data.total || 0)
          setTotalPages(data.totalPages || 1)
        } else if (Array.isArray(data)) {
          // Fallback for old format (array response)
          setWords(data)
          setTotalWords(data.length)
          setTotalPages(Math.ceil(data.length / itemsPerPage))
        } else {
          // Unexpected format - set empty
          setWords([])
          setTotalWords(0)
          setTotalPages(1)
        }
      } else {
        setError('Failed to fetch words')
      }
    } catch (error) {
      // Ignore aborted requests
      if (error instanceof Error && error.name === 'AbortError') {
        console.log('Request aborted')
        return
      }
      setError('Network error')
    } finally {
      setIsLoading(false)
    }
  }

  // Unified effect for all API calls with request deduplication
  useEffect(() => {
    // Clear existing timer
    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current)
    }
    
    // For filter changes, debounce the request
    if (searchTerm || filterWordType || filterCategory) {
      debounceTimer.current = setTimeout(() => {
        // Only reset to page 1 if we're not already on page 1
        if (currentPage !== 1) {
          setCurrentPage(1)
        } else {
          fetchWords(1)
        }
      }, 500) // 500ms delay
    } else {
      // For page changes without filters, immediate request
      fetchWords(currentPage)
    }
    
    return () => {
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current)
      }
    }
  }, [currentPage, searchTerm, filterWordType, filterCategory, token])


  const toggleWordExpansion = (wordId: number) => {
    const newExpanded = new Set(expandedWords)
    if (newExpanded.has(wordId)) {
      newExpanded.delete(wordId)
    } else {
      newExpanded.add(wordId)
    }
    setExpandedWords(newExpanded)
  }

  const startEditing = (word: Word) => {
    setEditingWord(word.id)
    const primaryType = word.word_types?.find(t => t.is_primary)?.type || ''
    setEditForm({
      korean_def: word.korean_def || '',
      english_def: word.english_def || '',
      etymology: word.etymology || '',
      pronunciation: word.pronunciation || '',
      synonyms: word.synonyms?.map(s => s.synonym) || [],
      antonyms: word.antonyms?.map(a => a.antonym) || [],
      derivatives: word.derivatives?.map(d => ({ word: d.derivative, type: d.type })) || [],
      word_type: primaryType as WordTypeEnum | '',
      category: word.word_metadata?.category || ''
    })
    // Ensure the word is expanded when editing starts
    setExpandedWords(prev => new Set([...prev, word.id]))
  }

  const cancelEditing = () => {
    setEditingWord(null)
    setEditForm({ 
      korean_def: '', 
      english_def: '', 
      etymology: '', 
      pronunciation: '', 
      synonyms: [], 
      antonyms: [], 
      derivatives: [],
      word_type: '',
      category: ''
    })
  }

  const saveEdit = async (wordId: number) => {
    try {
      // Update basic word information
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/words/${wordId}`, {
        method: 'PUT',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          korean_def: editForm.korean_def,
          english_def: editForm.english_def,
          etymology: editForm.etymology,
          pronunciation: editForm.pronunciation,
          synonyms: editForm.synonyms.join(', '),
          antonyms: editForm.antonyms.join(', '),
          derivatives: editForm.derivatives.map(d => `${d.word} (${d.type})`).join(', ')
        })
      })

      if (response.ok) {
        // Update word type if specified
        if (editForm.word_type) {
          try {
            await EnhancedWordAPI.addWordType(wordId, {
              type: editForm.word_type,
              is_primary: true
            })
          } catch (error) {
            console.error('Failed to update word type:', error)
          }
        }
        
        // Update metadata if specified
        if (editForm.category) {
          try {
            await EnhancedWordAPI.updateWordMetadata(wordId, {
              category: editForm.category || undefined
            })
          } catch (error) {
            console.error('Failed to update metadata:', error)
          }
        }
        
        const updatedWord = await response.json()
        setWords(words.map(w => w.id === wordId ? updatedWord : w))
        setEditingWord(null)
        // Fetch updated word data to show new metadata
        fetchWords()
      } else {
        setError('Failed to update word')
      }
    } catch (error) {
      setError('Network error')
    }
  }

  const deleteWord = async (wordId: number) => {
    if (!confirm('정말로 이 단어를 삭제하시겠습니까?')) return

    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/words/${wordId}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json'
        }
      })

      if (response.ok) {
        setWords(words.filter(w => w.id !== wordId))
        setExpandedWords(prev => {
          const newSet = new Set(prev)
          newSet.delete(wordId)
          return newSet
        })
      } else {
        setError('Failed to delete word')
      }
    } catch (error) {
      setError('Network error')
    }
  }

  const addSynonym = (value: string) => {
    if (value.trim() && !editForm.synonyms.includes(value.trim())) {
      setEditForm(prev => ({
        ...prev,
        synonyms: [...prev.synonyms, value.trim()]
      }))
    }
  }

  const removeSynonym = (index: number) => {
    setEditForm(prev => ({
      ...prev,
      synonyms: prev.synonyms.filter((_, i) => i !== index)
    }))
  }

  const addAntonym = (value: string) => {
    if (value.trim() && !editForm.antonyms.includes(value.trim())) {
      setEditForm(prev => ({
        ...prev,
        antonyms: [...prev.antonyms, value.trim()]
      }))
    }
  }

  const removeAntonym = (index: number) => {
    setEditForm(prev => ({
      ...prev,
      antonyms: prev.antonyms.filter((_, i) => i !== index)
    }))
  }

  const addDerivative = (word: string, type: string) => {
    if (word.trim() && type.trim()) {
      const exists = editForm.derivatives.some(d => d.word === word.trim() && d.type === type.trim())
      if (!exists) {
        setEditForm(prev => ({
          ...prev,
          derivatives: [...prev.derivatives, { word: word.trim(), type: type.trim() }]
        }))
      }
    }
  }

  const removeDerivative = (index: number) => {
    setEditForm(prev => ({
      ...prev,
      derivatives: prev.derivatives.filter((_, i) => i !== index)
    }))
  }

  // No need for client-side filtering anymore - server handles it
  // Words are already filtered and paginated from the server

  const clearFilters = () => {
    setSearchTerm('')
    setFilterWordType('')
    setFilterCategory('')
  }

  return (
    <div className="h-full flex flex-col overflow-hidden">

      {/* Search and Filter Section */}
      <div className="bg-white border-b border-gray-200 p-3 flex-shrink-0">
        <div className="flex items-center space-x-2 mb-2">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="단어 검색..."
            className="flex-1 px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-black focus:border-black"
          />
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none ${
              showFilters ? 'bg-gray-100' : 'bg-white'
            } hover:bg-gray-50`}
          >
            필터 {showFilters ? '숨기기' : '보기'}
          </button>
          {(searchTerm || filterWordType || filterCategory) && (
            <button
              onClick={clearFilters}
              className="px-3 py-2 bg-red-100 text-red-600 border border-red-300 rounded text-sm hover:bg-red-200"
            >
              초기화
            </button>
          )}
        </div>
        
        {showFilters && (
          <div className="grid grid-cols-2 gap-2">
            <select
              value={filterWordType}
              onChange={(e) => setFilterWordType(e.target.value as WordTypeEnum | '')}
              className="px-2 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-black"
            >
              <option value="">모든 품사</option>
              <option value="noun">명사</option>
              <option value="verb">동사</option>
              <option value="adjective">형용사</option>
              <option value="adverb">부사</option>
              <option value="pronoun">대명사</option>
              <option value="preposition">전치사</option>
              <option value="conjunction">접속사</option>
              <option value="interjection">감탄사</option>
            </select>
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="px-2 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-black"
            >
              <option value="">모든 카테고리</option>
              <option value="academic">학술</option>
              <option value="business">비즈니스</option>
              <option value="casual">일상</option>
              <option value="technical">기술</option>
              <option value="medical">의학</option>
              <option value="legal">법률</option>
              <option value="scientific">과학</option>
              <option value="literary">문학</option>
              <option value="colloquial">구어체</option>
            </select>
          </div>
        )}
      </div>

      {/* Word List */}
      <div className="flex-1 overflow-y-auto">
        <div className="px-3 py-2 bg-gray-50 border-b border-gray-200 flex-shrink-0 flex justify-between items-center">
          <h2 className="text-sm font-medium text-black">내 단어 목록 ({totalWords}개)</h2>
          {currentPage > 1 || totalPages > 1 ? (
            <span className="text-xs text-gray-500">페이지 {currentPage}/{totalPages}</span>
          ) : (searchTerm || filterWordType || filterCategory) && (
            <span className="text-xs text-gray-500">전체: {words?.length || 0}개</span>
          )}
        </div>
        
        {/* Loading State */}
        {isLoading && (
          <div className="p-8 text-center">
            <div className="text-gray-500">단어를 불러오는 중...</div>
          </div>
        )}
        
        {/* Words List */}
        {!isLoading && (
        <div className="divide-y divide-gray-200">
          {words?.map((word) => {
            const isExpanded = expandedWords.has(word.id)
            const isEditing = editingWord === word.id
            
            return (
              <div key={word.id} className="p-2">
                <div 
                  className="flex items-center justify-between mb-1 cursor-pointer"
                  onClick={() => toggleWordExpansion(word.id)}
                >
                  <div className="flex items-center space-x-2">
                    <span className="text-black font-medium hover:text-gray-600">
                      {word.word}
                    </span>
                    {word.word_types?.find(t => t.is_primary) && (
                      <span className="text-xs text-blue-600 px-1.5 py-0.5 bg-blue-50 border border-blue-200 rounded">
                        {WordHelpers.formatWordTypeLabel(word.word_types.find(t => t.is_primary)?.type || '')}
                      </span>
                    )}
                    {word.word_metadata?.category && (
                      <span className="text-xs text-green-600 px-1.5 py-0.5 bg-green-50 border border-green-200 rounded">
                        {WordHelpers.formatCategoryLabel(word.word_metadata.category)}
                      </span>
                    )}
                    <span className="text-xs text-gray-500 px-1.5 py-0.5 bg-gray-100 rounded">
                      숙련도: {word.user_progress?.familiarity || 0}/5
                    </span>
                  </div>
                  <div className="flex items-center space-x-1" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => startEditing(word)}
                      className="text-gray-600 hover:text-black text-xs px-2 py-1 border border-gray-300 rounded hover:bg-gray-50"
                    >
                      수정
                    </button>
                    <button
                      onClick={() => deleteWord(word.id)}
                      className="text-red-600 hover:text-red-800 text-xs px-2 py-1 border border-red-300 rounded hover:bg-red-50"
                    >
                      삭제
                    </button>
                  </div>
                </div>
                
                {isExpanded && (
                  <div className="mt-1 space-y-1">
                    {isEditing ? (
                      <div className="space-y-2">
                        <div className="grid grid-cols-1 gap-2">
                          <div>
                            <label className="block text-xs font-medium text-gray-700 mb-1">한국어 정의</label>
                            <textarea
                              value={editForm.korean_def}
                              onChange={(e) => setEditForm({...editForm, korean_def: e.target.value})}
                              className="w-full text-xs border border-gray-300 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-black"
                              rows={2}
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-gray-700 mb-1">영어 정의</label>
                            <textarea
                              value={editForm.english_def}
                              onChange={(e) => setEditForm({...editForm, english_def: e.target.value})}
                              className="w-full text-xs border border-gray-300 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-black"
                              rows={2}
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-2 mb-2">
                            <div>
                              <label className="block text-xs font-medium text-gray-700 mb-1">어원</label>
                              <input
                                value={editForm.etymology}
                                onChange={(e) => setEditForm({...editForm, etymology: e.target.value})}
                                className="w-full text-xs border border-gray-300 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-black"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-gray-700 mb-1">발음</label>
                              <input
                                value={editForm.pronunciation}
                                onChange={(e) => setEditForm({...editForm, pronunciation: e.target.value})}
                                className="w-full text-xs border border-gray-300 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-black"
                              />
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-xs font-medium text-gray-700 mb-1">품사</label>
                              <select
                                value={editForm.word_type}
                                onChange={(e) => setEditForm({...editForm, word_type: e.target.value as WordTypeEnum | ''})}
                                className="w-full text-xs border border-gray-300 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-black"
                              >
                                <option value="">선택 안함</option>
                                <option value="noun">명사</option>
                                <option value="verb">동사</option>
                                <option value="adjective">형용사</option>
                                <option value="adverb">부사</option>
                                <option value="pronoun">대명사</option>
                                <option value="preposition">전치사</option>
                                <option value="conjunction">접속사</option>
                                <option value="interjection">감탄사</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-gray-700 mb-1">카테고리</label>
                              <select
                                value={editForm.category}
                                onChange={(e) => setEditForm({...editForm, category: e.target.value})}
                                className="w-full text-xs border border-gray-300 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-black"
                              >
                                <option value="">선택 안함</option>
                                <option value="academic">학술</option>
                                <option value="business">비즈니스</option>
                                <option value="casual">일상</option>
                                <option value="technical">기술</option>
                                <option value="medical">의학</option>
                                <option value="legal">법률</option>
                                <option value="scientific">과학</option>
                                <option value="literary">문학</option>
                                <option value="colloquial">구어체</option>
                              </select>
                            </div>
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">유의어</label>
                          <div className="border border-gray-300 rounded px-2 py-1 min-h-[1.5rem] flex flex-wrap gap-1 items-center">
                            {editForm.synonyms.map((synonym, index) => (
                              <span key={index} className="bg-gray-100 text-gray-800 px-2 py-1 rounded-full text-xs flex items-center gap-1">
                                {synonym}
                                <button
                                  type="button"
                                  onClick={() => removeSynonym(index)}
                                  className="text-blue-600 hover:text-blue-800 ml-1"
                                >
                                  ×
                                </button>
                              </span>
                            ))}
                            <input
                              type="text"
                              className="flex-1 min-w-[80px] border-none outline-none text-xs"
                              placeholder="유의어 추가..."
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ',') {
                                  e.preventDefault()
                                  addSynonym(e.currentTarget.value)
                                  e.currentTarget.value = ''
                                }
                              }}
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">반대어</label>
                          <div className="border border-gray-300 rounded px-2 py-1 min-h-[1.5rem] flex flex-wrap gap-1 items-center">
                            {editForm.antonyms.map((antonym, index) => (
                              <span key={index} className="bg-red-100 text-red-800 px-2 py-1 rounded-full text-xs flex items-center gap-1">
                                {antonym}
                                <button
                                  type="button"
                                  onClick={() => removeAntonym(index)}
                                  className="text-red-600 hover:text-red-800 ml-1"
                                >
                                  ×
                                </button>
                              </span>
                            ))}
                            <input
                              type="text"
                              className="flex-1 min-w-[80px] border-none outline-none text-xs"
                              placeholder="반대어 추가..."
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ',') {
                                  e.preventDefault()
                                  addAntonym(e.currentTarget.value)
                                  e.currentTarget.value = ''
                                }
                              }}
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">파생어</label>
                          <div className="space-y-2">
                            <div className="flex flex-wrap gap-1">
                              {editForm.derivatives.map((derivative, index) => (
                                <span key={index} className="bg-green-100 text-green-800 px-2 py-1 rounded-full text-xs flex items-center gap-1">
                                  {derivative.word} ({derivative.type})
                                  <button
                                    type="button"
                                    onClick={() => removeDerivative(index)}
                                    className="text-green-600 hover:text-green-800 ml-1"
                                  >
                                    ×
                                  </button>
                                </span>
                              ))}
                            </div>
                            <div className="flex gap-1">
                              <input
                                type="text"
                                placeholder="단어..."
                                className="flex-1 text-xs border border-gray-300 rounded px-2 py-1 derivative-input"
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault()
                                    const word = e.currentTarget.value
                                    const typeInput = e.currentTarget.nextElementSibling as HTMLInputElement
                                    if (word && typeInput?.value) {
                                      addDerivative(word, typeInput.value)
                                      e.currentTarget.value = ''
                                      typeInput.value = ''
                                    }
                                  }
                                }}
                              />
                              <input
                                type="text"
                                placeholder="품사..."
                                className="flex-1 text-xs border border-gray-300 rounded px-2 py-1 derivative-input"
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault()
                                    const type = e.currentTarget.value
                                    const wordInput = e.currentTarget.previousElementSibling as HTMLInputElement
                                    if (wordInput?.value && type) {
                                      addDerivative(wordInput.value, type)
                                      wordInput.value = ''
                                      e.currentTarget.value = ''
                                    }
                                  }
                                }}
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const inputs = document.querySelectorAll('.derivative-input') as NodeListOf<HTMLInputElement>
                                  const word = inputs[0]?.value
                                  const type = inputs[1]?.value
                                  if (word && type) {
                                    addDerivative(word, type)
                                    inputs[0].value = ''
                                    inputs[1].value = ''
                                  }
                                }}
                                className="bg-green-600 text-white px-2 py-1 rounded text-xs hover:bg-green-700"
                              >
                                추가
                              </button>
                            </div>
                          </div>
                        </div>
                        <div className="flex space-x-2 pt-2">
                          <button
                            onClick={() => saveEdit(word.id)}
                            className="bg-black text-white px-3 py-2 rounded text-xs hover:bg-gray-800 flex-1"
                          >
                            저장
                          </button>
                          <button
                            onClick={cancelEditing}
                            className="border border-gray-300 text-gray-700 px-3 py-2 rounded text-xs hover:bg-gray-50 flex-1"
                          >
                            취소
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-1">
                        <div className="flex items-center text-xs text-gray-500 space-x-3">
                          <span>숙련도: {word.user_progress?.familiarity || 0}/5</span>
                          <span>복습: {word.user_progress?.review_count || 0}회</span>
                          {word.word_metadata?.category && (
                            <span className="text-green-600">카테고리: {WordHelpers.formatCategoryLabel(word.word_metadata.category)}</span>
                          )}
                        </div>
                        
                        {word.pronunciation && (
                          <p className="text-xs text-gray-600">
                            <strong>발음:</strong> {word.pronunciation}
                          </p>
                        )}
                        
                        {word.korean_def && (
                          <p className="text-xs text-gray-700">
                            <strong>한국어:</strong> {word.korean_def}
                          </p>
                        )}
                        
                        {word.english_def && (
                          <p className="text-xs text-gray-700">
                            <strong>English:</strong> {word.english_def}
                          </p>
                        )}
                        
                        {word.etymology && (
                          <p className="text-xs text-gray-600">
                            <strong>어원:</strong> {word.etymology}
                          </p>
                        )}
                        
                        {word.synonyms && word.synonyms.length > 0 && (
                          <p className="text-xs text-gray-600">
                            <strong>유의어:</strong> {word.synonyms.map(s => s.synonym).join(', ')}
                          </p>
                        )}
                        
                        {word.antonyms && word.antonyms.length > 0 && (
                          <p className="text-xs text-gray-600">
                            <strong>반대어:</strong> {word.antonyms.map(a => a.antonym).join(', ')}
                          </p>
                        )}
                        
                        {word.derivatives && word.derivatives.length > 0 && (
                          <p className="text-xs text-gray-600">
                            <strong>파생어:</strong> {word.derivatives.map(d => `${d.derivative} (${d.type})`).join(', ')}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
          
          {(!words || words.length === 0) && !isLoading && (
            <div className="p-4 text-center text-gray-500">
              <div className="text-sm">아직 단어가 없습니다. 위에서 첫 번째 단어를 추가해보세요!</div>
            </div>
          )}
          
          {totalWords > 0 && words?.length === 0 && !isLoading && (
            <div className="p-4 text-center text-gray-500">
              <div className="text-sm">검색 조건에 맞는 단어가 없습니다.</div>
              <button
                onClick={clearFilters}
                className="mt-2 text-blue-600 hover:text-blue-800 text-sm underline"
              >
                필터 초기화
              </button>
            </div>
          )}
        </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="border-t border-gray-200 px-3 py-2 bg-white">
            <div className="flex items-center justify-center">
              <div className="flex items-center space-x-1">
                <button
                  onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                  disabled={currentPage === 1}
                  className="px-3 py-1 text-xs bg-gray-100 text-gray-700 rounded disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-200"
                >
                  이전
                </button>
                
                {/* Show page numbers with smart logic */}
                {(() => {
                  const pages = []
                  const range = 1 // Show 1 page on each side of current
                  
                  // Always show first page
                  if (currentPage > range + 2) {
                    pages.push(1)
                    if (currentPage > range + 3) {
                      pages.push('...')
                    }
                  }
                  
                  // Show pages around current page
                  for (let i = Math.max(1, currentPage - range); i <= Math.min(totalPages, currentPage + range); i++) {
                    pages.push(i)
                  }
                  
                  // Always show last page
                  if (currentPage < totalPages - range - 1) {
                    if (currentPage < totalPages - range - 2) {
                      pages.push('...')
                    }
                    pages.push(totalPages)
                  }
                  
                  return pages.map((page, index) => {
                    if (page === '...') {
                      return <span key={`ellipsis-${index}`} className="text-xs text-gray-400 px-1">...</span>
                    }
                    
                    return (
                      <button
                        key={page}
                        onClick={() => setCurrentPage(page)}
                        className={`px-2 py-1 text-xs rounded ${
                          currentPage === page
                            ? 'bg-black text-white'
                            : 'border border-gray-300 hover:bg-gray-50'
                        }`}
                      >
                        {page}
                      </button>
                    )
                  })
                })()}
                
                <button
                  onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                  disabled={currentPage === totalPages}
                  className="px-3 py-1 text-xs bg-gray-100 text-gray-700 rounded disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-200"
                >
                  다음
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default WordManager