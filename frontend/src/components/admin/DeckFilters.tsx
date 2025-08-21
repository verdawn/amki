import React from 'react'
import { Button } from '../ui'

interface DeckFiltersProps {
  searchQuery: string
  onSearchChange: (query: string) => void
  visibilityFilter: 'all' | 'public' | 'private'
  onVisibilityFilterChange: (filter: 'all' | 'public' | 'private') => void
  sortBy: 'name' | 'created_at' | 'word_count'
  sortOrder: 'asc' | 'desc'
  onSortChange: (sortBy: 'name' | 'created_at' | 'word_count', sortOrder: 'asc' | 'desc') => void
  wordCountRange: { min: number; max: number }
  onWordCountRangeChange: (range: { min: number; max: number }) => void
  visibilityCounts: {
    all: number
    public: number
    private: number
  }
  totalDecks: number
  onCreateDeck: () => void
  onFileUpload: () => void
}

const DeckFilters: React.FC<DeckFiltersProps> = ({
  searchQuery,
  onSearchChange,
  visibilityFilter,
  onVisibilityFilterChange,
  sortBy,
  sortOrder,
  onSortChange,
  wordCountRange,
  onWordCountRangeChange,
  visibilityCounts,
  totalDecks,
  onCreateDeck,
  onFileUpload,
}) => {
  const visibilityOptions = [
    { key: 'all', label: '전체', count: visibilityCounts.all },
    { key: 'public', label: '공개', count: visibilityCounts.public },
    { key: 'private', label: '비공개', count: visibilityCounts.private },
  ] as const

  const sortOptions = [
    { key: 'name', label: '이름순' },
    { key: 'created_at', label: '생성일순' },
    { key: 'word_count', label: '단어수순' },
  ] as const

  return (
    <div className="bg-white p-4 lg:p-6 rounded-lg shadow space-y-4">
      {/* Header with Total Count and Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between space-y-4 lg:space-y-0">
        <div className="flex items-center space-x-4">
          <h3 className="text-lg font-medium text-gray-900">
            덱 관리 <span className="text-sm font-normal text-gray-500">({totalDecks}개)</span>
          </h3>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={onCreateDeck} variant="primary" size="sm">
            + 새 덱
          </Button>
          <Button onClick={onFileUpload} variant="secondary" size="sm">
            📁 파일 업로드
          </Button>
        </div>
      </div>

      {/* Search */}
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
              placeholder="덱 이름으로 검색..."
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
            onChange={(e) => onSortChange(e.target.value as 'name' | 'created_at' | 'word_count', sortOrder)}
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

      {/* Visibility Filter */}
      <div className="flex flex-wrap gap-2">
        {visibilityOptions.map(option => (
          <button
            key={option.key}
            onClick={() => onVisibilityFilterChange(option.key)}
            className={`inline-flex items-center px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
              visibilityFilter === option.key
                ? 'bg-indigo-100 text-indigo-800 border border-indigo-200'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200 border border-gray-200'
            }`}
          >
            {option.label}
            <span className="ml-1.5 px-1.5 py-0.5 bg-white bg-opacity-80 rounded text-xs">
              {option.count}
            </span>
          </button>
        ))}
      </div>

      {/* Word Count Range Filter */}
      <div className="border-t pt-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between space-y-3 lg:space-y-0">
          <label className="text-sm font-medium text-gray-700">단어 개수 범위</label>
          <div className="flex items-center space-x-3">
            <input
              type="number"
              min="0"
              value={wordCountRange.min}
              onChange={(e) => onWordCountRangeChange({ ...wordCountRange, min: Math.max(0, parseInt(e.target.value) || 0) })}
              className="w-20 px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
              placeholder="최소"
            />
            <span className="text-sm text-gray-500">~</span>
            <input
              type="number"
              min={wordCountRange.min}
              value={wordCountRange.max}
              onChange={(e) => onWordCountRangeChange({ ...wordCountRange, max: Math.max(wordCountRange.min, parseInt(e.target.value) || 10000) })}
              className="w-20 px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
              placeholder="최대"
            />
            <span className="text-xs text-gray-500">개</span>
          </div>
        </div>
      </div>
    </div>
  )
}

export default DeckFilters