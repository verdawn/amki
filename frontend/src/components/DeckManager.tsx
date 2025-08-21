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
      <div className="space-y-4 px-4 sm:px-0">
        <div className="flex flex-col space-y-3 sm:flex-row sm:justify-between sm:items-center sm:space-y-0">
          <div className="flex items-center space-x-3">
            <button
              onClick={() => setSelectedDeck(null)}
              className="text-blue-600 hover:text-blue-800 text-sm"
            >
              ← Back to Decks
            </button>
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900">{selectedDeck.name}</h2>
          </div>
          <button
            onClick={() => setShowWordSelector(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-3 sm:py-2 rounded-md text-sm font-medium min-h-[44px] sm:min-h-0"
          >
            Add Word
          </button>
        </div>

        {selectedDeck.description && (
          <div className="bg-blue-50 rounded-lg p-4">
            <p className="text-gray-700">{selectedDeck.description}</p>
          </div>
        )}

        {showWordSelector && (
          <div className="bg-white shadow rounded-lg p-4 sm:p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Add Word to Deck</h3>
            <div className="max-h-60 overflow-y-auto space-y-2">
              {words.filter(word => !selectedDeck.deck_words?.some(dw => dw.word.id === word.id)).map(word => (
                <div key={word.id} className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50">
                  <div>
                    <div className="font-semibold">{word.word}</div>
                    <div className="text-sm text-gray-600">{word.korean_def || word.english_def}</div>
                  </div>
                  <button
                    onClick={() => addWordToDeck(selectedDeck.id, word.id)}
                    className="bg-green-500 hover:bg-green-600 text-white px-3 py-1 rounded text-sm"
                  >
                    Add
                  </button>
                </div>
              ))}
            </div>
            <button
              onClick={() => setShowWordSelector(false)}
              className="mt-4 bg-gray-300 hover:bg-gray-400 text-gray-700 px-4 py-2 rounded text-sm"
            >
              Cancel
            </button>
          </div>
        )}

        <div className="bg-white shadow rounded-lg">
          <div className="px-4 sm:px-6 py-4 border-b">
            <h3 className="text-lg font-medium">Words in this deck ({selectedDeck.deck_words?.length || 0})</h3>
          </div>
          <div className="divide-y">
            {selectedDeck.deck_words?.map(deckWord => (
              <div key={deckWord.word.id} className="p-4 sm:p-6">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <h4 className="text-lg font-semibold text-gray-900">{deckWord.word.word}</h4>
                    {deckWord.word.korean_def && (
                      <p className="text-sm text-gray-700 mt-1">
                        <strong>Korean:</strong> {deckWord.word.korean_def}
                      </p>
                    )}
                    {deckWord.word.english_def && (
                      <p className="text-sm text-gray-700 mt-1">
                        <strong>English:</strong> {deckWord.word.english_def}
                      </p>
                    )}
                  </div>
                  <button
                    onClick={() => removeWordFromDeck(selectedDeck.id, deckWord.word.id)}
                    className="text-red-600 hover:text-red-800 text-sm ml-4"
                  >
                    Remove
                  </button>
                </div>
              </div>
            )) || (
              <div className="p-6 text-center text-gray-500">
                No words in this deck yet. Add some words above!
              </div>
            )}
          </div>
        </div>

        {error && (
          <div className="text-red-600 text-sm bg-red-50 p-3 rounded-md">{error}</div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-4 px-4 sm:px-0">
      <div className="flex flex-col space-y-3 sm:flex-row sm:justify-between sm:items-center sm:space-y-0">
        <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Your Decks</h2>
        <button
          onClick={() => setShowCreateForm(!showCreateForm)}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-3 sm:py-2 rounded-md text-sm font-medium min-h-[44px] sm:min-h-0"
        >
          {showCreateForm ? 'Cancel' : 'Create New Deck'}
        </button>
      </div>

      {showCreateForm && (
        <div className="bg-white shadow rounded-lg p-4 sm:p-6">
          <h3 className="text-lg sm:text-xl font-medium text-gray-900 mb-4">Create New Deck</h3>
          
          <form onSubmit={createDeck} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Name</label>
              <input
                type="text"
                value={newDeck.name}
                onChange={(e) => setNewDeck({ ...newDeck, name: e.target.value })}
                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 text-sm px-3 py-3 sm:py-2 border"
                required
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700">Description</label>
              <textarea
                value={newDeck.description}
                onChange={(e) => setNewDeck({ ...newDeck, description: e.target.value })}
                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 text-sm px-3 py-3 sm:py-2 border"
                rows={3}
              />
            </div>
            
            <div className="flex items-center">
              <input
                id="is_public"
                type="checkbox"
                checked={newDeck.is_public}
                onChange={(e) => setNewDeck({ ...newDeck, is_public: e.target.checked })}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <label htmlFor="is_public" className="ml-2 block text-sm text-gray-900">
                Make this deck public
              </label>
            </div>
            
            {error && (
              <div className="text-red-600 text-sm bg-red-50 p-3 rounded-md">{error}</div>
            )}
            
            <div className="flex flex-col space-y-3 sm:flex-row sm:space-y-0 sm:space-x-3">
              <button
                type="submit"
                disabled={loading}
                className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-3 sm:py-2 rounded-md text-sm font-medium disabled:bg-blue-400 min-h-[44px] sm:min-h-0 order-1"
              >
                {loading ? 'Creating...' : 'Create Deck'}
              </button>
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="bg-gray-300 hover:bg-gray-400 text-gray-700 px-4 py-3 sm:py-2 rounded-md text-sm font-medium min-h-[44px] sm:min-h-0 order-2"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {decks.map((deck) => (
          <div key={deck.id} className="bg-white shadow rounded-lg p-4 sm:p-6">
            <div className="flex flex-col space-y-2 sm:flex-row sm:justify-between sm:items-start sm:space-y-0 mb-3 sm:mb-2">
              <h3 className="text-lg font-semibold text-gray-900 cursor-pointer hover:text-blue-600" onClick={() => fetchDeckDetails(deck.id)}>{deck.name}</h3>
              <div className="flex space-x-2">
                <button
                  onClick={() => fetchDeckDetails(deck.id)}
                  className="text-blue-600 hover:text-blue-800 text-sm py-2 min-h-[44px] sm:min-h-0 flex items-center justify-center sm:justify-start"
                >
                  View
                </button>
                <button
                  onClick={() => deleteDeck(deck.id)}
                  className="text-red-600 hover:text-red-800 text-sm py-2 min-h-[44px] sm:min-h-0 flex items-center justify-center sm:justify-start"
                >
                  Delete
                </button>
              </div>
            </div>
            
            {deck.description && (
              <p className="text-gray-600 text-sm mb-3">{deck.description}</p>
            )}
            
            <div className="flex items-center justify-between text-sm text-gray-500">
              <span>{deck.deck_words?.length || 0} words</span>
              <span>{deck.is_public ? 'Public' : 'Private'}</span>
            </div>
          </div>
        ))}
        
        {decks.length === 0 && !showCreateForm && (
          <div className="col-span-full text-center py-8">
            <p className="text-gray-500 mb-4">No decks yet. Create your first deck!</p>
            <button
              onClick={() => setShowCreateForm(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-3 sm:py-2 rounded-md text-sm font-medium min-h-[44px] sm:min-h-0"
            >
              Create Your First Deck
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export default DeckManager