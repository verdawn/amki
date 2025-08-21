import React, { useState, useEffect, useMemo } from 'react'
import { useAdmin } from '../../contexts'
import { deckService } from '../../services'
import { useApi, useMessages, useSelection } from '../../hooks'
import { Button, LoadingSpinner, Message } from '../ui'
import BulkActions from './BulkActions'
import DeckFilters from './DeckFilters'
import DeckListItem from './DeckListItem'
import DeckDetailModal from './DeckDetailModal'
import DeckEditModal, { type DeckFormData } from './DeckEditModal'
import DeckCloneModal from './DeckCloneModal'
import type { Deck, DeckWithStats, DeckStats } from '../../types'

const DeckManagement: React.FC = () => {
  const { token } = useAdmin()
  const [selectedDeck, setSelectedDeck] = useState<Deck | null>(null)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [showFileUpload, setShowFileUpload] = useState(false)
  
  // Filter states
  const [searchQuery, setSearchQuery] = useState('')
  const [visibilityFilter, setVisibilityFilter] = useState<'all' | 'public' | 'private'>('all')
  const [sortBy, setSortBy] = useState<'name' | 'created_at' | 'word_count'>('created_at')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc')
  const [wordCountRange, setWordCountRange] = useState({ min: 0, max: 10000 })
  
  // Modal states
  const [detailModalDeck, setDetailModalDeck] = useState<DeckWithStats | null>(null)
  const [editModalDeck, setEditModalDeck] = useState<DeckWithStats | null>(null)
  const [showEditModal, setShowEditModal] = useState(false)
  const [cloneModalDeck, setCloneModalDeck] = useState<DeckWithStats | null>(null)
  
  const [newDeck, setNewDeck] = useState({
    name: '',
    description: '',
    is_public: false
  })
  const [fileUpload, setFileUpload] = useState({
    file: null as File | null,
    name: '',
    description: '',
    word_count: 100
  })
  const [loading, setLoading] = useState(false)
  const { error, success, showError, showSuccess } = useMessages()

  const { data: deckData, loading: fetchLoading, execute: fetchDecks } = useApi(
    () => deckService.getAllDecks(token!)
  )
  
  // Convert decks to DeckWithStats with mock data
  const decksWithStats: DeckWithStats[] = useMemo(() => {
    if (!deckData?.decks) return []
    return deckData.decks.map(deck => ({
      ...deck,
      stats: {
        word_count: deck.deck_words?.length || 0,
        studied_words: Math.floor(Math.random() * (deck.deck_words?.length || 50)),
        completion_rate: Math.floor(Math.random() * 100),
        average_familiarity: Math.random() * 5,
        last_studied: Math.random() > 0.3 ? new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000).toISOString() : undefined,
        created_words: deck.deck_words?.length || 0,
        pending_words: Math.floor(Math.random() * 5),
      } as DeckStats
    }))
  }, [deckData?.decks])
  
  // Filter and sort decks
  const filteredDecks = useMemo(() => {
    let filtered = [...decksWithStats]  // Create a copy to avoid mutating original
    
    // Search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase()
      filtered = filtered.filter(deck => 
        deck.name.toLowerCase().includes(query) ||
        deck.description?.toLowerCase().includes(query)
      )
    }
    
    // Visibility filter
    if (visibilityFilter !== 'all') {
      filtered = filtered.filter(deck => 
        visibilityFilter === 'public' ? deck.is_public : !deck.is_public
      )
    }
    
    // Word count range filter - check if the range has been modified from defaults
    if (wordCountRange.min > 0 || wordCountRange.max < 10000) {
      filtered = filtered.filter(deck => 
        deck.stats.word_count >= wordCountRange.min && 
        deck.stats.word_count <= wordCountRange.max
      )
    }
    
    // Sort
    filtered.sort((a, b) => {
      let aVal: any, bVal: any
      
      switch (sortBy) {
        case 'name':
          aVal = a.name.toLowerCase()
          bVal = b.name.toLowerCase()
          break
        case 'created_at':
          aVal = new Date(a.created_at).getTime()
          bVal = new Date(b.created_at).getTime()
          break
        case 'word_count':
          aVal = a.stats.word_count
          bVal = b.stats.word_count
          break
        default:
          return 0
      }
      
      if (sortOrder === 'asc') {
        return aVal < bVal ? -1 : aVal > bVal ? 1 : 0
      } else {
        return aVal > bVal ? -1 : aVal < bVal ? 1 : 0
      }
    })
    
    console.log('Deck filtering debug:', {
      original: decksWithStats.length,
      filtered: filtered.length,
      searchQuery,
      visibilityFilter,
      wordCountRange
    })
    
    return filtered
  }, [decksWithStats, searchQuery, visibilityFilter, sortBy, sortOrder, wordCountRange])
  
  // Visibility counts
  const visibilityCounts = useMemo(() => {
    return {
      all: decksWithStats.length,
      public: decksWithStats.filter(d => d.is_public).length,
      private: decksWithStats.filter(d => !d.is_public).length,
    }
  }, [decksWithStats])
  
  // Selection management
  const {
    selectedItems: selectedDecks,
    toggleSelection,
    clearSelection,
    selectAll,
    isAllSelected
  } = useSelection<DeckWithStats>(filteredDecks)

  useEffect(() => {
    fetchDecks()
  }, [])

  const handleDeleteDeck = async (deckId: number) => {
    if (!confirm('정말로 이 덱을 삭제하시겠습니까?')) return

    try {
      await deckService.adminDeleteDeck(token!, deckId)
      showSuccess('덱이 삭제되었습니다.')
      fetchDecks()
    } catch (err) {
      showError(err instanceof Error ? err.message : '덱 삭제 실패')
    }
  }
  
  const handleBulkDelete = async () => {
    if (selectedDecks.length === 0) return
    if (!confirm(`선택된 ${selectedDecks.length}개 덱을 삭제하시겠습니까?`)) return
    
    try {
      await Promise.all(selectedDecks.map(deck => 
        deckService.adminDeleteDeck(token!, deck.id)
      ))
      showSuccess(`${selectedDecks.length}개 덱이 삭제되었습니다.`)
      clearSelection()
      fetchDecks()
    } catch (err) {
      showError(err instanceof Error ? err.message : '덱 삭제 실패')
    }
  }
  
  const handleEditDeck = (deck: DeckWithStats) => {
    setEditModalDeck(deck)
    setShowEditModal(true)
  }
  
  const handleCreateNewDeck = () => {
    setEditModalDeck(null)
    setShowEditModal(true)
  }
  
  const handleCloneDeck = (deck: DeckWithStats) => {
    setCloneModalDeck(deck)
  }
  
  const handleDeckClone = async (deckId: number, name: string, description?: string) => {
    try {
      await deckService.cloneDeck(token!, deckId, name, description)
      showSuccess('덱이 성공적으로 복제되었습니다.')
      fetchDecks()
    } catch (error) {
      showError(error instanceof Error ? error.message : '덱 복제에 실패했습니다.')
      throw error // Re-throw to let modal handle it
    }
  }
  
  const handleViewDetails = (deck: DeckWithStats) => {
    setDetailModalDeck(deck)
  }
  
  const handleSaveDeck = async (deckId: number | undefined, data: DeckFormData) => {
    if (deckId) {
      // Update existing deck
      await deckService.updateDeck(token!, deckId, data)
    } else {
      // Create new deck
      await deckService.createPublicDeck(token!, data)
    }
    fetchDecks()
  }

  const fetchDeckDetails = async (deckId: number) => {
    try {
      const deckDetails = await deckService.getDeckById(token!, deckId)
      setSelectedDeck(deckDetails)
    } catch (err) {
      showError(err instanceof Error ? err.message : '덱 상세 조회 실패')
    }
  }

  const handleCreateDeck = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      await deckService.createPublicDeck(token!, newDeck)
      showSuccess('덱이 성공적으로 생성되었습니다.')
      setNewDeck({ name: '', description: '', is_public: false })
      setShowCreateForm(false)
      fetchDecks()
    } catch (err) {
      showError(err instanceof Error ? err.message : '덱 생성 실패')
    } finally {
      setLoading(false)
    }
  }

  const handleFileUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!fileUpload.file) {
      showError('파일을 선택해주세요.')
      return
    }

    setLoading(true)
    try {
      const result = await deckService.createDeckFromFile(
        token!,
        fileUpload.file,
        fileUpload.name,
        fileUpload.description,
        fileUpload.word_count
      )
      
      showSuccess(`덱이 생성되었습니다. ${result.words_created}개의 새 단어가 추가되었습니다.`)
      setFileUpload({ file: null, name: '', description: '', word_count: 100 })
      setShowFileUpload(false)
      fetchDecks()
    } catch (err) {
      showError(err instanceof Error ? err.message : '파일 업로드 실패')
    } finally {
      setLoading(false)
    }
  }

  if (fetchLoading) {
    return <LoadingSpinner text="덱 목록을 불러오는 중..." />
  }

  if (selectedDeck) {
    return (
      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <div className="flex items-center space-x-3">
            <Button
              variant="ghost"
              onClick={() => setSelectedDeck(null)}
            >
              ← 덱 목록으로
            </Button>
            <h2 className="text-xl font-bold text-gray-900">{selectedDeck.name}</h2>
          </div>
        </div>

        {selectedDeck.description && (
          <div className="bg-blue-50 rounded-lg p-4">
            <p className="text-gray-700">{selectedDeck.description}</p>
          </div>
        )}

        <div className="bg-white shadow rounded-lg">
          <div className="px-6 py-4 border-b">
            <h3 className="text-lg font-medium">덱 내 단어 ({selectedDeck.deck_words?.length || 0}개)</h3>
          </div>
          <div className="divide-y">
            {selectedDeck.deck_words?.map(deckWord => (
              <div key={deckWord.word.id} className="p-6">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <h4 className="text-lg font-semibold text-gray-900">{deckWord.word.word}</h4>
                    {deckWord.word.korean_def && (
                      <p className="text-sm text-gray-700 mt-1">
                        <strong>한국어:</strong> {deckWord.word.korean_def}
                      </p>
                    )}
                    {deckWord.word.english_def && (
                      <p className="text-sm text-gray-700 mt-1">
                        <strong>English:</strong> {deckWord.word.english_def}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )) || (
              <div className="p-6 text-center text-gray-500">
                이 덱에는 아직 단어가 없습니다.
              </div>
            )}
          </div>
        </div>

        {error && <Message type="error" message={error} />}
        {success && <Message type="success" message={success} />}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Filters */}
      <DeckFilters
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        visibilityFilter={visibilityFilter}
        onVisibilityFilterChange={setVisibilityFilter}
        sortBy={sortBy}
        sortOrder={sortOrder}
        onSortChange={(newSortBy, newSortOrder) => {
          setSortBy(newSortBy)
          setSortOrder(newSortOrder)
        }}
        wordCountRange={wordCountRange}
        onWordCountRangeChange={setWordCountRange}
        visibilityCounts={visibilityCounts}
        totalDecks={decksWithStats.length}
        onCreateDeck={handleCreateNewDeck}
        onFileUpload={() => setShowFileUpload(!showFileUpload)}
      />
      
      {error && <Message type="error" message={error} />}
      {success && <Message type="success" message={success} />}
      
      {/* Bulk Actions */}
      {selectedDecks.length > 0 && (
        <BulkActions
          selectedCount={selectedDecks.length}
          totalCount={filteredDecks.length}
          isAllSelected={isAllSelected}
          onSelectAll={selectAll}
          onClearSelection={clearSelection}
          actions={[
            {
              label: '선택된 덱 삭제',
              variant: 'danger' as const,
              onClick: handleBulkDelete
            }
          ]}
        />
      )}

      {/* Deck Creation Form */}
      {showCreateForm && (
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">새 덱 만들기</h3>
          <form onSubmit={handleCreateDeck} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">이름</label>
              <input
                type="text"
                value={newDeck.name}
                onChange={(e) => setNewDeck({ ...newDeck, name: e.target.value })}
                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 px-3 py-2 border"
                required
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700">설명</label>
              <textarea
                value={newDeck.description}
                onChange={(e) => setNewDeck({ ...newDeck, description: e.target.value })}
                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 px-3 py-2 border"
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
                공개 덱으로 만들기
              </label>
            </div>
            
            <div className="flex space-x-3">
              <Button type="submit" disabled={loading}>
                {loading ? '생성 중...' : '덱 생성'}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setShowCreateForm(false)}>
                취소
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* File Upload Form */}
      {showFileUpload && (
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">파일에서 덱 생성</h3>
          <form onSubmit={handleFileUpload} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">단어 파일</label>
              <input
                type="file"
                accept=".txt,.csv"
                onChange={(e) => setFileUpload({ ...fileUpload, file: e.target.files?.[0] || null })}
                className="mt-1 block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                required
              />
              <p className="mt-1 text-xs text-gray-500">
                .txt 또는 .csv 파일을 업로드하세요. 한 줄에 하나씩 영어 단어가 나열된 형식이어야 합니다.
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">덱 이름</label>
              <input
                type="text"
                value={fileUpload.name}
                onChange={(e) => setFileUpload({ ...fileUpload, name: e.target.value })}
                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 px-3 py-2 border"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">설명</label>
              <textarea
                value={fileUpload.description}
                onChange={(e) => setFileUpload({ ...fileUpload, description: e.target.value })}
                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 px-3 py-2 border"
                rows={2}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">가져올 단어 수</label>
              <input
                type="number"
                min="10"
                max="1000"
                value={fileUpload.word_count}
                onChange={(e) => setFileUpload({ ...fileUpload, word_count: parseInt(e.target.value) || 100 })}
                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 px-3 py-2 border"
              />
              <p className="mt-1 text-xs text-gray-500">
                파일에서 무작위로 선택할 단어의 개수입니다.
              </p>
            </div>
            
            <div className="flex space-x-3">
              <Button type="submit" disabled={loading}>
                {loading ? '업로드 중...' : '덱 생성'}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setShowFileUpload(false)}>
                취소
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Deck List */}
      <div className="bg-white shadow rounded-lg">
        {filteredDecks.length > 0 ? (
          <>
            <div className="px-4 lg:px-6 py-4 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-medium text-gray-900">
                  덱 목록 <span className="text-sm font-normal text-gray-500">({filteredDecks.length}개)</span>
                </h3>
                {filteredDecks.length > 0 && (
                  <div className="flex items-center space-x-4">
                    <label className="flex items-center space-x-2 text-sm">
                      <input
                        type="checkbox"
                        checked={isAllSelected}
                        onChange={selectAll}
                        className="w-4 h-4 text-indigo-600 bg-gray-100 border-gray-300 rounded focus:ring-indigo-500 focus:ring-2"
                      />
                      <span className="text-gray-700">전체 선택</span>
                    </label>
                  </div>
                )}
              </div>
            </div>
            <ul className="divide-y divide-gray-200">
              {filteredDecks.map(deck => (
                <DeckListItem
                  key={deck.id}
                  deck={deck}
                  isSelected={selectedDecks.includes(deck)}
                  onToggleSelect={toggleSelection}
                  onEdit={handleEditDeck}
                  onDelete={handleDeleteDeck}
                  onViewDetails={handleViewDetails}
                  onClone={handleCloneDeck}
                />
              ))}
            </ul>
          </>
        ) : (
          <div className="p-12 text-center">
            <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 48 48">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11H9a2 2 0 00-2 2v8l4 4h8v-4a2 2 0 012-2h8a2 2 0 002 2v8l-4 4H19a2 2 0 01-2-2v-4" />
            </svg>
            <h3 className="mt-2 text-sm font-medium text-gray-900">
              {searchQuery || visibilityFilter !== 'all' ? '조건에 맞는 덱이 없습니다' : '생성된 덱이 없습니다'}
            </h3>
            {!searchQuery && visibilityFilter === 'all' && (
              <p className="mt-1 text-sm text-gray-500">
                첫 번째 덱을 생성해보세요.
              </p>
            )}
          </div>
        )}
      </div>
      
      {/* Detail Modal */}
      <DeckDetailModal
        deck={detailModalDeck!}
        isOpen={!!detailModalDeck}
        onClose={() => setDetailModalDeck(null)}
        onEdit={(deck) => {
          setDetailModalDeck(null)
          handleEditDeck(deck)
        }}
      />
      
      {/* Edit/Create Modal */}
      <DeckEditModal
        deck={editModalDeck || undefined}
        isOpen={showEditModal}
        onClose={() => {
          setShowEditModal(false)
          setEditModalDeck(null)
        }}
        onSuccess={showSuccess}
        onError={showError}
        onSave={handleSaveDeck}
      />
      
      {/* Clone Modal */}
      <DeckCloneModal
        deck={cloneModalDeck}
        isOpen={!!cloneModalDeck}
        onClose={() => setCloneModalDeck(null)}
        onSuccess={showSuccess}
        onError={showError}
        onClone={handleDeckClone}
      />
    </div>
  )
}

export default DeckManagement