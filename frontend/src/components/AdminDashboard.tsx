import { useState, useEffect } from 'react'
import WordImportModal from './admin/WordImportModal'
import WordExportModal from './admin/WordExportModal'
import WordSuggestions from './admin/WordSuggestions'

interface Admin {
  id: number
  username: string
  email: string
  role: string
}

interface User {
  id: number
  username: string
  email: string
  created_at: string
}

interface Word {
  id: number
  word: string
  status: string
  error_message?: string
  korean_def?: string
  english_def?: string
  pronunciation?: string
  etymology?: string
  synonyms?: Array<{ synonym: string }>
  antonyms?: Array<{ antonym: string }>
  derivatives?: Array<{ derivative: string; type: string }>
  created_at: string
}

interface Deck {
  id: number
  name: string
  description: string
  is_public: boolean
  created_at: string
  user?: {
    username: string
  }
  deck_words?: Array<{
    id: number
    word: Word
    order: number
  }>
}

interface AdminDashboardProps {
  token: string
  admin: Admin
  onLogout: () => void
}

const AdminDashboard: React.FC<AdminDashboardProps> = ({ token, admin, onLogout }) => {
  const [activeTab, setActiveTab] = useState<'users' | 'words' | 'decks'>('users')
  const [users, setUsers] = useState<User[]>([])
  const [words, setWords] = useState<Word[]>([])
  const [decks, setDecks] = useState<Deck[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Filters and pagination for words
  const [statusFilter, setStatusFilter] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [expandedWords, setExpandedWords] = useState<Set<number>>(new Set())
  const [currentPage, setCurrentPage] = useState(1)
  const [totalWords, setTotalWords] = useState(0)
  const [wordsPerPage] = useState(20)
  const [statusCounts, setStatusCounts] = useState({
    complete: 0,
    incomplete: 0,
    error: 0,
    pending: 0
  })
  
  // Checkbox selection state
  const [selectedWords, setSelectedWords] = useState<Set<number>>(new Set())
  const [selectAll, setSelectAll] = useState(false)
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
  const [createForm, setCreateForm] = useState({
    word: ''
  })
  const [creating, setCreating] = useState(false)

  // Deck management state
  const [showCreateDeckForm, setShowCreateDeckForm] = useState(false)
  const [createDeckForm, setCreateDeckForm] = useState({
    name: '',
    description: '',
    wordIds: [] as number[]
  })
  const [creatingDeck, setCreatingDeck] = useState(false)
  const [expandedDecks, setExpandedDecks] = useState<Set<number>>(new Set())
  
  // File upload state
  const [showFileUploadForm, setShowFileUploadForm] = useState(false)
  const [fileUploadForm, setFileUploadForm] = useState({
    name: '',
    description: '',
    wordCount: 100
  })
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [uploadingFile, setUploadingFile] = useState(false)
  
  // Word import modal state
  const [showWordImportModal, setShowWordImportModal] = useState(false)
  
  // Word export modal state
  const [showWordExportModal, setShowWordExportModal] = useState(false)
  
  // Word suggestions state
  const [showWordSuggestions, setShowWordSuggestions] = useState(false)

  useEffect(() => {
    // Clear messages when tab changes
    setError('')
    setSuccess('')
    
    if (activeTab === 'users') {
      fetchUsers()
    } else if (activeTab === 'words') {
      fetchWords()
    } else if (activeTab === 'decks') {
      fetchDecks()
    }
  }, [activeTab, statusFilter, searchQuery, currentPage])

  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1)
  }, [statusFilter, searchQuery])

  // Reset selections when page/filters change
  useEffect(() => {
    setSelectedWords(new Set())
    setSelectAll(false)
  }, [currentPage, statusFilter, searchQuery, words])

  // Auto-clear success messages after 5 seconds
  useEffect(() => {
    if (success) {
      const timer = setTimeout(() => {
        setSuccess('')
      }, 5000)
      return () => clearTimeout(timer)
    }
  }, [success])

  // Auto-clear error messages after 10 seconds
  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => {
        setError('')
      }, 10000)
      return () => clearTimeout(timer)
    }
  }, [error])

  const fetchUsers = async () => {
    setLoading(true)
    try {
      const response = await fetch('http://192.168.0.202:8081/admin/api/users', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      if (response.ok) {
        const data = await response.json()
        setUsers(data)
      } else {
        setError('Failed to fetch users')
      }
    } catch (error) {
      setError('Network error')
    } finally {
      setLoading(false)
    }
  }

  const fetchWords = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: wordsPerPage.toString(),
        ...(statusFilter && { status: statusFilter }),
        ...(searchQuery && { search: searchQuery })
      })

      const response = await fetch(`http://192.168.0.202:8081/admin/api/words?${params}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      if (response.ok) {
        const data = await response.json()
        setWords(data.words || [])
        setTotalWords(data.total || 0)
        setStatusCounts(data.status_counts || { complete: 0, incomplete: 0, error: 0, pending: 0 })
      } else {
        setError('Failed to fetch words')
      }
    } catch (error) {
      setError('Network error')
    } finally {
      setLoading(false)
    }
  }

  const fetchDecks = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        limit: '100',
        ...(searchQuery && { search: searchQuery })
      })

      const response = await fetch(`http://192.168.0.202:8081/admin/api/decks?${params}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      if (response.ok) {
        const data = await response.json()
        setDecks(data.decks || [])
      } else {
        setError('Failed to fetch decks')
      }
    } catch (error) {
      setError('Network error')
    } finally {
      setLoading(false)
    }
  }

  const deleteUser = async (userId: number) => {
    if (!confirm('정말로 이 사용자를 삭제하시겠습니까?')) return

    try {
      const response = await fetch(`http://192.168.0.202:8081/admin/api/users/${userId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      if (response.ok) {
        setUsers(users.filter(u => u.id !== userId))
      } else {
        setError('Failed to delete user')
      }
    } catch (error) {
      setError('Network error')
    }
  }

  const updateWordStatus = async (wordId: number, status: string, errorMessage: string = '') => {
    try {
      const response = await fetch(`http://192.168.0.202:8081/admin/api/words/${wordId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ status, error_message: errorMessage })
      })

      if (response.ok) {
        fetchWords() // Refresh the list
      } else {
        setError('Failed to update word status')
      }
    } catch (error) {
      setError('Network error')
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

  const startEditingWord = (word: Word) => {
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
    setExpandedWords(prev => new Set([...prev, word.id]))
  }

  const cancelEditingWord = () => {
    setEditingWord(null)
    setEditForm({ korean_def: '', english_def: '', etymology: '', pronunciation: '', synonyms: [], antonyms: [], derivatives: [] })
  }

  const saveWordEdit = async (wordId: number) => {
    try {
      const response = await fetch(`http://192.168.0.202:8081/admin/api/words/${wordId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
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
        fetchWords()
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
      const response = await fetch(`http://192.168.0.202:8081/admin/api/words/${wordId}`, {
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
        // Remove from selected words if it was selected
        setSelectedWords(prev => {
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

  // Checkbox selection functions
  const handleSelectWord = (wordId: number, checked: boolean) => {
    setSelectedWords(prev => {
      const newSet = new Set(prev)
      if (checked) {
        newSet.add(wordId)
      } else {
        newSet.delete(wordId)
      }
      return newSet
    })
  }

  const handleSelectAll = (checked: boolean) => {
    setSelectAll(checked)
    if (checked) {
      setSelectedWords(new Set(words.map(word => word.id)))
    } else {
      setSelectedWords(new Set())
    }
  }

  const deleteSelectedWords = async () => {
    if (selectedWords.size === 0) {
      setError('선택된 단어가 없습니다.')
      return
    }

    if (!confirm(`선택된 ${selectedWords.size}개의 단어를 삭제하시겠습니까?`)) return

    const deletePromises = Array.from(selectedWords).map(wordId =>
      fetch(`http://192.168.0.202:8081/admin/api/words/${wordId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })
    )

    try {
      const results = await Promise.all(deletePromises)
      const successCount = results.filter(r => r.ok).length
      
      if (successCount > 0) {
        // Remove successful deletions from the words list
        const deletedIds = new Set<number>()
        results.forEach((result, index) => {
          if (result.ok) {
            deletedIds.add(Array.from(selectedWords)[index])
          }
        })
        
        setWords(words.filter(w => !deletedIds.has(w.id)))
        setSelectedWords(new Set())
        setSelectAll(false)
        
        if (successCount === selectedWords.size) {
          setSuccess(`${successCount}개의 단어가 성공적으로 삭제되었습니다.`)
        } else {
          setError(`${successCount}개의 단어가 삭제되었습니다. ${selectedWords.size - successCount}개는 실패했습니다.`)
        }
        
        // Refresh the list to get updated counts
        fetchWords()
      } else {
        setError('단어 삭제에 실패했습니다.')
      }
    } catch (error) {
      setError('Network error during bulk deletion')
    }
  }

  // Tag management functions for editing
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

  // Create form functions
  const createWord = async () => {
    if (!createForm.word.trim()) {
      setError('Please enter a word')
      return
    }

    setCreating(true)
    setError('')
    setSuccess('')
    
    try {
      const response = await fetch('http://192.168.0.202:8081/admin/api/words', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          word: createForm.word.trim()
        })
      })

      if (response.ok) {
        fetchWords()
        setCreateForm({ word: '' })
      } else {
        const errorData = await response.json()
        setError(errorData.error || 'Failed to create word')
      }
    } catch (error) {
      setError('Network error')
    } finally {
      setCreating(false)
    }
  }

  const cancelCreateWord = () => {
    setCreateForm({ word: '' })
    setError('')
  }

  // Deck management functions
  const createDeck = async () => {
    if (!createDeckForm.name.trim()) {
      setError('Please enter a deck name')
      return
    }

    setCreatingDeck(true)
    setError('')
    setSuccess('')
    
    try {
      const response = await fetch('http://192.168.0.202:8081/admin/api/decks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          name: createDeckForm.name.trim(),
          description: createDeckForm.description.trim(),
          word_ids: createDeckForm.wordIds
        })
      })

      if (response.ok) {
        fetchDecks()
        setShowCreateDeckForm(false)
        setCreateDeckForm({ name: '', description: '', wordIds: [] })
      } else {
        const errorData = await response.json()
        setError(errorData.error || 'Failed to create deck')
      }
    } catch (error) {
      setError('Network error')
    } finally {
      setCreatingDeck(false)
    }
  }

  const createDeckFromFile = async () => {
    if (!fileUploadForm.name.trim()) {
      setError('Please enter a deck name')
      return
    }
    
    if (!selectedFile) {
      setError('Please select a file')
      return
    }

    setUploadingFile(true)
    setError('')
    setSuccess('')
    
    try {
      const formData = new FormData()
      formData.append('file', selectedFile)
      formData.append('name', fileUploadForm.name.trim())
      formData.append('description', fileUploadForm.description.trim())
      formData.append('word_count', fileUploadForm.wordCount.toString())

      const response = await fetch('http://192.168.0.202:8081/admin/api/decks/from-file', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      })

      if (response.ok) {
        const result = await response.json()
        fetchDecks()
        setShowFileUploadForm(false)
        setFileUploadForm({ name: '', description: '', wordCount: 100 })
        setSelectedFile(null)
        setSuccess(`Successfully created deck with ${result.words_created} words. Hash: ${result.hash}`)
      } else {
        const errorData = await response.json()
        setError(errorData.error || 'Failed to create deck from file')
      }
    } catch (error) {
      setError('Network error')
    } finally {
      setUploadingFile(false)
    }
  }

  const deleteDeck = async (deckId: number) => {
    if (!confirm('정말로 이 덱을 삭제하시겠습니까?')) return

    try {
      const response = await fetch(`http://192.168.0.202:8081/admin/api/decks/${deckId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      if (response.ok) {
        setDecks(decks.filter(d => d.id !== deckId))
        setExpandedDecks(prev => {
          const newSet = new Set(prev)
          newSet.delete(deckId)
          return newSet
        })
      } else {
        setError('Failed to delete deck')
      }
    } catch (error) {
      setError('Network error')
    }
  }

  const toggleDeckExpansion = (deckId: number) => {
    const newExpanded = new Set(expandedDecks)
    if (newExpanded.has(deckId)) {
      newExpanded.delete(deckId)
    } else {
      newExpanded.add(deckId)
    }
    setExpandedDecks(newExpanded)
  }

  const toggleDeckPublic = async (deckId: number, isPublic: boolean) => {
    try {
      const response = await fetch(`http://192.168.0.202:8081/admin/api/decks/${deckId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ is_public: !isPublic })
      })

      if (response.ok) {
        fetchDecks()
      } else {
        setError('Failed to update deck visibility')
      }
    } catch (error) {
      setError('Network error')
    }
  }


  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'complete':
        return <span className="px-2 py-1 text-xs rounded bg-green-100 text-green-800">Complete</span>
      case 'error':
        return <span className="px-2 py-1 text-xs rounded bg-red-100 text-red-800">Error</span>
      case 'incomplete':
        return <span className="px-2 py-1 text-xs rounded bg-yellow-100 text-yellow-800">Incomplete</span>
      default:
        return <span className="px-2 py-1 text-xs rounded bg-gray-100 text-gray-800">Pending</span>
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center">
              <h1 className="text-xl font-semibold">AMKI Admin Dashboard</h1>
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-600">Welcome, {admin.username}</span>
              <button
                onClick={onLogout}
                className="bg-red-600 hover:bg-red-700 text-white px-3 py-2 rounded text-sm"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        <div className="border-b border-gray-200">
          <nav className="-mb-px flex space-x-8">
            <button
              onClick={() => setActiveTab('users')}
              className={`py-2 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'users'
                  ? 'border-indigo-500 text-indigo-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              사용자 관리
            </button>
            <button
              onClick={() => setActiveTab('words')}
              className={`py-2 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'words'
                  ? 'border-indigo-500 text-indigo-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              단어 관리
            </button>
            <button
              onClick={() => setActiveTab('decks')}
              className={`py-2 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'decks'
                  ? 'border-indigo-500 text-indigo-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              덱 관리
            </button>
          </nav>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {error && (
          <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
            {error}
          </div>
        )}
        
        {success && (
          <div className="mb-4 bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded">
            {success}
          </div>
        )}

        {activeTab === 'users' && (
          <div>
            <h2 className="text-lg font-medium mb-4">사용자 목록</h2>
            {loading ? (
              <div className="text-center py-4">Loading...</div>
            ) : (
              <div className="bg-white shadow overflow-hidden sm:rounded-md">
                <ul className="divide-y divide-gray-200">
                  {users.map((user) => (
                    <li key={user.id}>
                      <div className="px-4 py-4 flex items-center justify-between">
                        <div className="flex min-w-0 flex-1">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-gray-900 truncate">
                              {user.username}
                            </p>
                            <p className="text-sm text-gray-500 truncate">
                              {user.email}
                            </p>
                            <p className="text-xs text-gray-400">
                              가입일: {new Date(user.created_at).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                        <div className="ml-4 flex-shrink-0">
                          <button
                            onClick={() => deleteUser(user.id)}
                            className="bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded text-sm"
                          >
                            삭제
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {activeTab === 'words' && (
          <div>
            <div className="flex justify-between items-center mb-4">
              <div>
                <h2 className="text-lg font-medium">단어 관리</h2>
                <p className="text-sm text-gray-600 mt-1">총 {totalWords.toLocaleString()}개의 단어</p>
                <div className="flex space-x-4 mt-2 text-xs">
                  <button
                    onClick={() => setStatusFilter(statusFilter === 'complete' ? '' : 'complete')}
                    className={`px-2 py-1 rounded transition-colors ${
                      statusFilter === 'complete' 
                        ? 'bg-green-200 text-green-900 ring-2 ring-green-300' 
                        : 'bg-green-100 text-green-800 hover:bg-green-150'
                    }`}
                  >
                    완료: {statusCounts.complete.toLocaleString()}개
                  </button>
                  <button
                    onClick={() => setStatusFilter(statusFilter === 'incomplete' ? '' : 'incomplete')}
                    className={`px-2 py-1 rounded transition-colors ${
                      statusFilter === 'incomplete' 
                        ? 'bg-yellow-200 text-yellow-900 ring-2 ring-yellow-300' 
                        : 'bg-yellow-100 text-yellow-800 hover:bg-yellow-150'
                    }`}
                  >
                    불완전: {statusCounts.incomplete.toLocaleString()}개
                  </button>
                  <button
                    onClick={() => setStatusFilter(statusFilter === 'error' ? '' : 'error')}
                    className={`px-2 py-1 rounded transition-colors ${
                      statusFilter === 'error' 
                        ? 'bg-red-200 text-red-900 ring-2 ring-red-300' 
                        : 'bg-red-100 text-red-800 hover:bg-red-150'
                    }`}
                  >
                    오류: {statusCounts.error.toLocaleString()}개
                  </button>
                  <button
                    onClick={() => setStatusFilter(statusFilter === 'pending' ? '' : 'pending')}
                    className={`px-2 py-1 rounded transition-colors ${
                      statusFilter === 'pending' 
                        ? 'bg-gray-200 text-gray-900 ring-2 ring-gray-300' 
                        : 'bg-gray-100 text-gray-800 hover:bg-gray-150'
                    }`}
                  >
                    대기: {statusCounts.pending.toLocaleString()}개
                  </button>
                  {statusFilter && (
                    <button
                      onClick={() => setStatusFilter('')}
                      className="px-2 py-1 rounded bg-blue-100 text-blue-800 hover:bg-blue-150 text-xs"
                    >
                      전체 보기
                    </button>
                  )}
                </div>
              </div>
              <div className="flex space-x-4">
                <button
                  onClick={() => setShowWordImportModal(true)}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded text-sm flex items-center space-x-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                  </svg>
                  <span>단어 가져오기</span>
                </button>
                <button
                  onClick={() => setShowWordExportModal(true)}
                  className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded text-sm flex items-center space-x-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  <span>단어 내보내기</span>
                </button>
                <button
                  onClick={() => setShowWordSuggestions(!showWordSuggestions)}
                  className={`px-4 py-2 rounded text-sm flex items-center space-x-2 ${
                    showWordSuggestions
                      ? 'bg-purple-600 text-white hover:bg-purple-700'
                      : 'bg-purple-100 text-purple-700 hover:bg-purple-200'
                  }`}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                  </svg>
                  <span>{showWordSuggestions ? '제안 숨기기' : '스마트 제안'}</span>
                </button>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                >
                  <option value="">모든 상태</option>
                  <option value="complete">완료</option>
                  <option value="error">오류</option>
                  <option value="incomplete">불완전</option>
                  <option value="pending">대기</option>
                </select>
                <input
                  type="text"
                  placeholder="단어 검색..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
            </div>
            
            {/* Create Word Form - Always visible */}
            <div className="bg-white shadow rounded-lg mb-6 p-4 sm:p-6">
              <h3 className="text-lg sm:text-xl font-medium text-gray-900 mb-4">Add New Word</h3>
              
              <form onSubmit={(e) => { e.preventDefault(); createWord(); }} className="space-y-4">
                <div className="flex flex-col space-y-3 sm:flex-row sm:space-y-0 sm:space-x-4">
                  <div className="flex-1">
                    <input
                      type="text"
                      value={createForm.word}
                      onChange={(e) => setCreateForm({word: e.target.value})}
                      placeholder="Enter English word..."
                      className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 text-sm sm:text-sm px-3 py-3 sm:py-2 border"
                      required
                      disabled={creating}
                    />
                  </div>
                  <div className="flex space-x-2 sm:min-w-0">
                    <button
                      type="submit"
                      disabled={creating || !createForm.word.trim()}
                      className="flex-1 sm:flex-none bg-blue-600 text-white px-4 sm:px-6 py-3 sm:py-2 rounded-md text-sm font-medium hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      {creating && (
                        <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                      )}
                      {creating ? 'Adding...' : 'Add Word'}
                    </button>
                    {createForm.word && (
                      <button
                        type="button"
                        onClick={cancelCreateWord}
                        disabled={creating}
                        className="px-4 py-3 sm:py-2 text-sm font-medium text-gray-700 bg-gray-100 border border-gray-300 rounded-md hover:bg-gray-200 disabled:bg-gray-200 disabled:cursor-not-allowed"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
              </form>
              
              {creating && (
                <div className="mt-4 text-sm text-gray-600">
                  <div className="flex items-center space-x-2">
                    <svg className="animate-spin h-4 w-4 text-blue-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span>Generating definitions using AI...</span>
                  </div>
                </div>
              )}
            </div>
            
            {/* Word Suggestions */}
            {showWordSuggestions && (
              <div className="mb-6">
                <WordSuggestions
                  currentWord={createForm.word}
                  onAddWord={(word) => {
                    setCreateForm({ word })
                    // Optionally auto-submit or just fill the form
                  }}
                  token={token}
                  visible={showWordSuggestions}
                />
              </div>
            )}
            
            {/* Bulk Actions for Words */}
            {words.length > 0 && (
              <div className="bg-white shadow rounded-lg mb-4 p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-4">
                    <label className="flex items-center space-x-2">
                      <input
                        type="checkbox"
                        checked={selectAll}
                        onChange={(e) => handleSelectAll(e.target.checked)}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span className="text-sm text-gray-700">
                        전체 선택 ({words.length}개)
                      </span>
                    </label>
                    {selectedWords.size > 0 && (
                      <span className="text-sm text-blue-600">
                        {selectedWords.size}개 선택됨
                      </span>
                    )}
                  </div>
                  {selectedWords.size > 0 && (
                    <button
                      onClick={deleteSelectedWords}
                      className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded text-sm flex items-center space-x-2"
                    >
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                      <span>선택된 항목 삭제</span>
                    </button>
                  )}
                </div>
              </div>
            )}
            
            {loading ? (
              <div className="text-center py-4">Loading...</div>
            ) : (
              <div className="bg-white shadow overflow-hidden sm:rounded-md">
                <ul className="divide-y divide-gray-200">
                  {words.map((word) => {
                    const isExpanded = expandedWords.has(word.id)
                    const isEditing = editingWord === word.id
                    
                    return (
                      <li key={word.id}>
                        <div className="px-4 py-4">
                          <div 
                            className="flex items-center justify-between cursor-pointer"
                            onClick={() => toggleWordExpansion(word.id)}
                          >
                            <div className="flex items-center space-x-3">
                              <input
                                type="checkbox"
                                checked={selectedWords.has(word.id)}
                                onChange={(e) => handleSelectWord(word.id, e.target.checked)}
                                onClick={(e) => e.stopPropagation()}
                                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                              />
                              <span className="text-sm font-medium text-gray-900">
                                {word.word}
                              </span>
                              {getStatusBadge(word.status)}
                            </div>
                            <div className="flex items-center space-x-2" onClick={(e) => e.stopPropagation()}>
                              <button
                                onClick={() => startEditingWord(word)}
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
                              {word.status !== 'complete' && (
                                <button
                                  onClick={() => updateWordStatus(word.id, 'complete')}
                                  className="bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded text-sm"
                                >
                                  완료 처리
                                </button>
                              )}
                              {word.status !== 'error' && (
                                <button
                                  onClick={() => updateWordStatus(word.id, 'error', '관리자에 의해 오류 처리됨')}
                                  className="bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded text-sm"
                                >
                                  오류 처리
                                </button>
                              )}
                            </div>
                          </div>
                          
                          {isExpanded && (
                            <div className="mt-3 space-y-3">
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
                                        />
                                        <input
                                          type="text"
                                          placeholder="Type (noun, verb, etc.)"
                                          className="flex-1 text-sm border border-gray-300 rounded px-2 py-1 derivative-input"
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
                                      onClick={() => saveWordEdit(word.id)}
                                      className="bg-blue-600 text-white px-3 py-1 rounded text-sm hover:bg-blue-700"
                                    >
                                      저장
                                    </button>
                                    <button
                                      onClick={cancelEditingWord}
                                      className="bg-gray-500 text-white px-3 py-1 rounded text-sm hover:bg-gray-600"
                                    >
                                      취소
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div className="space-y-2">
                                  <p className="text-xs text-gray-400">
                                    생성일: {new Date(word.created_at).toLocaleDateString()}
                                  </p>
                                  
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

                                  {word.error_message && (
                                    <p className="text-sm text-red-600">
                                      <strong>오류:</strong> {word.error_message}
                                    </p>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
            
            {/* Pagination Controls */}
            {totalWords > wordsPerPage && (
              <div className="mt-4 flex items-center justify-between px-4 py-3 bg-white border-t border-gray-200 sm:px-6">
                <div className="flex-1 flex justify-between sm:hidden">
                  <button
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:bg-gray-100 disabled:text-gray-400"
                  >
                    이전
                  </button>
                  <button
                    onClick={() => setCurrentPage(p => Math.min(Math.ceil(totalWords / wordsPerPage), p + 1))}
                    disabled={currentPage === Math.ceil(totalWords / wordsPerPage)}
                    className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:bg-gray-100 disabled:text-gray-400"
                  >
                    다음
                  </button>
                </div>
                <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm text-gray-700">
                      <span className="font-medium">{((currentPage - 1) * wordsPerPage) + 1}</span>
                      {' - '}
                      <span className="font-medium">{Math.min(currentPage * wordsPerPage, totalWords)}</span>
                      {' / '}
                      <span className="font-medium">{totalWords}</span>
                      개 표시 중
                    </p>
                  </div>
                  <div>
                    <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
                      <button
                        onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                        disabled={currentPage === 1}
                        className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:bg-gray-100 disabled:cursor-not-allowed"
                      >
                        <span className="sr-only">Previous</span>
                        <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                          <path fillRule="evenodd" d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z" clipRule="evenodd" />
                        </svg>
                      </button>
                      
                      {/* Page Numbers */}
                      {Array.from({ length: Math.min(5, Math.ceil(totalWords / wordsPerPage)) }, (_, i) => {
                        const totalPages = Math.ceil(totalWords / wordsPerPage)
                        let pageNum
                        
                        if (totalPages <= 5) {
                          pageNum = i + 1
                        } else if (currentPage <= 3) {
                          pageNum = i + 1
                        } else if (currentPage >= totalPages - 2) {
                          pageNum = totalPages - 4 + i
                        } else {
                          pageNum = currentPage - 2 + i
                        }
                        
                        return (
                          <button
                            key={i}
                            onClick={() => setCurrentPage(pageNum)}
                            className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                              currentPage === pageNum
                                ? 'z-10 bg-indigo-50 border-indigo-500 text-indigo-600'
                                : 'bg-white border-gray-300 text-gray-500 hover:bg-gray-50'
                            }`}
                          >
                            {pageNum}
                          </button>
                        )
                      })}
                      
                      <button
                        onClick={() => setCurrentPage(p => Math.min(Math.ceil(totalWords / wordsPerPage), p + 1))}
                        disabled={currentPage === Math.ceil(totalWords / wordsPerPage)}
                        className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:bg-gray-100 disabled:cursor-not-allowed"
                      >
                        <span className="sr-only">Next</span>
                        <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                          <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
                        </svg>
                      </button>
                    </nav>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'decks' && (
          <div>
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-medium">덱 관리</h2>
              <div className="flex space-x-4">
                <button
                  onClick={() => setShowCreateDeckForm(true)}
                  className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded text-sm"
                >
                  덱 생성
                </button>
                <button
                  onClick={() => setShowFileUploadForm(true)}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded text-sm"
                >
                  파일에서 덱 생성
                </button>
                <input
                  type="text"
                  placeholder="덱 검색..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
            </div>
            
            {/* Create Deck Form */}
            {showCreateDeckForm && (
              <div className="bg-white shadow rounded-lg mb-6 p-6">
                <h3 className="text-lg font-medium mb-4">새 덱 생성</h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">덱 이름 *</label>
                    <input
                      value={createDeckForm.name}
                      onChange={(e) => setCreateDeckForm({...createDeckForm, name: e.target.value})}
                      className="w-full border border-gray-300 rounded px-3 py-2"
                      placeholder="덱 이름을 입력하세요"
                      required
                      disabled={creatingDeck}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">설명</label>
                    <textarea
                      value={createDeckForm.description}
                      onChange={(e) => setCreateDeckForm({...createDeckForm, description: e.target.value})}
                      className="w-full border border-gray-300 rounded px-3 py-2"
                      placeholder="덱에 대한 설명을 입력하세요"
                      rows={2}
                      disabled={creatingDeck}
                    />
                  </div>
                  <div className="flex space-x-2">
                    <button
                      onClick={createDeck}
                      disabled={creatingDeck || !createDeckForm.name.trim()}
                      className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center gap-2"
                    >
                      {creatingDeck && (
                        <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                      )}
                      {creatingDeck ? '생성중...' : '생성'}
                    </button>
                    <button
                      onClick={() => {
                        setShowCreateDeckForm(false)
                        setCreateDeckForm({ name: '', description: '', wordIds: [] })
                      }}
                      disabled={creatingDeck}
                      className="bg-gray-500 text-white px-4 py-2 rounded hover:bg-gray-600 disabled:bg-gray-400 disabled:cursor-not-allowed"
                    >
                      취소
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* File Upload Form */}
            {showFileUploadForm && (
              <div className="bg-white shadow rounded-lg mb-6 p-6">
                <h3 className="text-lg font-medium mb-4">파일에서 덱 생성</h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">덱 이름 *</label>
                    <input
                      value={fileUploadForm.name}
                      onChange={(e) => setFileUploadForm({...fileUploadForm, name: e.target.value})}
                      className="w-full border border-gray-300 rounded px-3 py-2"
                      placeholder="덱 이름을 입력하세요"
                      required
                      disabled={uploadingFile}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">설명</label>
                    <textarea
                      value={fileUploadForm.description}
                      onChange={(e) => setFileUploadForm({...fileUploadForm, description: e.target.value})}
                      className="w-full border border-gray-300 rounded px-3 py-2"
                      placeholder="덱에 대한 설명을 입력하세요"
                      rows={2}
                      disabled={uploadingFile}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">텍스트 파일 (.txt) *</label>
                    <input
                      type="file"
                      accept=".txt"
                      onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                      className="w-full border border-gray-300 rounded px-3 py-2"
                      required
                      disabled={uploadingFile}
                    />
                    <p className="text-xs text-gray-500 mt-1">한 줄에 한 단어씩 입력된 .txt 파일을 선택하세요. 같은 파일과 개수는 항상 동일한 단어들을 선택합니다.</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">추출할 단어 개수 *</label>
                    <input
                      type="number"
                      min="1"
                      max="10000"
                      value={fileUploadForm.wordCount}
                      onChange={(e) => setFileUploadForm({...fileUploadForm, wordCount: parseInt(e.target.value) || 100})}
                      className="w-full border border-gray-300 rounded px-3 py-2"
                      required
                      disabled={uploadingFile}
                    />
                  </div>
                  <div className="flex space-x-2">
                    <button
                      onClick={createDeckFromFile}
                      disabled={uploadingFile || !fileUploadForm.name.trim() || !selectedFile}
                      className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center gap-2"
                    >
                      {uploadingFile && (
                        <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                      )}
                      {uploadingFile ? '업로드 중...' : '덱 생성'}
                    </button>
                    <button
                      onClick={() => {
                        setShowFileUploadForm(false)
                        setFileUploadForm({ name: '', description: '', wordCount: 100 })
                        setSelectedFile(null)
                      }}
                      disabled={uploadingFile}
                      className="bg-gray-500 text-white px-4 py-2 rounded hover:bg-gray-600 disabled:bg-gray-400 disabled:cursor-not-allowed"
                    >
                      취소
                    </button>
                  </div>
                </div>
              </div>
            )}
            
            {loading ? (
              <div className="text-center py-4">Loading...</div>
            ) : (
              <div className="bg-white shadow overflow-hidden sm:rounded-md">
                <ul className="divide-y divide-gray-200">
                  {decks.map((deck) => {
                    const isExpanded = expandedDecks.has(deck.id)
                    
                    return (
                      <li key={deck.id}>
                        <div className="px-4 py-4">
                          <div 
                            className="flex items-center justify-between cursor-pointer"
                            onClick={() => toggleDeckExpansion(deck.id)}
                          >
                            <div className="flex items-center space-x-3">
                              <span className="text-sm font-medium text-gray-900">
                                {deck.name}
                              </span>
                              <span className={`px-2 py-1 text-xs rounded ${
                                deck.is_public 
                                  ? 'bg-green-100 text-green-800' 
                                  : 'bg-gray-100 text-gray-800'
                              }`}>
                                {deck.is_public ? 'Public' : 'Private'}
                              </span>
                              <span className="text-xs text-gray-500">
                                {deck.deck_words?.length || 0} words
                              </span>
                            </div>
                            <div className="flex items-center space-x-2" onClick={(e) => e.stopPropagation()}>
                              <button
                                onClick={() => toggleDeckPublic(deck.id, deck.is_public)}
                                className={`text-sm px-2 py-1 rounded border ${
                                  deck.is_public
                                    ? 'text-orange-600 hover:text-orange-800 border-orange-200 hover:bg-orange-50'
                                    : 'text-green-600 hover:text-green-800 border-green-200 hover:bg-green-50'
                                }`}
                              >
                                {deck.is_public ? 'Make Private' : 'Make Public'}
                              </button>
                              <button
                                onClick={() => deleteDeck(deck.id)}
                                className="text-red-600 hover:text-red-800 text-sm px-2 py-1 rounded border border-red-200 hover:bg-red-50"
                              >
                                삭제
                              </button>
                            </div>
                          </div>
                          
                          {isExpanded && (
                            <div className="mt-3 space-y-2">
                              <p className="text-xs text-gray-400">
                                생성일: {new Date(deck.created_at).toLocaleDateString()}
                              </p>
                              
                              {deck.description && (
                                <p className="text-sm text-gray-700">
                                  <strong>설명:</strong> {deck.description}
                                </p>
                              )}
                              
                              {deck.user && (
                                <p className="text-sm text-gray-600">
                                  <strong>생성자:</strong> {deck.user.username}
                                </p>
                              )}
                              
                              {deck.deck_words && deck.deck_words.length > 0 && (
                                <div className="text-sm text-gray-600">
                                  <strong>단어 목록:</strong>
                                  <div className="mt-1 flex flex-wrap gap-1">
                                    {deck.deck_words.slice(0, 10).map((deckWord, index) => (
                                      <span key={index} className="bg-blue-100 text-blue-800 px-2 py-1 rounded text-xs">
                                        {deckWord.word.word}
                                      </span>
                                    ))}
                                    {deck.deck_words.length > 10 && (
                                      <span className="text-xs text-gray-500">
                                        +{deck.deck_words.length - 10} more...
                                      </span>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
          </div>
        )}
        
        {/* Word Import Modal */}
        <WordImportModal
          isOpen={showWordImportModal}
          onClose={() => setShowWordImportModal(false)}
          onImportComplete={() => {
            fetchWords() // Refresh word list after import
            setShowWordImportModal(false)
          }}
          token={token}
        />
        
        {/* Word Export Modal */}
        <WordExportModal
          isOpen={showWordExportModal}
          onClose={() => setShowWordExportModal(false)}
          token={token}
        />
      </div>
    </div>
  )
}

export default AdminDashboard