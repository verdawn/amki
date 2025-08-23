import React, { useEffect, useState } from 'react'
import { Button } from '../ui'
import type { DeckWithStats } from '../../types'

interface DeckDetailModalProps {
  deck: DeckWithStats
  isOpen: boolean
  onClose: () => void
  onEdit: (deck: DeckWithStats) => void
}

const DeckDetailModal: React.FC<DeckDetailModalProps> = ({
  deck,
  isOpen,
  onClose,
  onEdit,
}) => {
  const [deckDetails, setDeckDetails] = useState<DeckWithStats | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (isOpen && deck) {
      loadDeckDetails()
    }
  }, [isOpen, deck])

  const loadDeckDetails = async () => {
    setLoading(true)
    try {
      // Use existing deck data - real stats are now provided by the API
      const enhancedDeck: DeckWithStats = {
        ...deck,
        stats: {
          ...deck.stats,
          // Calculate additional stats from existing data
          weekly_progress: Math.min(deck.stats.studied_words || 0, 50),
          monthly_progress: deck.stats.studied_words || 0,
          difficulty_distribution: {
            // Estimate distribution based on average familiarity
            easy: Math.floor((deck.stats.average_familiarity || 0) > 3 ? (deck.stats.word_count || 0) * 0.3 : (deck.stats.word_count || 0) * 0.1),
            medium: Math.floor((deck.stats.word_count || 0) * 0.5),
            hard: Math.floor((deck.stats.average_familiarity || 0) < 2 ? (deck.stats.word_count || 0) * 0.4 : (deck.stats.word_count || 0) * 0.2),
          },
        }
      }
      setDeckDetails(enhancedDeck)
    } catch (error) {
      console.error('Failed to load deck details:', error)
    } finally {
      setLoading(false)
    }
  }

  const formatDate = (dateString: string | undefined) => {
    if (!dateString) return '정보 없음'
    return new Date(dateString).toLocaleDateString('ko-KR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const formatDaysAgo = (dateString: string | undefined) => {
    if (!dateString) return ''
    const days = Math.floor((Date.now() - new Date(dateString).getTime()) / (1000 * 60 * 60 * 24))
    if (days === 0) return '오늘'
    if (days === 1) return '어제'
    return `${days}일 전`
  }

  const getCompletionColor = (rate: number) => {
    if (rate >= 80) return 'text-green-600 bg-green-100'
    if (rate >= 60) return 'text-blue-600 bg-blue-100'
    if (rate >= 40) return 'text-yellow-600 bg-yellow-100'
    return 'text-red-600 bg-red-100'
  }

  const getFamiliarityColor = (familiarity: number) => {
    if (familiarity >= 4) return 'text-emerald-600 bg-emerald-100'
    if (familiarity >= 3) return 'text-green-600 bg-green-100'
    if (familiarity >= 2) return 'text-yellow-600 bg-yellow-100'
    return 'text-red-600 bg-red-100'
  }

  const getFamiliarityLabel = (familiarity: number) => {
    if (familiarity >= 4) return '마스터'
    if (familiarity >= 3) return '숙련'
    if (familiarity >= 2) return '보통'
    return '초급'
  }

  if (!isOpen) return null

  const currentDeck = deckDetails || deck

  return (
    <div className="fixed inset-0 bg-black bg-opacity-25 overflow-y-auto h-full w-full z-50">
      <div className="relative top-20 mx-auto p-5 border w-11/12 max-w-4xl shadow-lg rounded-lg bg-white">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900">
            덱 상세 정보
          </h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="mt-6 space-y-6">
          {/* Deck Basic Info */}
          <div className="bg-gray-50 p-6 rounded-lg">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center space-x-3 mb-3">
                  <h4 className="text-2xl font-bold text-gray-900">{currentDeck.name}</h4>
                  <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${
                    currentDeck.is_public 
                      ? 'bg-blue-100 text-blue-800' 
                      : 'bg-gray-100 text-gray-800'
                  }`}>
                    <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" 
                        d={currentDeck.is_public 
                          ? "M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                          : "M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                        } 
                      />
                    </svg>
                    {currentDeck.is_public ? '공개' : '비공개'}
                  </span>
                  {currentDeck.stats.pending_words > 0 && (
                    <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-orange-100 text-orange-800">
                      {currentDeck.stats.pending_words}개 미완성
                    </span>
                  )}
                </div>
                
                {currentDeck.description && (
                  <p className="text-gray-700 mb-4">{currentDeck.description}</p>
                )}
                
                <div className="flex items-center space-x-6 text-sm text-gray-500">
                  <span>생성: {formatDate(currentDeck.created_at)}</span>
                  {currentDeck.user && (
                    <>
                      <span>•</span>
                      <span>작성자: {currentDeck.user.username}</span>
                    </>
                  )}
                  {currentDeck.stats.last_studied && (
                    <>
                      <span>•</span>
                      <span>마지막 학습: {formatDaysAgo(currentDeck.stats.last_studied)}</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Deck Statistics */}
          {loading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600 mx-auto"></div>
              <p className="mt-2 text-gray-500">상세 통계를 불러오는 중...</p>
            </div>
          ) : (
            <>
              {/* Overview Stats Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-blue-50 p-6 rounded-lg text-center">
                  <div className="text-3xl font-bold text-blue-600">
                    {currentDeck.stats.word_count}
                  </div>
                  <div className="text-sm text-blue-800 mt-1">총 단어</div>
                </div>
                
                <div className="bg-green-50 p-6 rounded-lg text-center">
                  <div className="text-3xl font-bold text-green-600">
                    {currentDeck.stats.studied_words}
                  </div>
                  <div className="text-sm text-green-800 mt-1">학습된 단어</div>
                </div>
                
                <div className="bg-purple-50 p-6 rounded-lg text-center">
                  <div className={`text-3xl font-bold ${getCompletionColor(currentDeck.stats.completion_rate).split(' ')[0]}`}>
                    {currentDeck.stats.completion_rate}%
                  </div>
                  <div className="text-sm text-purple-800 mt-1">완료율</div>
                </div>
                
                <div className="bg-yellow-50 p-6 rounded-lg text-center">
                  <div className={`text-3xl font-bold ${getFamiliarityColor(currentDeck.stats.average_familiarity).split(' ')[0]}`}>
                    {currentDeck.stats.average_familiarity.toFixed(1)}
                  </div>
                  <div className="text-sm text-yellow-800 mt-1">평균 숙련도</div>
                </div>
              </div>

              {/* Detailed Progress */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Progress Details */}
                <div className="bg-white border border-gray-200 rounded-lg p-6">
                  <h5 className="font-medium text-gray-900 mb-4">학습 진행 상세</h5>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600">전체 진행률</span>
                      <div className="flex items-center space-x-3">
                        <div className="w-32 bg-gray-200 rounded-full h-2">
                          <div 
                            className="bg-indigo-600 h-2 rounded-full transition-all duration-300" 
                            style={{ width: `${currentDeck.stats.completion_rate}%` }}
                          ></div>
                        </div>
                        <span className="text-sm font-medium text-gray-900">
                          {currentDeck.stats.completion_rate}%
                        </span>
                      </div>
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600">숙련도 수준</span>
                      <div className="flex items-center space-x-2">
                        <span 
                          className={`px-3 py-1 rounded-full text-xs font-medium ${getFamiliarityColor(currentDeck.stats.average_familiarity)}`}
                        >
                          {getFamiliarityLabel(currentDeck.stats.average_familiarity)}
                        </span>
                        <span className="text-sm font-medium text-gray-900">
                          {currentDeck.stats.average_familiarity.toFixed(1)}/5.0
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600">남은 학습량</span>
                      <span className="text-sm font-medium text-gray-900">
                        {currentDeck.stats.word_count - currentDeck.stats.studied_words}개 단어
                      </span>
                    </div>

                    {currentDeck.stats.pending_words > 0 && (
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-600">미완성 정의</span>
                        <span className="text-sm font-medium text-orange-600">
                          {currentDeck.stats.pending_words}개
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Word Status Distribution */}
                <div className="bg-white border border-gray-200 rounded-lg p-6">
                  <h5 className="font-medium text-gray-900 mb-4">단어 상태 분포</h5>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                        <span className="text-sm text-gray-600">완료된 단어</span>
                      </div>
                      <span className="text-sm font-medium text-gray-900">
                        {currentDeck.stats.studied_words}개
                      </span>
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
                        <span className="text-sm text-gray-600">진행 중</span>
                      </div>
                      <span className="text-sm font-medium text-gray-900">
                        {Math.floor((currentDeck.stats.word_count - currentDeck.stats.studied_words) / 2)}개
                      </span>
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <div className="w-3 h-3 bg-gray-400 rounded-full"></div>
                        <span className="text-sm text-gray-600">미시작</span>
                      </div>
                      <span className="text-sm font-medium text-gray-900">
                        {currentDeck.stats.word_count - currentDeck.stats.studied_words - Math.floor((currentDeck.stats.word_count - currentDeck.stats.studied_words) / 2)}개
                      </span>
                    </div>
                    
                    {currentDeck.stats.pending_words > 0 && (
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <div className="w-3 h-3 bg-orange-500 rounded-full"></div>
                          <span className="text-sm text-gray-600">정의 미완성</span>
                        </div>
                        <span className="text-sm font-medium text-gray-900">
                          {currentDeck.stats.pending_words}개
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="mt-8 flex justify-end space-x-3 pt-6 border-t border-gray-200">
          <Button variant="ghost" onClick={onClose}>
            닫기
          </Button>
          <Button variant="primary" onClick={() => onEdit(currentDeck)}>
            덱 수정
          </Button>
        </div>
      </div>
    </div>
  )
}

export default DeckDetailModal