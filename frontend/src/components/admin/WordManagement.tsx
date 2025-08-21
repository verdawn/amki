import React, { useState, useEffect } from 'react'
import type { Word } from '../../types'
import { wordService } from '../../services'
import { useApi, usePagination, useSelection, useMessages, useDebounce } from '../../hooks'
import { useAdmin } from '../../contexts'
import { LoadingSpinner, Message } from '../ui'
import WordFilters from './WordFilters'
import WordCreateForm from './WordCreateForm'
import BulkActions from './BulkActions'
import WordListItem from './WordListItem'
import Pagination from './Pagination'

const WordManagement: React.FC = () => {
  const { token } = useAdmin()
  const [statusFilter, setStatusFilter] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [expandedWords, setExpandedWords] = useState<Set<number>>(new Set())
  
  const debouncedSearch = useDebounce(searchQuery, 500)
  const { error, success, showError, showSuccess } = useMessages()
  
  const pagination = usePagination({ initialLimit: 20 })
  const selection = useSelection<Word>({ getItemId: (word) => word.id })
  
  const { data, loading, execute: fetchWords } = useApi(
    () => wordService.getAllWords(token!, {
      page: pagination.currentPage,
      limit: pagination.itemsPerPage,
      status: statusFilter,
      search: debouncedSearch,
    })
  )

  useEffect(() => {
    fetchWords()
  }, [pagination.currentPage, statusFilter, debouncedSearch])

  useEffect(() => {
    if (data) {
      pagination.setTotalItems(data.total || 0)
      selection.setSelected(new Set()) // Clear selection on data change
    }
  }, [data])

  useEffect(() => {
    pagination.goToPage(1) // Reset to first page on filter change
  }, [statusFilter, debouncedSearch])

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
            statusCounts={statusCounts}
            totalWords={data?.total || 0}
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

      {/* Bulk Actions */}
      <div className="bg-white rounded-lg shadow p-3 lg:p-4">
        <BulkActions
          selectedCount={selection.selectedIds.size}
          totalCount={words.length}
          selectAll={selection.isAllSelected}
          onSelectAll={selection.toggleAll}
          onDeleteSelected={handleDeleteSelected}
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
                <h3 className="text-base lg:text-lg font-medium text-gray-900">
                  단어 목록 ({data?.total || 0}개)
                </h3>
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
                  onEdit={() => {/* TODO: Implement edit */}}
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