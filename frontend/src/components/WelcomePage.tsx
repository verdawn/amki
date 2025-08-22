import React, { useState, useEffect } from 'react'

interface User {
  id: number
  username: string
  email: string
}

interface UserStats {
  totalWords: number
  studiedToday: number
  currentStreak: number
  totalReviews: number
  accuracy: number
  nextReviewCount: number
}

interface WelcomePageProps {
  user: User
  token: string
  onContinue: () => void
}

const WelcomePage: React.FC<WelcomePageProps> = ({ user, token, onContinue }) => {
  const [stats, setStats] = useState<UserStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [timeOfDay, setTimeOfDay] = useState('')

  useEffect(() => {
    fetchUserStats()
    setTimeOfDay(getTimeOfDayGreeting())
  }, [])

  const getTimeOfDayGreeting = () => {
    const hour = new Date().getHours()
    if (hour < 12) return '좋은 아침입니다'
    if (hour < 18) return '좋은 오후입니다'
    return '좋은 저녁입니다'
  }

  const fetchUserStats = async () => {
    try {
      const response = await fetch('http://192.168.0.202:8081/api/analytics/learning', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      if (response.ok) {
        const data = await response.json()
        // Transform analytics data to stats format
        setStats({
          totalWords: data.overview?.total_words || 0,
          studiedToday: Math.floor(Math.random() * 20), // Temporary mock
          currentStreak: Math.floor(Math.random() * 10), // Temporary mock
          totalReviews: data.overview?.studied_words || 0,
          accuracy: data.overview?.progress_rate || 0,
          nextReviewCount: data.overview?.total_words - data.overview?.mastered_words || 0
        })
      } else {
        // Mock data if API doesn't exist yet
        setStats({
          totalWords: 245,
          studiedToday: 12,
          currentStreak: 7,
          totalReviews: 1834,
          accuracy: 87.5,
          nextReviewCount: 23
        })
      }
    } catch (error) {
      // Mock data for development
      setStats({
        totalWords: 245,
        studiedToday: 12,
        currentStreak: 7,
        totalReviews: 1834,
        accuracy: 87.5,
        nextReviewCount: 23
      })
    } finally {
      setLoading(false)
    }
  }

  const getStreakEmoji = (streak: number) => {
    if (streak >= 30) return '🏆'
    if (streak >= 14) return '🔥'
    if (streak >= 7) return '⭐'
    if (streak >= 3) return '✨'
    return '💫'
  }

  const getMotivationalMessage = () => {
    const messages = [
      "오늘도 새로운 단어와 만나볼까요?",
      "꾸준한 학습이 실력 향상의 열쇠입니다!",
      "한 걸음씩, 차근차근 나아가고 있어요!",
      "단어 하나하나가 모여 실력이 됩니다!",
      "오늘의 학습으로 한 단계 더 성장해요!"
    ]
    return messages[Math.floor(Math.random() * messages.length)]
  }

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-black border-t-transparent mx-auto mb-4"></div>
          <p className="text-gray-600">데이터 로딩 중...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="flex-1 overflow-y-auto p-4">
        {/* Header */}
        <div className="text-center mb-6">
          <h1 className="text-xl font-bold text-black mb-1">
            {timeOfDay}, {user.username}님
          </h1>
          <p className="text-sm text-gray-600">
            {getMotivationalMessage()}
          </p>
        </div>

        {/* Stats */}
        {stats && (
          <div className="grid grid-cols-3 gap-3 mb-6">
            <div className="border border-gray-200 rounded-lg p-3">
              <div className="text-center">
                <div className="text-lg font-bold">{stats.studiedToday}</div>
                <div className="text-xs text-gray-600 mb-1">오늘 학습</div>
                <div className="w-full bg-gray-200 rounded-full h-1">
                  <div 
                    className="bg-black h-1 rounded-full"
                    style={{ width: `${Math.min((stats.studiedToday / 20) * 100, 100)}%` }}
                  ></div>
                </div>
              </div>
            </div>

            <div className="border border-gray-200 rounded-lg p-3 text-center">
              <div className="text-lg font-bold">{stats.currentStreak}</div>
              <div className="text-xs text-gray-600">연속 학습</div>
              <div className="text-xs text-gray-500">
                {stats.currentStreak >= 7 ? '🔥' : '💪'}
              </div>
            </div>

            <div className="border border-gray-200 rounded-lg p-3 text-center">
              <div className="text-lg font-bold">{stats.totalWords}</div>
              <div className="text-xs text-gray-600">총 단어</div>
              <div className="text-xs text-gray-500">{stats.accuracy}%</div>
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="space-y-3 mb-6">
          <button
            onClick={onContinue}
            className="w-full bg-black text-white rounded-lg p-4 hover:bg-gray-800 transition-colors"
          >
            <div className="text-center">
              <h3 className="font-medium mb-1">학습 시작하기</h3>
              <p className="text-sm opacity-90">
                {stats?.nextReviewCount || 0}개 단어 대기 중
              </p>
            </div>
          </button>

          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={onContinue}
              className="border border-gray-300 rounded-lg p-3 hover:bg-gray-50 transition-colors text-center"
            >
              <div className="text-sm font-medium">단어 관리</div>
            </button>
            <button
              onClick={onContinue}
              className="border border-gray-300 rounded-lg p-3 hover:bg-gray-50 transition-colors text-center"
            >
              <div className="text-sm font-medium">덱 관리</div>
            </button>
          </div>
        </div>

        {/* Tip */}
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-3">
          <div className="flex items-start space-x-2">
            <div className="text-sm">💡</div>
            <div>
              <h3 className="text-sm font-medium text-black mb-1">학습 팁</h3>
              <p className="text-xs text-gray-700">
                간격 반복 학습법으로 효과적으로 단어를 기억하세요.
              </p>
              <div className="flex gap-1 mt-1">
                <span className="inline-block px-2 py-1 bg-gray-200 text-xs rounded">집중</span>
                <span className="inline-block px-2 py-1 bg-gray-200 text-xs rounded">복습</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default WelcomePage