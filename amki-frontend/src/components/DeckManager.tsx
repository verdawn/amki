import { useState, useEffect } from 'react'
import { publicDeckAPI, type PublicDeck } from '../services/public-deck-api'

interface Deck {
  id: number
  name: string
  description: string
  is_public: boolean
  user_id: number
  created_at: string
  updated_at: string
  is_own?: boolean
  original_creator?: string
  added_at?: string
  deck_words?: Array<{
    word: {
      id: number
      word: string
      korean_def: string
      english_def: string
    }
  }>
}

interface DeckManagerProps {
  token: string
}

const DeckManager: React.FC<DeckManagerProps> = ({ token }) => {
  // My Decks state
  const [decks, setDecks] = useState<Deck[]>([])
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [newDeck, setNewDeck] = useState({
    name: '',
    description: '',
    is_public: false
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [selectedDeck, setSelectedDeck] = useState<Deck | null>(null)
  const [words, setWords] = useState<any[]>([])
  const [showWordSelector, setShowWordSelector] = useState(false)
  
  // Public Decks state
  const [activeTab, setActiveTab] = useState<'my-decks' | 'public-decks'>('my-decks')
  const [publicDecks, setPublicDecks] = useState<PublicDeck[]>([])
  const [publicDecksLoading, setPublicDecksLoading] = useState(false)
  const [publicDecksError, setPublicDecksError] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [addingDeckId, setAddingDeckId] = useState<number | null>(null)

  console.log('DeckManager render - decks.length:', decks.length, 'publicDecks.length:', publicDecks.length)

  useEffect(() => {
    console.log('useEffect running, token available:', !!token, 'token length:', token?.length)
    if (token) {
      fetchDecks()
      fetchWords()
      fetchPublicDecks() // Pre-fetch public decks when component loads
    } else {
      console.log('Token not available yet, skipping API calls')
    }
  }, [token])

  const testConnectivity = async () => {
    try {
      console.log('Testing connectivity to backend health endpoint...')
      const response = await fetch('/health')
      console.log('Health check response status:', response.status)
      if (response.ok) {
        const data = await response.json()
        console.log('Health check data:', data)
        return true
      }
    } catch (error) {
      console.error('Health check failed:', error)
      return false
    }
    return false
  }

  const fetchDecks = async () => {
    console.log('fetchDecks called, token:', token ? token.substring(0, 20) + '...' : 'missing')
    console.log('Attempting to fetch from:', '/api/decks')
    
    if (!token) {
      console.error('No token available for API request')
      setError('Authentication token missing')
      return
    }

    // Test connectivity first
    const canConnect = await testConnectivity()
    if (!canConnect) {
      console.error('Cannot connect to backend server')
      setError('Cannot connect to backend server')
      return
    }

    console.log('Starting fetch request...')
    
    try {
      console.log('Creating fetch request with headers:', { 'Authorization': `Bearer ${token.substring(0, 10)}...` })
      
      const response = await fetch('/api/decks', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })

      console.log('API response received!')
      console.log('Response status:', response.status)
      console.log('Response ok:', response.ok)
      console.log('Response headers:', Object.fromEntries(response.headers.entries()))

      if (response.ok) {
        const data = await response.json()
        console.log('Fetched decks data:', data)
        console.log('Setting decks to:', data.length, 'items')
        console.log('📊 덱별 상세 정보:')
        data.forEach((deck: any, index: number) => {
          console.log(`  덱 ${index + 1}: ${deck.name} - ${deck.word_count}개 단어 (ID: ${deck.id})`)
        })
        setDecks(data)
      } else {
        const errorText = await response.text()
        console.log('API error response:', errorText)
        setError('Failed to fetch decks: ' + response.status)
      }
    } catch (error) {
      console.error('Network/fetch error details:', error)
      console.error('Error type:', typeof error)
      console.error('Error name:', error?.name)
      console.error('Error message:', error?.message)
      console.error('Error stack:', error?.stack)
      setError('Network error: ' + (error?.message || 'Unknown error'))
    }
  }

  const createDeck = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      const response = await fetch('/api/decks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(newDeck)
      })

      if (response.ok) {
        const deckData = await response.json()
        setDecks([deckData, ...decks])
        setNewDeck({ name: '', description: '', is_public: false })
        setShowCreateForm(false)
      } else {
        const data = await response.json()
        setError(data.error || 'Failed to create deck')
      }
    } catch (error) {
      setError('Network error')
    } finally {
      setLoading(false)
    }
  }

  const fetchWords = async () => {
    try {
      const response = await fetch('http://localhost:8081/api/words', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      if (response.ok) {
        const data = await response.json()
        setWords(data)
      }
    } catch (error) {
      console.error('Failed to fetch words:', error)
    }
  }

  const fetchDeckDetails = async (deckId: number) => {
    try {
      const response = await fetch(`http://localhost:8081/api/decks/${deckId}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      if (response.ok) {
        const data = await response.json()
        setSelectedDeck(data)
      } else {
        setError('Failed to fetch deck details')
      }
    } catch (error) {
      setError('Network error')
    }
  }

  const addWordToDeck = async (deckId: number, wordId: number) => {
    try {
      const response = await fetch(`http://localhost:8081/api/decks/${deckId}/words`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ word_id: wordId })
      })

      if (response.ok) {
        fetchDeckDetails(deckId)
        setShowWordSelector(false)
      } else {
        const data = await response.json()
        setError(data.error || 'Failed to add word to deck')
      }
    } catch (error) {
      setError('Network error')
    }
  }

  const removeWordFromDeck = async (deckId: number, wordId: number) => {
    try {
      const response = await fetch(`http://localhost:8081/api/decks/${deckId}/words/${wordId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      if (response.ok) {
        fetchDeckDetails(deckId)
      } else {
        setError('Failed to remove word from deck')
      }
    } catch (error) {
      setError('Network error')
    }
  }

  const deleteDeck = async (deckId: number) => {
    if (!confirm('Are you sure you want to delete this deck?')) return

    try {
      const response = await fetch(`http://localhost:8081/api/decks/${deckId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      if (response.ok) {
        setDecks(decks.filter(deck => deck.id !== deckId))
        if (selectedDeck && selectedDeck.id === deckId) {
          setSelectedDeck(null)
        }
      } else {
        setError('Failed to delete deck')
      }
    } catch (error) {
      setError('Network error')
    }
  }

  // Public Decks functions
  const fetchPublicDecks = async () => {
    try {
      setPublicDecksLoading(true)
      setPublicDecksError('')
      const response = await publicDeckAPI.getPublicDecks(token, 1, 20, searchQuery)
      setPublicDecks(response.decks)
    } catch (error) {
      setPublicDecksError('공개 덱을 가져올 수 없습니다.')
    } finally {
      setPublicDecksLoading(false)
    }
  }

  const handleAddDeck = async (deckId: number) => {
    try {
      setAddingDeckId(deckId)
      setError('')
      
      await publicDeckAPI.addPublicDeck(token, deckId)
      
      // Refresh my decks to show the added deck
      fetchDecks()
      
      // Show success message
      setError('')
      // Could add a success toast here
    } catch (error) {
      setError(error instanceof Error ? error.message : '덱 추가에 실패했습니다.')
    } finally {
      setAddingDeckId(null)
    }
  }

  const handleRemoveDeck = async (deckId: number) => {
    if (!confirm('이 덱을 내 목록에서 제거하시겠습니까?')) return

    try {
      await publicDeckAPI.removePublicDeck(token, deckId)
      
      // Refresh deck list
      fetchDecks()
      
      // Close deck details if it was open
      if (selectedDeck && selectedDeck.id === deckId) {
        setSelectedDeck(null)
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : '덱 제거에 실패했습니다.')
    }
  }

  const isPublicDeckAdded = (deckId: number) => {
    return decks.some(deck => deck.id === deckId && !deck.is_own)
  }

  if (selectedDeck) {
    return (
      <div className="h-full flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-white border-b border-gray-200 p-3 flex-shrink-0">
          <div className="flex justify-between items-center">
            <div className="flex items-center space-x-2">
              <button
                onClick={() => setSelectedDeck(null)}
                className="text-gray-600 hover:text-black text-sm"
              >
                ← 덱 목록
              </button>
              <h2 className="text-lg font-bold text-black">{selectedDeck.name}</h2>
            </div>
            <button
              onClick={() => setShowWordSelector(true)}
              className="bg-black text-white px-3 py-2 rounded text-sm hover:bg-gray-800"
            >
              단어 추가
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          {selectedDeck.description && (
            <div className="bg-gray-50 border-b border-gray-200 p-3 flex-shrink-0">
              <p className="text-sm text-gray-700">{selectedDeck.description}</p>
            </div>
          )}

          {showWordSelector && (
            <div className="border-b border-gray-200 p-3">
              <h3 className="text-sm font-medium text-black mb-3">덱에 단어 추가</h3>
              <div className="max-h-40 overflow-y-auto space-y-2 mb-3">
                {words.filter(word => !selectedDeck.deck_words?.some(dw => dw.word.id === word.id)).map(word => (
                  <div key={word.id} className="flex items-center justify-between p-2 border border-gray-200 rounded hover:bg-gray-50">
                    <div className="flex-1">
                      <div className="font-medium text-sm">{word.word}</div>
                      <div className="text-xs text-gray-600">{word.korean_def || word.english_def}</div>
                    </div>
                    <button
                      onClick={() => addWordToDeck(selectedDeck.id, word.id)}
                      className="bg-green-500 hover:bg-green-600 text-white px-2 py-1 rounded text-xs"
                    >
                      추가
                    </button>
                  </div>
                ))}
              </div>
              <button
                onClick={() => setShowWordSelector(false)}
                className="border border-gray-300 hover:bg-gray-50 px-3 py-2 rounded text-xs"
              >
                취소
              </button>
            </div>
          )}

          <div className="px-3 py-2 bg-gray-50 border-b border-gray-200 flex-shrink-0">
            <h3 className="text-sm font-medium">덱 단어 목록 ({selectedDeck.deck_words?.length || 0}개)</h3>
          </div>
          <div className="divide-y divide-gray-200">
            {selectedDeck.deck_words?.map(deckWord => (
              <div key={deckWord.word.id} className="p-3">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <h4 className="font-medium text-black">{deckWord.word.word}</h4>
                    {deckWord.word.korean_def && (
                      <p className="text-xs text-gray-600 mt-1">
                        <span className="font-medium">한국어:</span> {deckWord.word.korean_def}
                      </p>
                    )}
                    {deckWord.word.english_def && (
                      <p className="text-xs text-gray-600 mt-1">
                        <span className="font-medium">English:</span> {deckWord.word.english_def}
                      </p>
                    )}
                  </div>
                  <button
                    onClick={() => removeWordFromDeck(selectedDeck.id, deckWord.word.id)}
                    className="text-red-600 hover:text-red-800 text-xs ml-3 px-2 py-1 border border-red-300 rounded hover:bg-red-50"
                  >
                    제거
                  </button>
                </div>
              </div>
            )) || (
              <div className="p-4 text-center text-gray-500">
                <div className="text-sm">덱에 단어가 없습니다. 위에서 단어를 추가해보세요!</div>
              </div>
            )}
          </div>
        </div>

        {error && (
          <div className="text-red-600 text-xs bg-red-50 border-t border-red-200 p-3 flex-shrink-0">{error}</div>
        )}
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Header with Tabs */}
      <div className="bg-white border-b border-gray-200 flex-shrink-0">
        <div className="flex justify-between items-center p-3">
          <h2 className="text-lg font-bold text-black">덱 관리</h2>
          {activeTab === 'my-decks' && (
            <button
              onClick={() => setShowCreateForm(!showCreateForm)}
              className="bg-black text-white px-3 py-2 rounded text-sm hover:bg-gray-800"
            >
              {showCreateForm ? '취소' : '새 덱'}
            </button>
          )}
        </div>
        
        {/* Tab Navigation */}
        <div className="flex border-t border-gray-200">
          <button
            onClick={() => setActiveTab('my-decks')}
            className={`flex-1 py-3 px-4 text-sm font-medium border-b-2 ${
              activeTab === 'my-decks'
                ? 'border-black text-black bg-white'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            내 덱 ({decks.length})
          </button>
          <button
            onClick={() => setActiveTab('public-decks')}
            className={`flex-1 py-3 px-4 text-sm font-medium border-b-2 ${
              activeTab === 'public-decks'
                ? 'border-black text-black bg-white'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            공개 덱 ({publicDecks.length})
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {activeTab === 'my-decks' ? (
          <>
            {/* My Decks Content */}
            {showCreateForm && (
              <div className="border-b border-gray-200 p-3">
                <h3 className="text-sm font-medium text-black mb-3">새 덱 만들기</h3>
                
                <form onSubmit={createDeck} className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">덱 이름</label>
                    <input
                      type="text"
                      value={newDeck.name}
                      onChange={(e) => setNewDeck({ ...newDeck, name: e.target.value })}
                      className="w-full px-2 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-black focus:border-black"
                      required
                    />
                  </div>
                  
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">설명</label>
                    <textarea
                      value={newDeck.description}
                      onChange={(e) => setNewDeck({ ...newDeck, description: e.target.value })}
                      className="w-full px-2 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-black focus:border-black"
                      rows={2}
                    />
                  </div>
                  
                  <div className="flex items-center">
                    <input
                      id="is_public"
                      type="checkbox"
                      checked={newDeck.is_public}
                      onChange={(e) => setNewDeck({ ...newDeck, is_public: e.target.checked })}
                      className="h-4 w-4 border-gray-300 rounded focus:ring-black"
                    />
                    <label htmlFor="is_public" className="ml-2 block text-sm text-gray-900">
                      공개 덱으로 만들기
                    </label>
                  </div>
                  
                  {error && (
                    <div className="text-red-600 text-xs bg-red-50 border border-red-200 p-2 rounded">{error}</div>
                  )}
                  
                  <div className="flex space-x-2">
                    <button
                      type="submit"
                      disabled={loading}
                      className="bg-black text-white px-3 py-2 rounded text-xs hover:bg-gray-800 disabled:opacity-50 flex-1"
                    >
                      {loading ? '만드는 중...' : '덱 만들기'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCreateForm(false)}
                      className="border border-gray-300 px-3 py-2 rounded text-xs hover:bg-gray-50 flex-1"
                    >
                      취소
                    </button>
                  </div>
                </form>
              </div>
            )}

            <div className="p-3 space-y-3">
              {decks.map((deck) => (
                <div key={deck.id} className="border border-gray-200 rounded p-3">
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex-1">
                      <h3 className="font-medium text-black cursor-pointer hover:text-gray-600" onClick={() => fetchDeckDetails(deck.id)}>
                        {deck.name}
                      </h3>
                      {deck.original_creator && (
                        <p className="text-xs text-gray-500 mt-1">
                          만든 사람: {deck.original_creator}
                        </p>
                      )}
                    </div>
                    <div className="flex space-x-1">
                      <button
                        onClick={() => fetchDeckDetails(deck.id)}
                        className="text-gray-600 hover:text-black text-xs px-2 py-1 border border-gray-300 rounded hover:bg-gray-50"
                      >
                        보기
                      </button>
                      {deck.is_own ? (
                        <button
                          onClick={() => deleteDeck(deck.id)}
                          className="text-red-600 hover:text-red-800 text-xs px-2 py-1 border border-red-300 rounded hover:bg-red-50"
                        >
                          삭제
                        </button>
                      ) : (
                        <button
                          onClick={() => handleRemoveDeck(deck.id)}
                          className="text-orange-600 hover:text-orange-800 text-xs px-2 py-1 border border-orange-300 rounded hover:bg-orange-50"
                        >
                          제거
                        </button>
                      )}
                    </div>
                  </div>
                  
                  {deck.description && (
                    <p className="text-gray-600 text-xs mb-2">{deck.description}</p>
                  )}
                  
                  <div className="flex items-center justify-between text-xs text-gray-500">
                    <span>{deck.word_count || 0}개 단어</span>
                    <div className="flex items-center space-x-2">
                      {deck.added_at && (
                        <span>추가됨: {new Date(deck.added_at).toLocaleDateString()}</span>
                      )}
                      <span className={`px-2 py-1 rounded text-xs ${
                        deck.is_own 
                          ? (deck.is_public ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800')
                          : 'bg-blue-100 text-blue-800'
                      }`}>
                        {deck.is_own 
                          ? (deck.is_public ? '내 공개 덱' : '내 덱') 
                          : '공개 덱'
                        }
                      </span>
                    </div>
                  </div>
                </div>
              ))}
              
              {decks.length === 0 && !showCreateForm && (
                <div className="text-center py-6">
                  <p className="text-gray-500 mb-4 text-sm">덱이 없습니다. 첫 번째 덱을 만들어보세요!</p>
                  <button
                    onClick={() => setShowCreateForm(true)}
                    className="bg-black text-white px-4 py-2 rounded text-sm hover:bg-gray-800"
                  >
                    첫 덱 만들기
                  </button>
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            {/* Public Decks Content */}
            <div className="border-b border-gray-200 p-3">
              <div className="flex items-center space-x-2">
                <input
                  type="text"
                  placeholder="공개 덱 검색..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="flex-1 px-2 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-black focus:border-black"
                />
                <button
                  onClick={fetchPublicDecks}
                  className="bg-black text-white px-3 py-2 rounded text-sm hover:bg-gray-800"
                >
                  검색
                </button>
              </div>
            </div>

            {publicDecksLoading && (
              <div className="text-center py-6">
                <p className="text-gray-500 text-sm">공개 덱을 불러오는 중...</p>
              </div>
            )}

            {publicDecksError && (
              <div className="text-red-600 text-xs bg-red-50 border border-red-200 p-3">{publicDecksError}</div>
            )}

            <div className="p-3 space-y-3">
              {publicDecks.map((deck) => {
                const isAdded = isPublicDeckAdded(deck.id)
                const isAdding = addingDeckId === deck.id
                
                return (
                  <div key={deck.id} className="border border-gray-200 rounded p-3">
                    <div className="flex justify-between items-start mb-2">
                      <div className="flex-1">
                        <h3 className="font-medium text-black">{deck.name}</h3>
                        <p className="text-xs text-gray-500 mt-1">만든 사람: {deck.creator}</p>
                      </div>
                      {isAdded ? (
                        <div className="flex items-center text-xs text-green-600">
                          <span className="mr-2">✓ 이미 추가됨</span>
                        </div>
                      ) : (
                        <button
                          onClick={() => handleAddDeck(deck.id)}
                          disabled={isAdding}
                          className="bg-blue-600 text-white px-3 py-1 rounded text-xs hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {isAdding ? '추가 중...' : '내 덱에 추가'}
                        </button>
                      )}
                    </div>
                    
                    {deck.description && (
                      <p className="text-gray-600 text-xs mb-2">{deck.description}</p>
                    )}
                    
                    <div className="flex items-center justify-between text-xs text-gray-500">
                      <span>{deck.word_count}개 단어</span>
                      <span>{deck.usage_count}번 사용됨</span>
                    </div>
                  </div>
                )
              })}
              
              {!publicDecksLoading && publicDecks.length === 0 && (
                <div className="text-center py-6">
                  <p className="text-gray-500 text-sm">
                    {searchQuery ? '검색 결과가 없습니다.' : '사용 가능한 공개 덱이 없습니다.'}
                  </p>
                </div>
              )}
            </div>
          </>
        )}
      </div>

    </div>
  )
}

export default DeckManager