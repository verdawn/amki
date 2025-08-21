import React from 'react'
import { Button } from '../ui'
import type { DeckWithStats } from '../../types'

interface DeckListItemProps {
  deck: DeckWithStats
  isSelected: boolean
  onToggleSelect: (deckId: number) => void
  onEdit: (deck: DeckWithStats) => void
  onDelete: (deckId: number) => void
  onViewDetails: (deck: DeckWithStats) => void
  onClone: (deck: DeckWithStats) => void
}

const DeckListItem: React.FC<DeckListItemProps> = ({
  deck,
  isSelected,
  onToggleSelect,
  onEdit,
  onDelete,
  onViewDetails,
  onClone,
}) => {
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('ko-KR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })
  }

  const formatDaysAgo = (dateString: string | undefined) => {
    if (!dateString) return '학습 기록 없음'
    const days = Math.floor((Date.now() - new Date(dateString).getTime()) / (1000 * 60 * 60 * 24))
    if (days === 0) return '오늘'
    if (days === 1) return '어제'
    return `${days}일 전`
  }

  const getStatusColor = (rate: number) => {
    if (rate >= 80) return 'text-green-600 bg-green-100'
    if (rate >= 50) return 'text-yellow-600 bg-yellow-100'
    return 'text-red-600 bg-red-100'
  }

  const getFamiliarityColor = (familiarity: number) => {
    if (familiarity >= 4) return 'text-emerald-600 bg-emerald-100'
    if (familiarity >= 3) return 'text-green-600 bg-green-100'
    if (familiarity >= 2) return 'text-yellow-600 bg-yellow-100'
    return 'text-red-600 bg-red-100'
  }

  const getVisibilityBadge = () => {
    if (deck.is_public) {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
          <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          공개
        </span>
      )
    }
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
        <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
        </svg>
        비공개
      </span>
    )
  }

  return (
    <li className={`transition-all duration-150 hover:bg-gray-50 ${
      isSelected ? 'bg-indigo-50 border-l-4 border-indigo-500' : ''
    }`}>
      <div className="px-4 lg:px-6 py-4">
        <div className="flex items-start justify-between">
          <div className="flex items-start space-x-3 flex-1">
            {/* Selection Checkbox */}
            <div className="flex items-center h-6">
              <input
                type="checkbox"
                checked={isSelected}
                onChange={() => onToggleSelect(deck.id)}
                className="w-4 h-4 text-indigo-600 bg-gray-100 border-gray-300 rounded focus:ring-indigo-500 focus:ring-2"
              />
            </div>

            {/* Deck Info */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center space-x-3 mb-2">
                <button
                  onClick={() => onViewDetails(deck)}
                  className="text-lg font-semibold text-gray-900 hover:text-indigo-600 cursor-pointer transition-colors"
                >
                  {deck.name}
                </button>
                {getVisibilityBadge()}
                {deck.stats.pending_words > 0 && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-orange-100 text-orange-800">
                    {deck.stats.pending_words}개 미완성
                  </span>
                )}
              </div>

              {deck.description && (
                <p className="text-sm text-gray-600 mb-3 line-clamp-2">
                  {deck.description}
                </p>
              )}

              {/* Statistics Grid */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="flex items-center space-x-2">
                  <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z" />
                  </svg>
                  <div className="text-sm">
                    <span className="font-medium text-gray-900">{deck.stats.word_count}</span>
                    <span className="text-gray-500 ml-1">단어</span>
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <div className="text-sm">
                    <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${getStatusColor(deck.stats.completion_rate)}`}>
                      {deck.stats.completion_rate}%
                    </span>
                    <span className="text-gray-500 ml-1">완료</span>
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                  </svg>
                  <div className="text-sm">
                    <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${getFamiliarityColor(deck.stats.average_familiarity)}`}>
                      {deck.stats.average_familiarity.toFixed(1)}
                    </span>
                    <span className="text-gray-500 ml-1">숙련도</span>
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <div className="text-sm">
                    <span className="text-gray-900">{formatDaysAgo(deck.stats.last_studied)}</span>
                  </div>
                </div>
              </div>

              {/* Meta Info */}
              <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-100">
                <div className="text-xs text-gray-500 space-x-4">
                  <span>생성: {formatDate(deck.created_at)}</span>
                  {deck.user && (
                    <>
                      <span>•</span>
                      <span>작성자: {deck.user.username}</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center space-x-2 ml-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onViewDetails(deck)}
            >
              보기
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onEdit(deck)}
            >
              편집
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onClone(deck)}
            >
              복제
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => onDelete(deck.id)}
            >
              삭제
            </Button>
          </div>
        </div>
      </div>
    </li>
  )
}

export default DeckListItem