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
      const response = await fetch('http://192.168.0.202:8081/api/stats/dashboard', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      if (response.ok) {
        const data = await response.json()
        setStats(data)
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
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto mb-4"></div>
          <p className="text-gray-600">학습 데이터를 불러오는 중...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50">
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-full mb-4">
            <span className="text-3xl text-white font-bold">A</span>
          </div>
          <h1 className="text-4xl font-bold text-gray-900 mb-2">
            {timeOfDay}, {user.username}님! 👋
          </h1>
          <p className="text-xl text-gray-600 mb-4">
            {getMotivationalMessage()}
          </p>
        </div>

        {/* Stats Grid */}
        {stats && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
            {/* Today's Progress */}
            <div className="bg-white rounded-xl shadow-lg p-6 border border-gray-100 hover:shadow-xl transition-shadow">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                    <span className="text-2xl">📚</span>
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900">오늘의 학습</h3>
                    <p className="text-sm text-gray-500">Today's Progress</p>
                  </div>
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-gray-600">학습한 단어</span>
                  <span className="text-2xl font-bold text-green-600">{stats.studiedToday}</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div 
                    className="bg-green-500 h-2 rounded-full transition-all duration-500"
                    style={{ width: `${Math.min((stats.studiedToday / 20) * 100, 100)}%` }}
                  ></div>
                </div>
                <p className="text-xs text-gray-500">목표: 20개 단어</p>
              </div>
            </div>

            {/* Learning Streak */}
            <div className="bg-white rounded-xl shadow-lg p-6 border border-gray-100 hover:shadow-xl transition-shadow">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center">
                    <span className="text-2xl">{getStreakEmoji(stats.currentStreak)}</span>
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900">연속 학습</h3>
                    <p className="text-sm text-gray-500">Learning Streak</p>
                  </div>
                </div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-orange-600 mb-1">
                  {stats.currentStreak}
                </div>
                <p className="text-gray-600">일 연속</p>
                <p className="text-xs text-gray-500 mt-2">
                  {stats.currentStreak >= 7 ? '훌륭해요! 🎉' : '조금만 더 화이팅!'}
                </p>
              </div>
            </div>

            {/* Total Progress */}
            <div className="bg-white rounded-xl shadow-lg p-6 border border-gray-100 hover:shadow-xl transition-shadow">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                    <span className="text-2xl">🎯</span>
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900">전체 진행률</h3>
                    <p className="text-sm text-gray-500">Overall Progress</p>
                  </div>
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-gray-600">학습한 단어</span>
                  <span className="text-xl font-bold text-blue-600">{stats.totalWords}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-600">정확도</span>
                  <span className="text-xl font-bold text-blue-600">{stats.accuracy}%</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Quick Actions */}
        <div className="bg-white rounded-xl shadow-lg p-6 mb-8 border border-gray-100">
          <h2 className="text-2xl font-bold text-gray-900 mb-6 text-center">
            오늘 무엇을 하시겠어요?
          </h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Study Now */}
            <button
              onClick={onContinue}
              className="group bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-xl p-6 hover:from-indigo-600 hover:to-purple-700 transition-all duration-200 transform hover:scale-105"
            >
              <div className="text-center">
                <div className="text-3xl mb-3">🚀</div>
                <h3 className="font-semibold mb-2">학습 시작</h3>
                <p className="text-sm opacity-90">
                  {stats?.nextReviewCount || 0}개 단어 대기 중
                </p>
              </div>
            </button>

            {/* Review Mode */}
            <button
              onClick={onContinue}
              className="group bg-white border-2 border-green-200 text-green-700 rounded-xl p-6 hover:bg-green-50 hover:border-green-300 transition-all duration-200 transform hover:scale-105"
            >
              <div className="text-center">
                <div className="text-3xl mb-3">🔄</div>
                <h3 className="font-semibold mb-2">복습 모드</h3>
                <p className="text-sm opacity-70">틀린 문제 다시 풀기</p>
              </div>
            </button>

            {/* Word Manager */}
            <button
              onClick={onContinue}
              className="group bg-white border-2 border-blue-200 text-blue-700 rounded-xl p-6 hover:bg-blue-50 hover:border-blue-300 transition-all duration-200 transform hover:scale-105"
            >
              <div className="text-center">
                <div className="text-3xl mb-3">📝</div>
                <h3 className="font-semibold mb-2">단어 관리</h3>
                <p className="text-sm opacity-70">나만의 단어장 만들기</p>
              </div>
            </button>

            {/* Statistics */}
            <button
              onClick={onContinue}
              className="group bg-white border-2 border-purple-200 text-purple-700 rounded-xl p-6 hover:bg-purple-50 hover:border-purple-300 transition-all duration-200 transform hover:scale-105"
            >
              <div className="text-center">
                <div className="text-3xl mb-3">📊</div>
                <h3 className="font-semibold mb-2">학습 통계</h3>
                <p className="text-sm opacity-70">내 학습 기록 보기</p>
              </div>
            </button>
          </div>
        </div>

        {/* Learning Tips */}
        <div className="bg-gradient-to-r from-yellow-50 to-orange-50 rounded-xl p-6 border border-yellow-200">
          <div className="flex items-start space-x-4">
            <div className="w-12 h-12 bg-yellow-100 rounded-lg flex items-center justify-center flex-shrink-0">
              <span className="text-2xl">💡</span>
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 mb-2">오늘의 학습 팁</h3>
              <p className="text-gray-700 mb-3">
                <strong>간격 반복 학습법</strong>을 활용해보세요! 
                AMKI는 당신의 기억 곡선에 맞춰 최적의 복습 시점을 알려드립니다.
              </p>
              <div className="flex flex-wrap gap-2">
                <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                  🎯 집중 학습
                </span>
                <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                  🔄 꾸준한 복습
                </span>
                <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                  📈 점진적 발전
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Continue Button */}
        <div className="text-center mt-8">
          <button
            onClick={onContinue}
            className="inline-flex items-center px-8 py-4 bg-gradient-to-r from-indigo-500 to-purple-600 text-white font-semibold rounded-xl shadow-lg hover:from-indigo-600 hover:to-purple-700 transform hover:scale-105 transition-all duration-200"
          >
            <span className="mr-2">🏃‍♂️</span>
            학습 계속하기
            <svg className="ml-2 w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 7l5 5m0 0l-5 5m5-5H6" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  )
}

export default WelcomePage