import React from 'react'
import { Button } from '../ui'

interface BulkActionsProps {
  selectedCount: number
  totalCount: number
  selectAll: boolean
  onSelectAll: (checked: boolean) => void
  onDeleteSelected: () => void
}

const BulkActions: React.FC<BulkActionsProps> = ({
  selectedCount,
  totalCount,
  selectAll,
  onSelectAll,
  onDeleteSelected,
}) => {
  if (totalCount === 0) return null

  return (
    <div className="bg-white shadow rounded-lg mb-4 p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <label className="flex items-center space-x-2">
            <input
              type="checkbox"
              checked={selectAll}
              onChange={(e) => onSelectAll(e.target.checked)}
              className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            <span className="text-sm text-gray-700">
              전체 선택 ({totalCount}개)
            </span>
          </label>
          {selectedCount > 0 && (
            <span className="text-sm text-blue-600">
              {selectedCount}개 선택됨
            </span>
          )}
        </div>
        {selectedCount > 0 && (
          <Button
            variant="danger"
            size="sm"
            onClick={onDeleteSelected}
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" 
                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
            <span>선택된 항목 삭제</span>
          </Button>
        )}
      </div>
    </div>
  )
}

export default BulkActions