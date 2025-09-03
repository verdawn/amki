import React, { useState, useEffect, useRef } from 'react'
import { WordAPI, type UserWord } from '../services/word-api'

interface WordManagerProps {
  token: string
}

const WordManager: React.FC<WordManagerProps> = () => {
  const [words, setWords] = useState<UserWord[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [filterCategory, setFilterCategory] = useState<string>('')
  const [showFilters, setShowFilters] = useState(false)
  
  // Add word form
  const [showAddForm, setShowAddForm] = useState(false)
  const [newWord, setNewWord] = useState({
    word: '',
    definition: ''
  })
  
  // Pagination states
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage] = useState(20)
  const [totalPages, setTotalPages] = useState(1)
  const [totalWords, setTotalWords] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string>('')
  
  // Debounce timer ref
  const debounceTimer = useRef<number | null>(null)

  const fetchWords = async (page?: number) => {
    setIsLoading(true)
    setError('')
    
    const targetPage = page || currentPage
    
    try {
      const params = {
        page: targetPage,
        limit: itemsPerPage,
        ...(searchTerm && { search: searchTerm }),
        ...(filterCategory && { category: filterCategory })
      }
      
      console.log('📡 Fetching words with params:', params)
      const data = await WordAPI.getWords(params)
      console.log('📦 Received data:', data)
      
      // Check if response has expected structure
      if (!data || typeof data !== 'object') {
        throw new Error('Invalid response format: expected object')
      }
      
      if (!data.words || !Array.isArray(data.words)) {
        throw new Error('Invalid response format: words should be an array')
      }
      
      // Handle both pagination object format and flat format
      const pagination = data.pagination || data
      
      setWords(data.words)
      setTotalWords(pagination.total || 0)
      // Check for both possible field names
      const totalPagesValue = 'totalPages' in pagination 
        ? pagination.totalPages 
        : 'total_pages' in pagination 
          ? pagination.total_pages 
          : 1
      setTotalPages(totalPagesValue || 1)
      setCurrentPage(pagination.page || targetPage)
      
    } catch (error) {
      console.error('❌ Error fetching words:', error)
      setError(error instanceof Error ? error.message : 'Failed to fetch words')
      setWords([])
      setTotalWords(0)
      setTotalPages(1)
    } finally {
      setIsLoading(false)
    }
  }

  // Add new word function
  const addWord = async () => {
    if (!newWord.word.trim()) {
      setError('Word is required')
      return
    }
    
    try {
      const createdWord = await WordAPI.createWord({
        word: newWord.word.trim(),
        definition: newWord.definition.trim() || undefined
      })
      
      // Add to current words list
      setWords(prev => [createdWord, ...prev])
      setTotalWords(prev => prev + 1)
      
      // Reset form
      setNewWord({ word: '', definition: '' })
      setShowAddForm(false)
      setError('')
      
    } catch (error) {
      console.error('Error adding word:', error)
      setError(error instanceof Error ? error.message : 'Failed to add word')
    }
  }

  // Delete word function
  const deleteWord = async (wordId: string, wordText: string) => {
    if (!confirm(`정말로 "${wordText}" 단어를 삭제하시겠습니까?`)) {
      return
    }
    
    try {
      await WordAPI.deleteWord(wordId)
      
      // Remove from current words list
      setWords(prev => prev.filter(w => w.id !== wordId))
      setTotalWords(prev => prev - 1)
      
      setError('')
      
    } catch (error) {
      console.error('Error deleting word:', error)
      setError(error instanceof Error ? error.message : 'Failed to delete word')
    }
  }

  // Unified effect for all API calls with request deduplication
  useEffect(() => {
    // Clear existing timer
    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current)
    }
    
    // For filter changes, debounce the request
    if (searchTerm || filterCategory) {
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
  }, [currentPage, searchTerm, filterCategory])

  const clearFilters = () => {
    setSearchTerm('')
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
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="px-3 py-2 bg-blue-500 text-white rounded text-sm hover:bg-blue-600"
          >
            단어 추가
          </button>
          {(searchTerm || filterCategory) && (
            <button
              onClick={clearFilters}
              className="px-3 py-2 bg-red-100 text-red-600 border border-red-300 rounded text-sm hover:bg-red-200"
            >
              초기화
            </button>
          )}
        </div>
        
        {showFilters && (
          <div className="grid grid-cols-1 gap-2">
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
        
        {/* Add Word Form */}
        {showAddForm && (
          <div className="mt-2 p-3 bg-blue-50 border border-blue-200 rounded">
            <h3 className="text-sm font-medium text-blue-800 mb-2">새 단어 추가</h3>
            <div className="space-y-2">
              <input
                type="text"
                value={newWord.word}
                onChange={(e) => setNewWord(prev => ({ ...prev, word: e.target.value }))}
                placeholder="단어 입력 (필수)"
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                required
              />
              <input
                type="text"
                value={newWord.definition}
                onChange={(e) => setNewWord(prev => ({ ...prev, definition: e.target.value }))}
                placeholder="정의 입력 (선택)"
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <div className="flex space-x-2">
                <button
                  onClick={addWord}
                  disabled={!newWord.word.trim()}
                  className="px-4 py-2 bg-blue-500 text-white rounded text-sm hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed"
                >
                  추가
                </button>
                <button
                  onClick={() => {
                    setShowAddForm(false)
                    setNewWord({ word: '', definition: '' })
                    setError('')
                  }}
                  className="px-4 py-2 bg-gray-500 text-white rounded text-sm hover:bg-gray-600"
                >
                  취소
                </button>
              </div>
            </div>
          </div>
        )}
        
        {/* Error Display */}
        {error && (
          <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded text-sm text-red-600">
            {error}
          </div>
        )}
      </div>

      {/* Word List */}
      <div className="flex-1 overflow-y-auto">
        <div className="px-3 py-2 bg-gray-50 border-b border-gray-200 flex-shrink-0 flex justify-between items-center">
          <h2 className="text-sm font-medium text-black">내 단어 목록 ({totalWords}개)</h2>
          {currentPage > 1 || totalPages > 1 ? (
            <span className="text-xs text-gray-500">페이지 {currentPage}/{totalPages}</span>
          ) : (searchTerm || filterCategory) && (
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
            {words?.map((word) => (
              <div key={word.id} className="p-3">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 mb-1">
                      <span className="text-black font-medium text-lg">
                        {word.word}
                      </span>
                      <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
                        {new Date(word.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    {word.definition && (
                      <div className="text-sm text-gray-700 mt-1">
                        {word.definition}
                      </div>
                    )}
                  </div>
                  <div className="flex-shrink-0">
                    <button
                      onClick={() => deleteWord(word.id, word.word)}
                      className="px-3 py-1 bg-red-100 text-red-600 border border-red-300 rounded text-sm hover:bg-red-200 focus:outline-none focus:ring-1 focus:ring-red-500"
                      title="단어 삭제"
                    >
                      삭제
                    </button>
                  </div>
                </div>
              </div>
            ))}
          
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
                
                {/* Show page numbers */}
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
                        onClick={() => setCurrentPage(page as number)}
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