import React, { useEffect, useState } from 'react'
import { Button } from '../ui'
import type { User, UserStats } from '../../types'

interface UserDetailModalProps {
  user: User
  isOpen: boolean
  onClose: () => void
}

const UserDetailModal: React.FC<UserDetailModalProps> = ({
  user,
  isOpen,
  onClose,
}) => {
  const [userStats, setUserStats] = useState<UserStats | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (isOpen && user) {
      loadUserStats()
    }
  }, [isOpen, user])

  const loadUserStats = async () => {
    setLoading(true)
    try {
      // Mock data for now - need to implement backend endpoint
      const mockStats: UserStats = {
        total_words: Math.floor(Math.random() * 500) + 50,
        words_due: Math.floor(Math.random() * 50),
        words_learned: Math.floor(Math.random() * 200) + 20,
        average_maturity: Math.random() * 3 + 1,
        study_streak: Math.floor(Math.random() * 30),
        last_study_date: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000).toISOString(),
      }
      setUserStats(mockStats)
    } catch (error) {
      console.error('Failed to load user stats:', error)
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

  const getMaturityColor = (maturity: number) => {
    if (maturity >= 3) return 'text-green-600 bg-green-100'
    if (maturity >= 2) return 'text-yellow-600 bg-yellow-100'
    return 'text-red-600 bg-red-100'
  }

  const getMaturityLabel = (maturity: number) => {
    if (maturity >= 3) return '숙련'
    if (maturity >= 2) return '보통'
    return '초급'
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-25 overflow-y-auto h-full w-full z-50">
      <div className="relative top-20 mx-auto p-5 border w-11/12 max-w-2xl shadow-lg rounded-lg bg-white">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900">
            사용자 상세 정보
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
          {/* User Basic Info */}
          <div className="bg-gray-50 p-4 rounded-lg">
            <div className="flex items-center space-x-4">
              <div className="h-16 w-16 rounded-full bg-indigo-100 flex items-center justify-center">
                <span className="text-indigo-600 font-bold text-xl">
                  {user.username.charAt(0).toUpperCase()}
                </span>
              </div>
              <div className="flex-1">
                <h4 className="text-xl font-semibold text-gray-900">{user.username}</h4>
                <p className="text-gray-600">{user.email}</p>
                <div className="flex items-center space-x-4 mt-2 text-sm text-gray-500">
                  <span>가입: {formatDate(user.created_at)}</span>
                  {user.last_login && (
                    <>
                      <span>•</span>
                      <span>마지막 로그인: {formatDaysAgo(user.last_login)}</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* User Statistics */}
          {loading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600 mx-auto"></div>
              <p className="mt-2 text-gray-500">통계 정보를 불러오는 중...</p>
            </div>
          ) : userStats ? (
            <>
              {/* Stats Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-blue-50 p-4 rounded-lg text-center">
                  <div className="text-2xl font-bold text-blue-600">
                    {userStats.total_words}
                  </div>
                  <div className="text-sm text-blue-800">총 단어</div>
                </div>
                
                <div className="bg-yellow-50 p-4 rounded-lg text-center">
                  <div className="text-2xl font-bold text-yellow-600">
                    {userStats.words_due}
                  </div>
                  <div className="text-sm text-yellow-800">복습 예정</div>
                </div>
                
                <div className="bg-green-50 p-4 rounded-lg text-center">
                  <div className="text-2xl font-bold text-green-600">
                    {userStats.words_learned}
                  </div>
                  <div className="text-sm text-green-800">학습 완료</div>
                </div>
                
                <div className="bg-purple-50 p-4 rounded-lg text-center">
                  <div className="text-2xl font-bold text-purple-600">
                    {userStats.study_streak}
                  </div>
                  <div className="text-sm text-purple-800">연속 학습</div>
                </div>
              </div>

              {/* Detailed Stats */}
              <div className="bg-white border border-gray-200 rounded-lg p-4">
                <h5 className="font-medium text-gray-900 mb-4">학습 상세</h5>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">평균 숙련도</span>
                    <div className="flex items-center space-x-2">
                      <span 
                        className={`px-2 py-1 rounded-full text-xs font-medium ${getMaturityColor(userStats.average_maturity)}`}
                      >
                        {getMaturityLabel(userStats.average_maturity)}
                      </span>
                      <span className="text-sm font-medium">
                        {userStats.average_maturity.toFixed(1)}
                      </span>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">학습 진행률</span>
                    <div className="flex items-center space-x-2">
                      <div className="w-24 bg-gray-200 rounded-full h-2">
                        <div 
                          className="bg-indigo-600 h-2 rounded-full" 
                          style={{ 
                            width: `${Math.min(100, (userStats.words_learned / userStats.total_words) * 100)}%` 
                          }}
                        ></div>
                      </div>
                      <span className="text-sm font-medium">
                        {Math.round((userStats.words_learned / userStats.total_words) * 100)}%
                      </span>
                    </div>
                  </div>

                  {userStats.last_study_date && (
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600">마지막 학습</span>
                      <span className="text-sm font-medium">
                        {formatDaysAgo(userStats.last_study_date)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="text-center py-8 text-gray-500">
              통계 정보를 불러올 수 없습니다.
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="mt-8 flex justify-end space-x-3 pt-4 border-t border-gray-200">
          <Button variant="ghost" onClick={onClose}>
            닫기
          </Button>
          <Button variant="primary" onClick={() => console.log('Edit user:', user)}>
            사용자 수정
          </Button>
        </div>
      </div>
    </div>
  )
}

export default UserDetailModal