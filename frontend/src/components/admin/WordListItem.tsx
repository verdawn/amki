import React from 'react'
import type { Word } from '../../types'
import { Badge, Button } from '../ui'

interface WordListItemProps {
  word: Word
  isSelected: boolean
  isExpanded: boolean
  onToggleSelect: (checked: boolean) => void
  onToggleExpand: () => void
  onEdit: () => void
  onDelete: () => void
  onStatusUpdate: (status: string, errorMessage?: string) => void
}

const WordListItem: React.FC<WordListItemProps> = ({
  word,
  isSelected,
  isExpanded,
  onToggleSelect,
  onToggleExpand,
  onEdit,
  onDelete,
  onStatusUpdate,
}) => {
  const getStatusBadge = (status: string) => {
    const variants: Record<string, 'success' | 'danger' | 'warning' | 'default'> = {
      complete: 'success',
      error: 'danger',
      incomplete: 'warning',
      pending: 'default',
    }
    
    const labels: Record<string, string> = {
      complete: 'Complete',
      error: 'Error',
      incomplete: 'Incomplete',
      pending: 'Pending',
    }
    
    return (
      <Badge variant={variants[status] || 'default'}>
        {labels[status] || 'Unknown'}
      </Badge>
    )
  }

  return (
    <li>
      <div className="px-4 py-4">
        <div 
          className="flex items-center justify-between cursor-pointer"
          onClick={onToggleExpand}
        >
          <div className="flex items-center space-x-3">
            <input
              type="checkbox"
              checked={isSelected}
              onChange={(e) => onToggleSelect(e.target.checked)}
              onClick={(e) => e.stopPropagation()}
              className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            <span className="text-sm font-medium text-gray-900">
              {word.word}
            </span>
            {getStatusBadge(word.status)}
          </div>
          <div className="flex items-center space-x-2" onClick={(e) => e.stopPropagation()}>
            <Button
              variant="ghost"
              size="sm"
              onClick={onEdit}
            >
              수정
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={onDelete}
              className="text-red-600 hover:text-red-800"
            >
              삭제
            </Button>
            {word.status !== 'complete' && (
              <Button
                variant="success"
                size="sm"
                onClick={() => onStatusUpdate('complete')}
              >
                완료 처리
              </Button>
            )}
            {word.status !== 'error' && (
              <Button
                variant="danger"
                size="sm"
                onClick={() => onStatusUpdate('error', '관리자에 의해 오류 처리됨')}
              >
                오류 처리
              </Button>
            )}
          </div>
        </div>
        
        {isExpanded && (
          <div className="mt-3 space-y-2">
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
    </li>
  )
}

export default WordListItem