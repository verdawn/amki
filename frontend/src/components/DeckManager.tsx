import { useState, useEffect } from 'react'

interface Deck {
  id: number
  name: string
  description: string
  is_public: boolean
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

  useEffect(() => {
    fetchDecks()
    fetchWords()
  }, [])

  const fetchDecks = async () => {
    try {
      const response = await fetch('http://192.168.0.202:8081/api/decks', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      if (response.ok) {
        const data = await response.json()
        setDecks(data)
      } else {
        setError('Failed to fetch decks')
      }
    } catch (error) {
      setError('Network error')
    }
  }

  const createDeck = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      const response = await fetch('http://192.168.0.202:8081/api/decks', {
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
      const response = await fetch('http://192.168.0.202:8081/api/words', {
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
      const response = await fetch(`http://192.168.0.202:8081/api/decks/${deckId}`, {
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
      const response = await fetch(`http://192.168.0.202:8081/api/decks/${deckId}/words`, {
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
      const response = await fetch(`http://192.168.0.202:8081/api/decks/${deckId}/words/${wordId}`, {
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
      const response = await fetch(`http://192.168.0.202:8081/api/decks/${deckId}`, {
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

  if (selectedDeck) {
    return (
      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <div className="flex items-center space-x-3">
            <button
              onClick={() => setSelectedDeck(null)}
              className="text-gray-600 hover:text-black text-sm"
            >
              ← 덱 목록으로
            </button>
            <h2 className="text-xl font-bold text-black">{selectedDeck.name}</h2>
          </div>
          <button
            onClick={() => setShowWordSelector(true)}
            className="bg-black text-white px-3 py-2 rounded-md text-sm hover:bg-gray-800"
          >
            단어 추가
          </button>
        </div>

        {selectedDeck.description && (
          <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
            <p className="text-gray-700">{selectedDeck.description}</p>
          </div>
        )}

        {showWordSelector && (
          <div className="border border-gray-200 rounded-lg p-4">
            <h3 className="text-lg font-medium text-black mb-4">덱에 단어 추가</h3>
            <div className="max-h-60 overflow-y-auto space-y-2">
              {words.filter(word => !selectedDeck.deck_words?.some(dw => dw.word.id === word.id)).map(word => (
                <div key={word.id} className="flex items-center justify-between p-3 border border-gray-200 rounded-lg hover:bg-gray-50">
                  <div>
                    <div className="font-medium">{word.word}</div>
                    <div className="text-sm text-gray-600">{word.korean_def || word.english_def}</div>
                  </div>
                  <button
                    onClick={() => addWordToDeck(selectedDeck.id, word.id)}
                    className="bg-green-500 hover:bg-green-600 text-white px-3 py-1 rounded text-sm"
                  >
                    추가
                  </button>
                </div>
              ))}
            </div>
            <button
              onClick={() => setShowWordSelector(false)}
              className="mt-4 border border-gray-300 hover:bg-gray-50 px-4 py-2 rounded text-sm"
            >
              취소
            </button>
          </div>
        )}

        <div className="border border-gray-200 rounded-lg">
          <div className="px-4 py-3 border-b border-gray-200">
            <h3 className="font-medium">덱 단어 목록 ({selectedDeck.deck_words?.length || 0}개)</h3>
          </div>
          <div className="divide-y divide-gray-200">
            {selectedDeck.deck_words?.map(deckWord => (
              <div key={deckWord.word.id} className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <h4 className="font-medium text-black">{deckWord.word.word}</h4>
                    {deckWord.word.korean_def && (
                      <p className="text-sm text-gray-600 mt-1">
                        <span className="font-medium">한국어:</span> {deckWord.word.korean_def}
                      </p>
                    )}
                    {deckWord.word.english_def && (
                      <p className="text-sm text-gray-600 mt-1">
                        <span className="font-medium">English:</span> {deckWord.word.english_def}
                      </p>
                    )}
                  </div>
                  <button
                    onClick={() => removeWordFromDeck(selectedDeck.id, deckWord.word.id)}
                    className="text-red-600 hover:text-red-800 text-sm ml-4"
                  >
                    제거
                  </button>
                </div>
              </div>
            )) || (
              <div className="p-6 text-center text-gray-500">
                덱에 단어가 없습니다. 위에서 단어를 추가해보세요!
              </div>
            )}
          </div>
        </div>

        {error && (
          <div className="text-red-600 text-sm bg-red-50 border border-red-200 p-3 rounded-md">{error}</div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-bold text-black">내 덱 목록</h2>
        <button
          onClick={() => setShowCreateForm(!showCreateForm)}
          className="bg-black text-white px-3 py-2 rounded-md text-sm hover:bg-gray-800"
        >
          {showCreateForm ? '취소' : '새 덱 만들기'}
        </button>
      </div>

      {showCreateForm && (
        <div className="border border-gray-200 rounded-lg p-4">
          <h3 className="text-lg font-medium text-black mb-4">새 덱 만들기</h3>
          
          <form onSubmit={createDeck} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">덱 이름</label>
              <input
                type="text"
                value={newDeck.name}
                onChange={(e) => setNewDeck({ ...newDeck, name: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-black focus:border-black"
                required
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">설명</label>
              <textarea
                value={newDeck.description}
                onChange={(e) => setNewDeck({ ...newDeck, description: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-black focus:border-black"
                rows={3}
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
              <div className="text-red-600 text-sm bg-red-50 border border-red-200 p-3 rounded-md">{error}</div>
            )}
            
            <div className="flex space-x-3">
              <button
                type="submit"
                disabled={loading}
                className="bg-black text-white px-4 py-2 rounded-md text-sm hover:bg-gray-800 disabled:opacity-50"
              >
                {loading ? '만드는 중...' : '덱 만들기'}
              </button>
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="border border-gray-300 px-4 py-2 rounded-md text-sm hover:bg-gray-50"
              >
                취소
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {decks.map((deck) => (
          <div key={deck.id} className="border border-gray-200 rounded-lg p-4">
            <div className="flex justify-between items-start mb-2">
              <h3 className="font-medium text-black cursor-pointer hover:text-gray-600" onClick={() => fetchDeckDetails(deck.id)}>{deck.name}</h3>
              <div className="flex space-x-2">
                <button
                  onClick={() => fetchDeckDetails(deck.id)}
                  className="text-gray-600 hover:text-black text-sm"
                >
                  보기
                </button>
                <button
                  onClick={() => deleteDeck(deck.id)}
                  className="text-red-600 hover:text-red-800 text-sm"
                >
                  삭제
                </button>
              </div>
            </div>
            
            {deck.description && (
              <p className="text-gray-600 text-sm mb-3">{deck.description}</p>
            )}
            
            <div className="flex items-center justify-between text-sm text-gray-500">
              <span>{deck.deck_words?.length || 0}개 단어</span>
              <span className={`px-2 py-1 rounded text-xs ${
                deck.is_public ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
              }`}>
                {deck.is_public ? '공개' : '비공개'}
              </span>
            </div>
          </div>
        ))}
        
        {decks.length === 0 && !showCreateForm && (
          <div className="col-span-full text-center py-8">
            <p className="text-gray-500 mb-4">덱이 없습니다. 첫 번째 덱을 만들어보세요!</p>
            <button
              onClick={() => setShowCreateForm(true)}
              className="bg-black text-white px-4 py-2 rounded-md text-sm hover:bg-gray-800"
            >
              첫 덱 만들기
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export default DeckManager