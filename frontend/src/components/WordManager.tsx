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
    <div className="h-full flex flex-col overflow-hidden">
      {/* Header with Add Word */}
      <div className="bg-white border-b border-gray-200 p-3 flex-shrink-0">
        <form onSubmit={addWord} className="space-y-2">
          <div className="flex space-x-2">
            <input
              type="text"
              value={newWord}
              onChange={(e) => setNewWord(e.target.value)}
              placeholder="영어 단어 입력..."
              className="flex-1 px-2 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-black focus:border-black"
              required
            />
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as 'korean' | 'english')}
              className="px-2 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-black"
            >
              <option value="korean">한국어</option>
              <option value="english">English</option>
            </select>
            <button
              type="submit"
              disabled={loading}
              className="bg-black text-white px-3 py-2 rounded text-sm hover:bg-gray-800 disabled:opacity-50"
            >
              {loading ? '추가 중' : '추가'}
            </button>
          </div>
          
          {error && (
            <div className="text-red-600 text-xs bg-red-50 border border-red-200 p-2 rounded">{error}</div>
          )}
        </form>
      </div>

      {/* Word List */}
      <div className="flex-1 overflow-y-auto">
        <div className="px-3 py-2 bg-gray-50 border-b border-gray-200 flex-shrink-0">
          <h2 className="text-sm font-medium text-black">내 단어 목록 ({words?.length || 0}개)</h2>
        </div>
        
        <div className="divide-y divide-gray-200">
          {words?.map((word) => {
            const isExpanded = expandedWords.has(word.id)
            const isEditing = editingWord === word.id
            
            return (
              <div key={word.id} className="p-3">
                <div 
                  className="flex items-center justify-between mb-2 cursor-pointer"
                  onClick={() => toggleWordExpansion(word.id)}
                >
                  <div className="flex items-center space-x-2">
                    <span className="text-black font-medium hover:text-gray-600">
                      {word.word}
                    </span>
                    <span className="text-xs text-gray-500 px-1 py-1 bg-gray-100 rounded">
                      {word.user_progress?.familiarity || 0}/5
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
                  <div className="mt-2 space-y-2">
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
                          <div className="grid grid-cols-2 gap-2">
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
          
          {(!words || words.length === 0) && (
            <div className="p-4 text-center text-gray-500">
              <div className="text-sm">아직 단어가 없습니다. 위에서 첫 번째 단어를 추가해보세요!</div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default WordManager