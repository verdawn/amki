import React from 'react'
import { Button } from '../ui'
import type { StatusCounts } from '../../types'

interface WordFiltersProps {
  statusFilter: string
  onStatusFilterChange: (status: string) => void
  searchQuery: string
  onSearchChange: (query: string) => void
  sortBy: 'word' | 'created_at' | 'updated_at' | 'status'
  sortOrder: 'asc' | 'desc'
  onSortChange: (sortBy: 'word' | 'created_at' | 'updated_at' | 'status', sortOrder: 'asc' | 'desc') => void
  dateRange: { start: string; end: string }
  onDateRangeChange: (range: { start: string; end: string }) => void
  statusCounts: StatusCounts
  totalWords: number
  onCreateWord: () => void
  onBulkImport: () => void
  onBulkProcess: () => void
}

const WordFilters: React.FC<WordFiltersProps> = ({
  statusFilter,
  onStatusFilterChange,
  searchQuery,
  onSearchChange,
  sortBy,
  sortOrder,
  onSortChange,
  dateRange,
  onDateRangeChange,
  statusCounts,
  totalWords,
  onCreateWord,
  onBulkImport,
  onBulkProcess,
}) => {
  const statusOptions = [
    { key: 'all', label: '전체', count: totalWords, color: 'gray' },
    { key: 'complete', label: '완료', count: statusCounts.complete, color: 'green' },
    { key: 'incomplete', label: '불완전', count: statusCounts.incomplete, color: 'yellow' },
    { key: 'pending', label: '대기', count: statusCounts.pending, color: 'blue' },
    { key: 'error', label: '오류', count: statusCounts.error, color: 'red' },
  ]

  const sortOptions = [
    { key: 'word', label: '단어명' },
    { key: 'created_at', label: '생성일' },
    { key: 'updated_at', label: '수정일' },
    { key: 'status', label: '상태' },
  ] as const

  const getStatusColor = (color: string) => {
    const colors: Record<string, string> = {
      green: 'bg-green-100 text-green-800 border-green-200',
      yellow: 'bg-yellow-100 text-yellow-800 border-yellow-200',
      blue: 'bg-blue-100 text-blue-800 border-blue-200',
      red: 'bg-red-100 text-red-800 border-red-200',
      gray: 'bg-gray-100 text-gray-800 border-gray-200',
    }
    return colors[color] || colors.gray
  }

  return (
    <div className="bg-white p-4 lg:p-6 rounded-lg shadow space-y-4">
      {/* Header with Total Count and Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between space-y-4 lg:space-y-0">
        <div className="flex items-center space-x-4">
          <h3 className="text-lg font-medium text-gray-900">
            단어 관리 <span className="text-sm font-normal text-gray-500">({totalWords.toLocaleString()}개)</span>
          </h3>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={onCreateWord} variant="primary" size="sm">
            + 새 단어
          </Button>
          <Button onClick={onBulkImport} variant="secondary" size="sm">
            📁 일괄 가져오기
          </Button>
          <Button onClick={onBulkProcess} variant="secondary" size="sm">
            🤖 LLM 처리
          </Button>
        </div>
      </div>

      {/* Search and Sort */}
      <div className="flex flex-col lg:flex-row lg:items-center space-y-4 lg:space-y-0 lg:space-x-6">
        <div className="flex-1">
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <input
              type="text"
              placeholder="단어 검색..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md text-sm placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
            />
          </div>
        </div>

        {/* Sort Controls */}
        <div className="flex items-center space-x-3">
          <select
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value as typeof sortBy, sortOrder)}
            className="text-sm border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
          >
            {sortOptions.map(option => (
              <option key={option.key} value={option.key}>
                {option.label}
              </option>
            ))}
          </select>
          <button
            onClick={() => onSortChange(sortBy, sortOrder === 'asc' ? 'desc' : 'asc')}
            className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
            title={sortOrder === 'asc' ? '오름차순' : '내림차순'}
          >
            <svg className={`h-4 w-4 transition-transform ${sortOrder === 'desc' ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 11l5-5m0 0l5 5m-5-5v12" />
            </svg>
          </button>
        </div>
      </div>

      {/* Status Filter */}
      <div className="flex flex-wrap gap-2">
        {statusOptions.map(option => (
          <button
            key={option.key}
            onClick={() => onStatusFilterChange(option.key === 'all' ? '' : option.key)}
            className={`inline-flex items-center px-3 py-1.5 rounded-full text-xs font-medium transition-colors border ${
              (option.key === 'all' && !statusFilter) || statusFilter === option.key
                ? option.key === 'all' 
                  ? 'bg-indigo-100 text-indigo-800 border-indigo-200'
                  : getStatusColor(option.color)
                : 'bg-white text-gray-700 hover:bg-gray-50 border-gray-200'
            }`}
          >
            {option.label}
            <span className="ml-1.5 px-1.5 py-0.5 bg-white bg-opacity-80 rounded text-xs">
              {option.count.toLocaleString()}
            </span>
          </button>
        ))}
      </div>

      {/* Date Range Filter */}
      <div className="border-t pt-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between space-y-3 lg:space-y-0">
          <label className="text-sm font-medium text-gray-700">날짜 범위</label>
          <div className="flex items-center space-x-3">
            <input
              type="date"
              value={dateRange.start}
              onChange={(e) => onDateRangeChange({ ...dateRange, start: e.target.value })}
              className="text-sm border border-gray-300 rounded px-3 py-1 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
            />
            <span className="text-sm text-gray-500">~</span>
            <input
              type="date"
              value={dateRange.end}
              onChange={(e) => onDateRangeChange({ ...dateRange, end: e.target.value })}
              className="text-sm border border-gray-300 rounded px-3 py-1 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
            />
            {(dateRange.start || dateRange.end) && (
              <button
                onClick={() => onDateRangeChange({ start: '', end: '' })}
                className="text-sm text-gray-500 hover:text-gray-700"
              >
                초기화
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Statistics Summary */}
      <div className="border-t pt-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="text-center">
            <div className="text-2xl font-bold text-gray-900">{totalWords.toLocaleString()}</div>
            <div className="text-xs text-gray-500">전체 단어</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-green-600">
              {Math.round((statusCounts.complete / totalWords) * 100) || 0}%
            </div>
            <div className="text-xs text-gray-500">완료율</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-blue-600">
              {statusCounts.pending.toLocaleString()}
            </div>
            <div className="text-xs text-gray-500">처리 대기</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-red-600">
              {statusCounts.error.toLocaleString()}
            </div>
            <div className="text-xs text-gray-500">오류 발생</div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default WordFilters