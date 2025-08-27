import React, { useState } from 'react'
import { Button } from '../ui'

interface WordBulkActionsProps {
  selectedCount: number
  totalCount: number
  onSelectAll: () => void
  onDeleteSelected: () => void
  onBulkStatusUpdate: (status: string) => void
  onBulkLLMProcess: () => void
  onExportSelected: () => void
}

interface WordHeaderCheckboxProps {
  selectedCount: number
  totalCount: number
  selectAll: boolean
  onSelectAll: () => void
}

interface WordFloatingActionBarProps {
  selectedCount: number
  totalCount: number
  onSelectAll: () => void
  onDeleteSelected: () => void
  onBulkStatusUpdate: (status: string) => void
  onBulkLLMProcess: () => void
  onExportSelected: () => void
}

// Header checkbox component for word table header
export const WordHeaderCheckbox: React.FC<WordHeaderCheckboxProps> = ({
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

// Floating action bar component for word-specific bulk operations
export const WordFloatingActionBar: React.FC<WordFloatingActionBarProps> = ({
  selectedCount,
  totalCount,
  onSelectAll,
  onDeleteSelected,
  onBulkStatusUpdate,
  onBulkLLMProcess,
  onExportSelected,
}) => {
  const [showStatusMenu, setShowStatusMenu] = useState(false)

  if (selectedCount === 0) return null

  const statusOptions = [
    { key: 'complete', label: '완료', color: 'text-green-700', icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' },
    { key: 'incomplete', label: '불완전', color: 'text-yellow-700', icon: 'M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z' },
    { key: 'pending', label: '대기', color: 'text-blue-700', icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z' },
    { key: 'error', label: '오류', color: 'text-red-700', icon: 'M6 18L18 6M6 6l12 12' },
  ]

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

            {/* Status Update Menu */}
            <div className="relative">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowStatusMenu(!showStatusMenu)}
                className="flex items-center space-x-1 bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 transition-colors"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
                <span className="text-xs font-medium">상태변경</span>
                <svg className={`h-3 w-3 transition-transform ${showStatusMenu ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                </svg>
              </Button>

              {showStatusMenu && (
                <div className="absolute bottom-full mb-2 left-0 bg-white rounded-lg shadow-lg border border-gray-200 py-1 min-w-[120px]">
                  {statusOptions.map((option) => (
                    <button
                      key={option.key}
                      onClick={() => {
                        onBulkStatusUpdate(option.key)
                        setShowStatusMenu(false)
                      }}
                      className={`w-full px-3 py-2 text-left text-xs hover:bg-gray-50 flex items-center space-x-2 ${option.color} transition-colors`}
                    >
                      <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={option.icon} />
                      </svg>
                      <span>{option.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <Button
              variant="secondary"
              size="sm"
              onClick={onBulkLLMProcess}
              className="flex items-center space-x-1 bg-purple-500 hover:bg-purple-600 text-white px-4 py-2 transition-colors"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
              </svg>
              <span className="text-xs font-medium">LLM처리</span>
            </Button>

            <Button
              variant="secondary"
              size="sm"
              onClick={onExportSelected}
              className="flex items-center space-x-1 bg-green-500 hover:bg-green-600 text-white px-4 py-2 transition-colors"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 19l3 3m0 0l3-3m-3 3V10" />
              </svg>
              <span className="text-xs font-medium">내보내기</span>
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

// Main WordBulkActions component
const WordBulkActions: React.FC<WordBulkActionsProps> = ({
  selectedCount,
  totalCount,
  onSelectAll,
  onDeleteSelected,
  onBulkStatusUpdate,
  onBulkLLMProcess,
  onExportSelected,
}) => {
  return (
    <>
      <WordFloatingActionBar
        selectedCount={selectedCount}
        totalCount={totalCount}
        onSelectAll={onSelectAll}
        onDeleteSelected={onDeleteSelected}
        onBulkStatusUpdate={onBulkStatusUpdate}
        onBulkLLMProcess={onBulkLLMProcess}
        onExportSelected={onExportSelected}
      />
    </>
  )
}

export default WordBulkActions