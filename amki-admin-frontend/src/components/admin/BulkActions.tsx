import React from 'react'
import { Button } from '../ui'

interface BulkActionsProps {
  selectedCount: number
  totalCount: number
  selectAll: boolean
  onSelectAll: () => void
  onDeleteSelected: () => void
}

interface HeaderCheckboxProps {
  selectedCount: number
  totalCount: number
  selectAll: boolean
  onSelectAll: () => void
}

interface FloatingActionBarProps {
  selectedCount: number
  totalCount: number
  onSelectAll: () => void
  onDeleteSelected: () => void
}

// Header checkbox component for table header
export const HeaderCheckbox: React.FC<HeaderCheckboxProps> = ({
  selectedCount,
  totalCount,
  selectAll,
  onSelectAll,
}) => {
  if (totalCount === 0) return null
  
  const isIndeterminate = selectedCount > 0 && !selectAll
  
  return (
    <div className="flex items-center space-x-3">
      <label className="flex items-center cursor-pointer group">
        <div className="relative">
          <input
            type="checkbox"
            checked={selectAll}
            onChange={onSelectAll}
            className="sr-only"
          />
          <div className={`
            w-4 h-4 rounded border-2 transition-all duration-200 flex items-center justify-center
            ${selectAll 
              ? 'bg-indigo-600 border-indigo-600' 
              : isIndeterminate
                ? 'bg-indigo-100 border-indigo-400'
                : 'border-gray-300 hover:border-indigo-400 group-hover:border-indigo-500'
            }
          `}>
            {selectAll ? (
              <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
              </svg>
            ) : isIndeterminate ? (
              <div className="w-2 h-0.5 bg-indigo-600 rounded-full"></div>
            ) : null}
          </div>
        </div>
        <span className="ml-2 text-xs text-gray-500 group-hover:text-gray-700 transition-colors select-none">
          {selectAll ? '전체해제' : isIndeterminate ? '전체선택' : '전체선택'}
        </span>
      </label>
      
      {selectedCount > 0 && (
        <div className="flex items-center space-x-1 animate-in fade-in-0 slide-in-from-left-1 duration-200">
          <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-pulse"></div>
          <span className="text-xs text-indigo-600 font-semibold bg-indigo-50 px-2 py-0.5 rounded-full transition-all duration-200">
            {selectedCount}/{totalCount}
          </span>
        </div>
      )}
    </div>
  )
}

// Floating action bar component
export const FloatingActionBar: React.FC<FloatingActionBarProps> = ({
  selectedCount,
  totalCount,
  onSelectAll,
  onDeleteSelected,
}) => {
  if (selectedCount === 0) return null

  return (
    <div className="fixed bottom-6 left-1/2 transform -translate-x-1/2 z-40 transition-all duration-300 ease-in-out">
      <div className="bg-white shadow-xl rounded-2xl border border-gray-100 px-5 py-4 backdrop-blur-sm bg-white/95 animate-in slide-in-from-bottom-2 fade-in-0 duration-300">
        <div className="flex items-center space-x-5">
          {/* Selection indicator */}
          <div className="flex items-center space-x-3">
            <div className="relative">
              <div className="w-3 h-3 bg-indigo-500 rounded-full animate-pulse"></div>
              <div className="absolute inset-0 w-3 h-3 bg-indigo-500 rounded-full animate-ping opacity-20"></div>
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-semibold text-gray-900">
                {selectedCount}개 선택됨
              </span>
              <span className="text-xs text-gray-500">
                총 {totalCount}개 중
              </span>
            </div>
          </div>
          
          {/* Divider */}
          <div className="h-8 w-px bg-gray-200"></div>
          
          {/* Actions */}
          <div className="flex items-center space-x-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={onSelectAll}
              className="text-gray-500 hover:text-gray-700 hover:bg-gray-50 px-3 py-2 transition-colors"
            >
              <svg className="h-4 w-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
              <span className="text-xs">해제</span>
            </Button>
            
            <Button
              variant="danger"
              size="sm"
              onClick={onDeleteSelected}
              className="flex items-center space-x-1 bg-red-500 hover:bg-red-600 text-white px-4 py-2 transition-colors"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" 
                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
              <span className="text-xs font-medium">삭제</span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

// Legacy BulkActions component (kept for backward compatibility)
const BulkActions: React.FC<BulkActionsProps> = ({
  selectedCount,
  totalCount,
  selectAll,
  onSelectAll,
  onDeleteSelected,
}) => {
  return (
    <>
      <HeaderCheckbox
        selectedCount={selectedCount}
        totalCount={totalCount}
        selectAll={selectAll}
        onSelectAll={onSelectAll}
      />
      <FloatingActionBar
        selectedCount={selectedCount}
        totalCount={totalCount}
        onSelectAll={onSelectAll}
        onDeleteSelected={onDeleteSelected}
      />
    </>
  )
}

export default BulkActions