import React from 'react'
import type { StatusCounts } from '../../types'
import { Badge } from '../ui'

interface WordFiltersProps {
  statusFilter: string
  onStatusFilterChange: (status: string) => void
  searchQuery: string
  onSearchChange: (query: string) => void
  statusCounts: StatusCounts
  totalWords: number
}

const WordFilters: React.FC<WordFiltersProps> = ({
  statusFilter,
  onStatusFilterChange,
  searchQuery,
  onSearchChange,
  statusCounts,
  totalWords,
}) => {
  const handleStatusClick = (status: string) => {
    onStatusFilterChange(statusFilter === status ? '' : status)
  }

  return (
    <div className="flex justify-between items-center mb-4">
      <div>
        <h2 className="text-lg font-medium">단어 관리</h2>
        <p className="text-sm text-gray-600 mt-1">총 {totalWords.toLocaleString()}개의 단어</p>
        <div className="flex space-x-4 mt-2">
          <Badge
            variant="success"
            onClick={() => handleStatusClick('complete')}
            className={statusFilter === 'complete' ? 'ring-2 ring-green-300' : ''}
          >
            완료: {statusCounts.complete.toLocaleString()}개
          </Badge>
          <Badge
            variant="warning"
            onClick={() => handleStatusClick('incomplete')}
            className={statusFilter === 'incomplete' ? 'ring-2 ring-yellow-300' : ''}
          >
            불완전: {statusCounts.incomplete.toLocaleString()}개
          </Badge>
          <Badge
            variant="danger"
            onClick={() => handleStatusClick('error')}
            className={statusFilter === 'error' ? 'ring-2 ring-red-300' : ''}
          >
            오류: {statusCounts.error.toLocaleString()}개
          </Badge>
          <Badge
            variant="default"
            onClick={() => handleStatusClick('pending')}
            className={statusFilter === 'pending' ? 'ring-2 ring-gray-300' : ''}
          >
            대기: {statusCounts.pending.toLocaleString()}개
          </Badge>
          {statusFilter && (
            <Badge
              variant="info"
              onClick={() => onStatusFilterChange('')}
            >
              전체 보기
            </Badge>
          )}
        </div>
      </div>
      <div className="flex space-x-4">
        <select
          value={statusFilter}
          onChange={(e) => onStatusFilterChange(e.target.value)}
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
          onChange={(e) => onSearchChange(e.target.value)}
          className="border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
        />
      </div>
    </div>
  )
}

export default WordFilters