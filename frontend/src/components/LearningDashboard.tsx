import { useState, useEffect } from 'react'
import { EnhancedWordAPI } from '../services/enhanced-word-api'
import { WordHelpers } from '../utils/word-helpers'
import type { LearningAnalytics } from '../types/enhanced-word'
import EnhancedStudyAPI from '../services/enhanced-study-api'
import type { StudyStatistics } from '../services/enhanced-study-api'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
} from 'chart.js'
import { Line, Bar, Doughnut } from 'react-chartjs-2'

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement
)

interface LearningDashboardProps {
  token: string
}

interface ProgressData {
  labels: string[]
  datasets: {
    label: string
    data: number[]
    borderColor: string
    backgroundColor: string
    tension: number
  }[]
}

interface WeeklyProgress {
  date: string
  studied: number
  correct: number
  accuracy: number
}

const LearningDashboard: React.FC<LearningDashboardProps> = ({ token }) => {
  const [analytics, setAnalytics] = useState<LearningAnalytics | null>(null)
  const [studyStats, setStudyStats] = useState<StudyStatistics | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [weeklyProgress, setWeeklyProgress] = useState<WeeklyProgress[]>([])
  const [api] = useState(() => new EnhancedStudyAPI(token))

  useEffect(() => {
    fetchAnalytics()
  }, [])

  const fetchAnalytics = async () => {
    try {
      setLoading(true)
      const [analyticsData, statsData] = await Promise.all([
        EnhancedWordAPI.getLearningAnalytics(),
        api.getStatistics().catch(() => null) // Enhanced Study API may not have data yet
      ])
      
      setAnalytics(analyticsData)
      if (statsData) {
        setStudyStats(statsData)
      }
      
      // Generate mock weekly progress data (in real app, this would come from API)
      generateWeeklyProgressData()
    } catch (error) {
      setError('분석 데이터를 가져올 수 없습니다.')
      console.error('Failed to fetch analytics:', error)
    } finally {
      setLoading(false)
    }
  }

  const generateWeeklyProgressData = () => {
    // No real weekly progress data available - set empty array
    // In real app, this would come from actual study session data
    const weeks: WeeklyProgress[] = []
    setWeeklyProgress(weeks)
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
      <div className="flex-1 overflow-y-auto p-4">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-lg font-semibold text-black">학습 분석 대시보드</h1>
          <button
            onClick={fetchAnalytics}
            className="text-sm text-gray-600 hover:text-black px-3 py-1 border border-gray-300 rounded hover:bg-gray-50"
          >
            새로고침
          </button>
        </div>
        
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

        {/* Enhanced Study Statistics */}
        {studyStats && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            {/* Study Algorithm Info */}
            <div className="bg-white p-4 rounded-lg border border-gray-200">
              <h3 className="text-sm font-medium text-black mb-4">스터디 알고리즘 현황</h3>
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">알고리즘</span>
                  <span className="text-sm font-medium text-black">
                    {studyStats.algorithm_name} v{studyStats.algorithm_version}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">복습 대기</span>
                  <span className="text-sm font-medium text-orange-600">{studyStats.due_count}개</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">평균 간격</span>
                  <span className="text-sm font-medium text-blue-600">{studyStats.average_interval}일</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">학습 효율성</span>
                  <span className="text-sm font-medium text-green-600">{Math.round(studyStats.study_efficiency * 100)}%</span>
                </div>
              </div>
            </div>

            {/* Mastery Distribution Chart */}
            <div className="bg-white p-4 rounded-lg border border-gray-200">
              <h3 className="text-sm font-medium text-black mb-4">마스터리 레벨 분포</h3>
              <div className="h-48">
                <Doughnut
                  data={{
                    labels: ['초급', '중급', '고급'],
                    datasets: [{
                      data: [
                        studyStats.mastery_distribution.beginner,
                        studyStats.mastery_distribution.intermediate,
                        studyStats.mastery_distribution.advanced
                      ],
                      backgroundColor: [
                        '#ef4444', // red-500
                        '#f59e0b', // amber-500
                        '#22c55e', // green-500
                      ],
                      borderWidth: 2,
                      borderColor: '#ffffff'
                    }]
                  }}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                      legend: {
                        position: 'bottom' as const,
                      }
                    }
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Weekly Progress Chart */}
        <div className="bg-white p-4 rounded-lg border border-gray-200 mb-6">
          <h3 className="text-sm font-medium text-black mb-4">주간 학습 진도</h3>
          {weeklyProgress.length > 0 ? (
            <div className="h-64">
              <Line
                data={{
                  labels: weeklyProgress.map(w => w.date),
                  datasets: [
                    {
                      label: '학습한 단어 수',
                      data: weeklyProgress.map(w => w.studied),
                      borderColor: '#3b82f6',
                      backgroundColor: 'rgba(59, 130, 246, 0.1)',
                      tension: 0.4,
                    },
                    {
                      label: '정답 단어 수',
                      data: weeklyProgress.map(w => w.correct),
                      borderColor: '#22c55e',
                      backgroundColor: 'rgba(34, 197, 94, 0.1)',
                      tension: 0.4,
                    }
                  ]
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: {
                    legend: {
                      position: 'top' as const,
                    },
                  },
                  scales: {
                    y: {
                      beginAtZero: true
                    }
                  }
                }}
              />
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center">
              <div className="text-center">
                <div className="text-4xl mb-2">📈</div>
                <div className="text-gray-500">주간 학습 데이터가 없습니다</div>
                <div className="text-sm text-gray-400 mt-1">
                  학습을 시작하면 주간 진도를 확인할 수 있습니다
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Category Performance Chart */}
        <div className="bg-white p-4 rounded-lg border border-gray-200 mb-6">
          <h3 className="text-sm font-medium text-black mb-4">카테고리별 성과 분석</h3>
          {analytics.category_stats.length > 0 ? (
            <div className="h-64">
              <Bar
                data={{
                  labels: analytics.category_stats.map(stat => 
                    WordHelpers.formatCategoryLabel(stat.category)
                  ),
                  datasets: [
                    {
                      label: '단어 수',
                      data: analytics.category_stats.map(stat => stat.word_count),
                      backgroundColor: 'rgba(59, 130, 246, 0.8)',
                      borderColor: '#3b82f6',
                      borderWidth: 1,
                      yAxisID: 'y',
                    },
                    {
                      label: '평균 숙련도 (%)',
                      data: analytics.category_stats.map(stat => Math.round(stat.avg_mastery || 0)),
                      backgroundColor: 'rgba(34, 197, 94, 0.8)',
                      borderColor: '#22c55e',
                      borderWidth: 1,
                      yAxisID: 'y1',
                    }
                  ]
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  interaction: {
                    mode: 'index' as const,
                    intersect: false,
                  },
                  scales: {
                    y: {
                      type: 'linear' as const,
                      display: true,
                      position: 'left' as const,
                      title: {
                        display: true,
                        text: '단어 수'
                      }
                    },
                    y1: {
                      type: 'linear' as const,
                      display: true,
                      position: 'right' as const,
                      title: {
                        display: true,
                        text: '평균 숙련도 (%)'
                      },
                      grid: {
                        drawOnChartArea: false,
                      },
                      max: 100
                    },
                  },
                }}
              />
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
                    <div className="flex items-center space-x-1">
                      {Array.from({ length: 5 }, (_, i) => (
                        <div
                          key={i}
                          className={`w-2 h-2 rounded-full ${
                            i < Math.floor((progress.mastery_score || 0) / 20) 
                              ? 'bg-green-500' 
                              : 'bg-gray-200'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className={`text-sm font-medium ${
                      (progress.mastery_score || 0) >= 80 ? 'text-green-600' :
                      (progress.mastery_score || 0) >= 60 ? 'text-yellow-600' :
                      'text-red-600'
                    }`}>
                      {Math.round(progress.mastery_score || 0)}%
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

        {/* Performance Insights */}
        {studyStats && (
          <div className="bg-white p-4 rounded-lg border border-gray-200 mb-6">
            <h3 className="text-sm font-medium text-black mb-4">성과 인사이트 & 개선 제안</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Strengths */}
              <div className="space-y-3">
                <h4 className="text-sm font-medium text-green-600">강점 📈</h4>
                <div className="space-y-2">
                  {studyStats.retention_rate > 70 && (
                    <div className="flex items-center space-x-2 text-sm text-gray-700">
                      <span className="text-green-500">✓</span>
                      <span>높은 기억 유지율 ({Math.round(studyStats.retention_rate)}%)</span>
                    </div>
                  )}
                  {studyStats.study_efficiency > 0.7 && (
                    <div className="flex items-center space-x-2 text-sm text-gray-700">
                      <span className="text-green-500">✓</span>
                      <span>효율적인 학습 패턴</span>
                    </div>
                  )}
                  {studyStats.mastery_distribution.advanced > studyStats.mastery_distribution.beginner && (
                    <div className="flex items-center space-x-2 text-sm text-gray-700">
                      <span className="text-green-500">✓</span>
                      <span>고급 레벨 단어 비중이 높음</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Improvement Areas */}
              <div className="space-y-3">
                <h4 className="text-sm font-medium text-orange-600">개선 영역 🎯</h4>
                <div className="space-y-2">
                  {studyStats.due_count > 20 && (
                    <div className="flex items-center space-x-2 text-sm text-gray-700">
                      <span className="text-orange-500">!</span>
                      <span>복습 대기 단어가 많음 ({studyStats.due_count}개)</span>
                    </div>
                  )}
                  {studyStats.retention_rate < 60 && (
                    <div className="flex items-center space-x-2 text-sm text-gray-700">
                      <span className="text-orange-500">!</span>
                      <span>기억 유지율 향상 필요</span>
                    </div>
                  )}
                  {studyStats.average_interval < 3 && (
                    <div className="flex items-center space-x-2 text-sm text-gray-700">
                      <span className="text-orange-500">!</span>
                      <span>복습 간격을 늘려보세요</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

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
              {studyStats ? studyStats.due_count : analytics.category_stats.length}
            </div>
            <div className="text-xs text-gray-600">{studyStats ? '복습 대기' : '학습 카테고리'}</div>
          </div>
          <div className="bg-white p-3 rounded-lg border border-gray-200 text-center">
            <div className="text-lg font-bold text-purple-600">
              {studyStats ? `${Math.round(studyStats.retention_rate)}%` : analytics.recent_progress.length}
            </div>
            <div className="text-xs text-gray-600">{studyStats ? '기억 유지율' : '최근 활동'}</div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default LearningDashboard