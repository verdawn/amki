import { useState, useEffect } from 'react'
import { EnhancedWordAPI } from '../services/enhanced-word-api'
import { WordHelpers } from '../utils/word-helpers'
import type { LearningAnalytics } from '../types/enhanced-word'

interface LearningDashboardProps {
  token: string
}

const LearningDashboard: React.FC<LearningDashboardProps> = ({ token }) => {
  const [analytics, setAnalytics] = useState<LearningAnalytics | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    fetchAnalytics()
  }, [])

  const fetchAnalytics = async () => {
    try {
      setLoading(true)
      const data = await EnhancedWordAPI.getLearningAnalytics()
      setAnalytics(data)
    } catch (error) {
      setError('분석 데이터를 가져올 수 없습니다.')
      console.error('Failed to fetch analytics:', error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-gray-500">학습 분석 데이터를 불러오는 중...</div>
      </div>
    )
  }

  if (error || !analytics) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <div className="text-red-500 mb-2">{error || '데이터를 불러올 수 없습니다'}</div>
          <button
            onClick={fetchAnalytics}
            className="px-4 py-2 bg-black text-white rounded text-sm hover:bg-gray-800"
          >
            다시 시도
          </button>
        </div>
      </div>
    )
  }

  const progressPercentage = Math.round(analytics.overview.progress_rate)

  return (
    <div className="h-full flex flex-col overflow-hidden bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 p-4 flex-shrink-0">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-semibold text-black">학습 분석 대시보드</h1>
          <button
            onClick={fetchAnalytics}
            className="text-sm text-gray-600 hover:text-black px-3 py-1 border border-gray-300 rounded hover:bg-gray-50"
          >
            새로고침
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {/* Overview Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white p-4 rounded-lg border border-gray-200">
            <div className="text-2xl font-bold text-black">{analytics.overview.total_words}</div>
            <div className="text-sm text-gray-600">전체 단어</div>
          </div>
          <div className="bg-white p-4 rounded-lg border border-gray-200">
            <div className="text-2xl font-bold text-blue-600">{analytics.overview.studied_words}</div>
            <div className="text-sm text-gray-600">학습한 단어</div>
          </div>
          <div className="bg-white p-4 rounded-lg border border-gray-200">
            <div className="text-2xl font-bold text-green-600">{analytics.overview.mastered_words}</div>
            <div className="text-sm text-gray-600">완전히 습득한 단어</div>
          </div>
          <div className="bg-white p-4 rounded-lg border border-gray-200">
            <div className="text-2xl font-bold text-orange-600">{progressPercentage}%</div>
            <div className="text-sm text-gray-600">전체 진도율</div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="bg-white p-4 rounded-lg border border-gray-200 mb-6">
          <h3 className="text-sm font-medium text-black mb-3">학습 진도</h3>
          <div className="w-full bg-gray-200 rounded-full h-3">
            <div
              className="bg-gradient-to-r from-blue-500 to-green-500 h-3 rounded-full transition-all duration-300"
              style={{ width: `${Math.min(progressPercentage, 100)}%` }}
            ></div>
          </div>
          <div className="mt-2 text-xs text-gray-600">
            {analytics.overview.studied_words}/{analytics.overview.total_words} 단어 학습 완료
          </div>
        </div>

        {/* Category Breakdown */}
        <div className="bg-white p-4 rounded-lg border border-gray-200 mb-6">
          <h3 className="text-sm font-medium text-black mb-4">카테고리별 학습 현황</h3>
          {analytics.category_stats.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {analytics.category_stats.map((stat, index) => (
                <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded border">
                  <div className="flex items-center space-x-2">
                    <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
                    <span className="text-sm text-gray-700">
                      {WordHelpers.formatCategoryLabel(stat.category)}
                    </span>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-medium text-black">{stat.word_count}개</div>
                    <div className="text-xs text-gray-500">
                      평균 숙련도: {Math.round(stat.avg_mastery || 0)}%
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center text-gray-500 text-sm py-4">
              아직 카테고리별 데이터가 없습니다
            </div>
          )}
        </div>

        {/* Recent Progress */}
        <div className="bg-white p-4 rounded-lg border border-gray-200 mt-6">
          <h3 className="text-sm font-medium text-black mb-4">최근 학습한 단어</h3>
          {analytics.recent_progress.length > 0 ? (
            <div className="space-y-2">
              {analytics.recent_progress.slice(0, 10).map((progress, index) => (
                <div key={index} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-b-0">
                  <div className="flex items-center space-x-3">
                    <span className="font-medium text-black">{progress.word}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="text-sm text-gray-600">
                      숙련도: {Math.round(progress.mastery_score || 0)}%
                    </div>
                    <div className="text-xs text-gray-500">
                      {new Date(progress.last_reviewed).toLocaleDateString('ko-KR')}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center text-gray-500 text-sm py-4">
              아직 학습 기록이 없습니다
            </div>
          )}
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
          <div className="bg-white p-3 rounded-lg border border-gray-200 text-center">
            <div className="text-lg font-bold text-green-600">
              {analytics.overview.mastered_words > 0 ? 
                Math.round((analytics.overview.mastered_words / analytics.overview.studied_words) * 100) : 0}%
            </div>
            <div className="text-xs text-gray-600">완전 습득율</div>
          </div>
          <div className="bg-white p-3 rounded-lg border border-gray-200 text-center">
            <div className="text-lg font-bold text-blue-600">
              {analytics.overview.studied_words - analytics.overview.mastered_words}
            </div>
            <div className="text-xs text-gray-600">복습 필요</div>
          </div>
          <div className="bg-white p-3 rounded-lg border border-gray-200 text-center">
            <div className="text-lg font-bold text-orange-600">
              {analytics.category_stats.length}
            </div>
            <div className="text-xs text-gray-600">학습 카테고리</div>
          </div>
          <div className="bg-white p-3 rounded-lg border border-gray-200 text-center">
            <div className="text-lg font-bold text-purple-600">
              {analytics.recent_progress.length}
            </div>
            <div className="text-xs text-gray-600">최근 활동</div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default LearningDashboard