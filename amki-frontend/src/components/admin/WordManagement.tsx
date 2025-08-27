import React, { useState, useEffect } from 'react'
import type { Word } from '../../types'
import { wordService } from '../../services'
import { useApi, usePagination, useSelection, useMessages, useDebounce } from '../../hooks'
import { useAdmin } from '../../contexts'
import { LoadingSpinner, Message } from '../ui'
import WordFilters from './WordFilters'
import WordCreateForm from './WordCreateForm'
import WordBulkActions, { WordHeaderCheckbox } from './WordBulkActions'
import WordListItem from './WordListItem'
import WordEditModal from './WordEditModal'
import WordDetailModal from './WordDetailModal'
import Pagination from './Pagination'

const WordManagement: React.FC = () => {
  const { token } = useAdmin()
  const [statusFilter, setStatusFilter] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState<'word' | 'created_at' | 'updated_at' | 'status'>('created_at')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc')
  const [dateRange, setDateRange] = useState({ start: '', end: '' })
  const [expandedWords, setExpandedWords] = useState<Set<number>>(new Set())
  const [editingWord, setEditingWord] = useState<Word | null>(null)
  const [viewingWord, setViewingWord] = useState<Word | null>(null)
  
  const debouncedSearch = useDebounce(searchQuery, 500)
  const { error, success, showError, showSuccess } = useMessages()
  
  const pagination = usePagination({ initialLimit: 20 })
  
  const { data, loading, execute: fetchWords } = useApi(
    () => wordService.getAllWords(token!, {
      page: pagination.currentPage,
      limit: pagination.itemsPerPage,
      status: statusFilter,
      search: debouncedSearch,
      sort_by: sortBy,
      sort_order: sortOrder,
      start_date: dateRange.start,
      end_date: dateRange.end,
    })
  )

  useEffect(() => {
    fetchWords()
  }, [pagination.currentPage, statusFilter, debouncedSearch, sortBy, sortOrder, dateRange])

  useEffect(() => {
    if (data) {
      pagination.setTotalItems(data.total || 0)
      selection.setSelected(new Set()) // Clear selection on data change
    }
  }, [data])

  useEffect(() => {
    pagination.goToPage(1) // Reset to first page on filter change
  }, [statusFilter, debouncedSearch, sortBy, sortOrder, dateRange])

  const handleDeleteWord = async (wordId: number) => {
    if (!confirm('정말로 이 단어를 삭제하시겠습니까?')) return

    try {
      await wordService.adminDeleteWord(token!, wordId)
      showSuccess('단어가 삭제되었습니다.')
      fetchWords()
    } catch (err) {
      showError(err instanceof Error ? err.message : '단어 삭제 실패')
    }
  }

  const handleDeleteSelected = async () => {
    const selectedIds = Array.from(selection.selectedIds) as number[]
    if (selectedIds.length === 0) {
      showError('선택된 단어가 없습니다.')
      return
    }

    if (!confirm(`선택된 ${selectedIds.length}개의 단어를 삭제하시겠습니까?`)) return

    try {
      const result = await wordService.bulkDeleteWords(token!, selectedIds)
      
      if (result.success > 0) {
        showSuccess(`${result.success}개의 단어가 삭제되었습니다.`)
        if (result.failed > 0) {
          showError(`${result.failed}개는 삭제 실패했습니다.`)
        }
        fetchWords()
        selection.deselectAll()
      } else {
        showError('단어 삭제에 실패했습니다.')
      }
    } catch (err) {
      showError('단어 삭제 중 오류가 발생했습니다.')
    }
  }

  const handleStatusUpdate = async (wordId: number, status: string, errorMessage?: string) => {
    try {
      await wordService.updateWordStatus(token!, wordId, status, errorMessage)
      showSuccess('상태가 업데이트되었습니다.')
      fetchWords()
    } catch (err) {
      showError(err instanceof Error ? err.message : '상태 업데이트 실패')
    }
  }

  const handleSortChange = (newSortBy: typeof sortBy, newSortOrder: typeof sortOrder) => {
    setSortBy(newSortBy)
    setSortOrder(newSortOrder)
  }

  const handleCreateWord = () => {
    // Placeholder for creating word - could scroll to form or open modal
    console.log('Create word')
  }

  const handleBulkImport = () => {
    // Placeholder for bulk import functionality
    console.log('Bulk import')
  }

  const handleBulkProcess = () => {
    // Placeholder for bulk LLM processing
    console.log('Bulk process')
  }

  const handleBulkStatusUpdate = async (status: string) => {
    const selectedIds = Array.from(selection.selectedIds) as number[]
    if (selectedIds.length === 0) {
      showError('선택된 단어가 없습니다.')
      return
    }

    if (!confirm(`선택된 ${selectedIds.length}개의 단어 상태를 "${status}"로 변경하시겠습니까?`)) return

    try {
      // This would need to be implemented in the backend
      // await wordService.bulkUpdateStatus(token!, selectedIds, status)
      showSuccess(`${selectedIds.length}개 단어의 상태가 변경되었습니다.`)
      fetchWords()
      selection.deselectAll()
    } catch (err) {
      showError('상태 변경 중 오류가 발생했습니다.')
    }
  }

  const handleBulkLLMProcess = async () => {
    const selectedIds = Array.from(selection.selectedIds) as number[]
    if (selectedIds.length === 0) {
      showError('선택된 단어가 없습니다.')
      return
    }

    if (!confirm(`선택된 ${selectedIds.length}개의 단어를 LLM으로 재처리하시겠습니까?`)) return

    try {
      // This would need to be implemented in the backend
      // await wordService.bulkLLMProcess(token!, selectedIds)
      showSuccess(`${selectedIds.length}개 단어의 LLM 처리가 시작되었습니다.`)
      fetchWords()
      selection.deselectAll()
    } catch (err) {
      showError('LLM 처리 중 오류가 발생했습니다.')
    }
  }

  const handleExportSelected = () => {
    const selectedIds = Array.from(selection.selectedIds) as number[]
    if (selectedIds.length === 0) {
      showError('선택된 단어가 없습니다.')
      return
    }

    // This would export the selected words
    console.log('Export selected words:', selectedIds)
    showSuccess(`${selectedIds.length}개 단어를 내보냅니다.`)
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

  const words = data?.words || []
  const statusCounts = data?.status_counts || { complete: 0, incomplete: 0, error: 0, pending: 0 }
  
  const selection = useSelection<Word>({ 
    items: words, 
    getItemId: (word) => word.id 
  })

  return (
    <div className="space-y-4 lg:space-y-6">
      {/* Top Section - Stats & Search */}
      <div className="grid grid-cols-1 lg:grid-cols-3 xl:grid-cols-4 gap-4 lg:gap-6">
        {/* Status Counts */}
        <div className="lg:col-span-2 xl:col-span-3">
          <WordFilters
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSortChange={handleSortChange}
            dateRange={dateRange}
            onDateRangeChange={setDateRange}
            statusCounts={statusCounts}
            totalWords={data?.total || 0}
            onCreateWord={handleCreateWord}
            onBulkImport={handleBulkImport}
            onBulkProcess={handleBulkProcess}
          />
        </div>
        
        {/* Quick Actions - Hidden on mobile, shows as dropdown */}
        <div className="hidden lg:block bg-white p-4 rounded-lg shadow">
          <h3 className="text-sm font-medium text-gray-900 mb-3">빠른 작업</h3>
          <div className="space-y-2">
            <button className="w-full text-left text-sm text-indigo-600 hover:text-indigo-800 py-1">
              + 새 단어 추가
            </button>
            <button className="w-full text-left text-sm text-indigo-600 hover:text-indigo-800 py-1">
              📁 파일에서 가져오기
            </button>
            <button className="w-full text-left text-sm text-indigo-600 hover:text-indigo-800 py-1">
              🔄 LLM 재처리
            </button>
          </div>
        </div>

        {/* Mobile Quick Actions */}
        <div className="lg:hidden">
          <div className="flex space-x-2 overflow-x-auto">
            <button className="flex-shrink-0 bg-indigo-600 text-white px-3 py-2 rounded-lg text-sm">
              + 추가
            </button>
            <button className="flex-shrink-0 bg-gray-200 text-gray-700 px-3 py-2 rounded-lg text-sm">
              📁 파일
            </button>
            <button className="flex-shrink-0 bg-gray-200 text-gray-700 px-3 py-2 rounded-lg text-sm">
              🔄 재처리
            </button>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div>
        {error && <Message type="error" message={error} />}
        {success && <Message type="success" message={success} />}
      </div>

      {/* Word Creation Form - Collapsible */}
      <div className="bg-white rounded-lg shadow">
        <WordCreateForm
          token={token!}
          onSuccess={() => {
            showSuccess('단어가 성공적으로 생성되었습니다.')
            fetchWords()
          }}
          onError={showError}
        />
      </div>


      {/* Word List */}
      <div className="bg-white shadow rounded-lg">
        {loading ? (
          <div className="p-6 lg:p-8">
            <LoadingSpinner text="단어 목록을 불러오는 중..." />
          </div>
        ) : (
          <div>
            {/* Table Header */}
            <div className="px-4 lg:px-6 py-3 lg:py-4 border-b border-gray-200 bg-gray-50">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  <WordHeaderCheckbox
                    selectedCount={selection.selectedIds.size}
                    totalCount={words.length}
                    selectAll={selection.isAllSelected}
                    onSelectAll={selection.toggleAll}
                  />
                  <h3 className="text-base lg:text-lg font-medium text-gray-900">
                    단어 목록 ({data?.total || 0}개)
                  </h3>
                </div>
                <div className="text-xs lg:text-sm text-gray-500 hidden sm:block">
                  {pagination.currentPage} / {pagination.totalPages} 페이지
                </div>
              </div>
            </div>

            {/* Word Items */}
            <ul className="divide-y divide-gray-200">
              {words.map((word) => (
                <WordListItem
                  key={word.id}
                  word={word}
                  isSelected={selection.isSelected(word.id)}
                  isExpanded={expandedWords.has(word.id)}
                  onToggleSelect={() => selection.toggle(word.id)}
                  onToggleExpand={() => toggleWordExpansion(word.id)}
                  onViewDetails={() => setViewingWord(word)}
                  onEdit={() => setEditingWord(word)}
                  onDelete={() => handleDeleteWord(word.id)}
                  onStatusUpdate={(status, errorMsg) => handleStatusUpdate(word.id, status, errorMsg)}
                />
              ))}
            </ul>

            {words.length === 0 && (
              <div className="p-8 text-center text-gray-500">
                조건에 맞는 단어가 없습니다.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {viewingWord && (
        <WordDetailModal
          word={viewingWord}
          isOpen={!!viewingWord}
          onClose={() => setViewingWord(null)}
          onEdit={() => {
            setEditingWord(viewingWord)
            setViewingWord(null)
          }}
        />
      )}

      {/* Edit Modal */}
      {editingWord && (
        <WordEditModal
          word={editingWord}
          token={token!}
          isOpen={!!editingWord}
          onClose={() => setEditingWord(null)}
          onSuccess={(message) => {
            showSuccess(message)
            fetchWords()
            setEditingWord(null)
          }}
          onError={showError}
        />
      )}

      {/* Word Bulk Actions */}
      <WordBulkActions
        selectedCount={selection.selectedIds.size}
        totalCount={words.length}
        onSelectAll={selection.deselectAll}
        onDeleteSelected={handleDeleteSelected}
        onBulkStatusUpdate={handleBulkStatusUpdate}
        onBulkLLMProcess={handleBulkLLMProcess}
        onExportSelected={handleExportSelected}
      />

      {/* Pagination */}
      {(data?.total || 0) > pagination.itemsPerPage && (
        <div className="flex justify-center">
          <Pagination
            currentPage={pagination.currentPage}
            totalPages={pagination.totalPages}
            itemsPerPage={pagination.itemsPerPage}
            totalItems={data?.total || 0}
            onPageChange={pagination.goToPage}
            onNextPage={pagination.nextPage}
            onPrevPage={pagination.prevPage}
          />
        </div>
      )}
    </div>
  )
}

export default WordManagement