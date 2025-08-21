import { useState, useEffect } from 'react'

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
}

interface WordManagerProps {
  token: string
}

const WordManager: React.FC<WordManagerProps> = ({ token }) => {
  const [words, setWords] = useState<Word[]>([])
  const [newWord, setNewWord] = useState('')
  const [mode, setMode] = useState<'korean' | 'english'>('korean')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [expandedWords, setExpandedWords] = useState<Set<number>>(new Set())
  const [editingWord, setEditingWord] = useState<number | null>(null)
  const [editForm, setEditForm] = useState({
    korean_def: '',
    english_def: '',
    etymology: '',
    pronunciation: '',
    synonyms: [] as string[],
    antonyms: [] as string[],
    derivatives: [] as { word: string; type: string }[]
  })

  useEffect(() => {
    fetchWords()
  }, [])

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
      } else {
        setError('Failed to fetch words')
      }
    } catch (error) {
      setError('Network error')
    }
  }

  const addWord = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newWord.trim()) return

    setLoading(true)
    setError('')

    try {
      const response = await fetch('http://192.168.0.202:8081/api/words', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          word: newWord.trim(),
          mode: mode
        })
      })

      if (response.ok) {
        const newWordData = await response.json()
        setWords([newWordData, ...words])
        setNewWord('')
      } else {
        const data = await response.json()
        setError(data.error || 'Failed to add word')
      }
    } catch (error) {
      setError('Network error')
    } finally {
      setLoading(false)
    }
  }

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
    setEditForm({
      korean_def: word.korean_def || '',
      english_def: word.english_def || '',
      etymology: word.etymology || '',
      pronunciation: word.pronunciation || '',
      synonyms: word.synonyms?.map(s => s.synonym) || [],
      antonyms: word.antonyms?.map(a => a.antonym) || [],
      derivatives: word.derivatives?.map(d => ({ word: d.derivative, type: d.type })) || []
    })
    // Ensure the word is expanded when editing starts
    setExpandedWords(prev => new Set([...prev, word.id]))
  }

  const cancelEditing = () => {
    setEditingWord(null)
    setEditForm({ korean_def: '', english_def: '', etymology: '', pronunciation: '', synonyms: [], antonyms: [], derivatives: [] })
  }

  const saveEdit = async (wordId: number) => {
    try {
      const response = await fetch(`http://192.168.0.202:8081/api/words/${wordId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          ...editForm,
          synonyms: editForm.synonyms.join(', '),
          antonyms: editForm.antonyms.join(', '),
          derivatives: editForm.derivatives.map(d => `${d.word} (${d.type})`).join(', ')
        })
      })

      if (response.ok) {
        const updatedWord = await response.json()
        setWords(words.map(w => w.id === wordId ? updatedWord : w))
        setEditingWord(null)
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
      const response = await fetch(`http://192.168.0.202:8081/api/words/${wordId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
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

  return (
    <div className="space-y-4 px-4 sm:px-0">
      <div className="bg-white shadow rounded-lg p-4 sm:p-6">
        <h2 className="text-lg sm:text-xl font-medium text-gray-900 mb-4">Add New Word</h2>
        
        <form onSubmit={addWord} className="space-y-4">
          <div className="flex flex-col space-y-3 sm:flex-row sm:space-y-0 sm:space-x-4">
            <div className="flex-1">
              <input
                type="text"
                value={newWord}
                onChange={(e) => setNewWord(e.target.value)}
                placeholder="Enter English word..."
                className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 text-sm sm:text-sm px-3 py-3 sm:py-2 border"
                required
              />
            </div>
            <div className="sm:min-w-0">
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as 'korean' | 'english')}
                className="block w-full sm:w-auto border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 text-sm sm:text-sm px-3 py-3 sm:py-2 border"
              >
                <option value="korean">Korean Definition</option>
                <option value="english">English Definition</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-3 sm:py-2 rounded-md text-sm font-medium disabled:bg-blue-400 min-h-[44px] sm:min-h-0"
            >
              {loading ? 'Adding...' : 'Add Word'}
            </button>
          </div>
          
          {error && (
            <div className="text-red-600 text-sm bg-red-50 p-3 rounded-md">{error}</div>
          )}
        </form>
      </div>

      <div className="bg-white shadow rounded-lg">
        <div className="px-4 sm:px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg sm:text-xl font-medium text-gray-900">Your Words ({words?.length || 0})</h2>
        </div>
        
        <div className="divide-y divide-gray-200">
          {words?.map((word) => {
            const isExpanded = expandedWords.has(word.id)
            const isEditing = editingWord === word.id
            
            return (
              <div key={word.id} className="p-4 sm:p-6">
                <div 
                  className="flex items-center justify-between mb-2 cursor-pointer"
                  onClick={() => toggleWordExpansion(word.id)}
                >
                  <div className="flex items-center space-x-3">
                    <span className="text-blue-600 hover:text-blue-800 font-medium text-lg">
                      {word.word}
                    </span>
                  </div>
                  <div className="flex items-center space-x-2" onClick={(e) => e.stopPropagation()}>
                    <span className="text-xs text-gray-400">
                      {word.user_progress?.familiarity || 0}/5
                    </span>
                    <button
                      onClick={() => startEditing(word)}
                      className="text-blue-600 hover:text-blue-800 text-sm px-2 py-1 rounded border border-blue-200 hover:bg-blue-50"
                    >
                      수정
                    </button>
                    <button
                      onClick={() => deleteWord(word.id)}
                      className="text-red-600 hover:text-red-800 text-sm px-2 py-1 rounded border border-red-200 hover:bg-red-50"
                    >
                      삭제
                    </button>
                  </div>
                </div>
                
                {isExpanded && (
                  <div className="mt-3 space-y-2">
                    {isEditing ? (
                      <div className="space-y-3">
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">Korean Definition</label>
                          <textarea
                            value={editForm.korean_def}
                            onChange={(e) => setEditForm({...editForm, korean_def: e.target.value})}
                            className="w-full text-sm border border-gray-300 rounded px-2 py-1"
                            rows={2}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">English Definition</label>
                          <textarea
                            value={editForm.english_def}
                            onChange={(e) => setEditForm({...editForm, english_def: e.target.value})}
                            className="w-full text-sm border border-gray-300 rounded px-2 py-1"
                            rows={2}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">Etymology</label>
                          <input
                            value={editForm.etymology}
                            onChange={(e) => setEditForm({...editForm, etymology: e.target.value})}
                            className="w-full text-sm border border-gray-300 rounded px-2 py-1"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">Pronunciation</label>
                          <input
                            value={editForm.pronunciation}
                            onChange={(e) => setEditForm({...editForm, pronunciation: e.target.value})}
                            className="w-full text-sm border border-gray-300 rounded px-2 py-1"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">Synonyms</label>
                          <div className="border border-gray-300 rounded px-2 py-1 min-h-[2rem] flex flex-wrap gap-1 items-center">
                            {editForm.synonyms.map((synonym, index) => (
                              <span key={index} className="bg-blue-100 text-blue-800 px-2 py-1 rounded-full text-xs flex items-center gap-1">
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
                              className="flex-1 min-w-[100px] border-none outline-none text-sm"
                              placeholder="Add synonym..."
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
                          <label className="block text-xs font-medium text-gray-700 mb-1">Antonyms</label>
                          <div className="border border-gray-300 rounded px-2 py-1 min-h-[2rem] flex flex-wrap gap-1 items-center">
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
                              className="flex-1 min-w-[100px] border-none outline-none text-sm"
                              placeholder="Add antonym..."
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
                          <label className="block text-xs font-medium text-gray-700 mb-1">Derivatives</label>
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
                            <div className="flex gap-2">
                              <input
                                type="text"
                                placeholder="Word..."
                                className="flex-1 text-sm border border-gray-300 rounded px-2 py-1 derivative-input"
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
                                placeholder="Type (noun, verb, etc.)"
                                className="flex-1 text-sm border border-gray-300 rounded px-2 py-1 derivative-input"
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
                                className="bg-green-600 text-white px-3 py-1 rounded text-xs hover:bg-green-700"
                              >
                                Add
                              </button>
                            </div>
                          </div>
                        </div>
                        <div className="flex space-x-2">
                          <button
                            onClick={() => saveEdit(word.id)}
                            className="bg-blue-600 text-white px-3 py-1 rounded text-sm hover:bg-blue-700"
                          >
                            저장
                          </button>
                          <button
                            onClick={cancelEditing}
                            className="bg-gray-500 text-white px-3 py-1 rounded text-sm hover:bg-gray-600"
                          >
                            취소
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex items-center text-xs text-gray-500 space-x-4">
                          <span>Familiarity: {word.user_progress?.familiarity || 0}/5</span>
                          <span>Reviews: {word.user_progress?.review_count || 0}</span>
                        </div>
                        
                        {word.pronunciation && (
                          <p className="text-sm text-gray-600">
                            <strong>Pronunciation:</strong> {word.pronunciation}
                          </p>
                        )}
                        
                        {word.korean_def && (
                          <p className="text-sm text-gray-700">
                            <strong>Korean:</strong> {word.korean_def}
                          </p>
                        )}
                        
                        {word.english_def && (
                          <p className="text-sm text-gray-700">
                            <strong>English:</strong> {word.english_def}
                          </p>
                        )}
                        
                        {word.etymology && (
                          <p className="text-sm text-gray-600">
                            <strong>Etymology:</strong> {word.etymology}
                          </p>
                        )}
                        
                        {word.synonyms && word.synonyms.length > 0 && (
                          <p className="text-sm text-gray-600">
                            <strong>Synonyms:</strong> {word.synonyms.map(s => s.synonym).join(', ')}
                          </p>
                        )}
                        
                        {word.antonyms && word.antonyms.length > 0 && (
                          <p className="text-sm text-gray-600">
                            <strong>Antonyms:</strong> {word.antonyms.map(a => a.antonym).join(', ')}
                          </p>
                        )}
                        
                        {word.derivatives && word.derivatives.length > 0 && (
                          <p className="text-sm text-gray-600">
                            <strong>Derivatives:</strong> {word.derivatives.map(d => `${d.derivative} (${d.type})`).join(', ')}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
          
          {(!words || words.length === 0) && (
            <div className="p-6 sm:p-8 text-center text-gray-500">
              <div className="text-base">No words yet. Add your first word above!</div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default WordManager