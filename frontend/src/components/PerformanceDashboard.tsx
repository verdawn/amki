import React, { useState, useEffect } from 'react'
import EnhancedStudyAPI from '../services/enhanced-study-api'
import type { StudyStatistics } from '../services/enhanced-study-api'
import { EnhancedWordAPI } from '../services/enhanced-word-api'
import type { LearningAnalytics } from '../types/enhanced-word'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  PointElement,
  LineElement,
} from 'chart.js'
import { Bar, Line } from 'react-chartjs-2'

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
)

interface PerformanceDashboardProps {
  token: string
}

interface PerformanceMetrics {
  totalStudied: number
  accuracy: number
  consistency: number
  improvement: number
  retention: number
  efficiency: number
  streakDays: number
  averageSessionTime: number
}

interface MonthlyProgress {
  month: string
  wordsLearned: number
  accuracy: number
  timeSpent: number
}

const PerformanceDashboard: React.FC<PerformanceDashboardProps> = ({ token }) => {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [studyStats, setStudyStats] = useState<StudyStatistics | null>(null)
  const [analytics, setAnalytics] = useState<LearningAnalytics | null>(null)
  const [metrics, setMetrics] = useState<PerformanceMetrics | null>(null)
  const [monthlyProgress, setMonthlyProgress] = useState<MonthlyProgress[]>([])
  const [api] = useState(() => new EnhancedStudyAPI(token))

  useEffect(() => {
    fetchPerformanceData()
  }, [])

  const fetchPerformanceData = async () => {
    try {
      setLoading(true)
      const [statsData, analyticsData] = await Promise.all([
        api.getStatistics(),
        EnhancedWordAPI.getLearningAnalytics()
      ])

      setStudyStats(statsData)
      setAnalytics(analyticsData)
      
      calculateMetrics(statsData, analyticsData)
      generateMonthlyProgress()
    } catch (error) {
      setError('성과 데이터를 가져올 수 없습니다.')
      console.error('Failed to fetch performance data:', error)
    } finally {
      setLoading(false)
    }
  }

  const calculateMetrics = (stats: StudyStatistics, analytics: LearningAnalytics) => {
    const metrics: PerformanceMetrics = {
      totalStudied: analytics.overview.studied_words,
      accuracy: Math.round(stats.retention_rate),
      consistency: Math.round(stats.study_efficiency * 100),
      improvement: Math.round(((analytics.overview.progress_rate / 100) * 100)),
      retention: Math.round(stats.retention_rate),
      efficiency: Math.round(stats.study_efficiency * 100),
      streakDays: 0, // No real data available
      averageSessionTime: 0 // No real data available
    }
    setMetrics(metrics)
  }

  const generateMonthlyProgress = () => {
    // No real monthly progress data available - set empty array
    // In real app, this would come from actual study session history
    const months: MonthlyProgress[] = []
    setMonthlyProgress(months)
  }

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-600'
    if (score >= 60) return 'text-yellow-600'
    return 'text-red-600'
  }

  const getScoreGradient = (score: number) => {
    if (score >= 80) return 'from-green-500 to-green-600'
    if (score >= 60) return 'from-yellow-500 to-yellow-600'
    return 'from-red-500 to-red-600'
  }

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <div className="text-gray-500">성과 데이터 분석 중...</div>
        </div>
      </div>
    )
  }

  if (error || !studyStats || !analytics || !metrics) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <div className="text-red-500 mb-2">{error || '데이터를 불러올 수 없습니다'}</div>
          <button
            onClick={fetchPerformanceData}
            className="px-4 py-2 bg-black text-white rounded text-sm hover:bg-gray-800"
          >
            다시 시도
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col overflow-hidden bg-gray-50">
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-semibold text-black">성과 대시보드</h1>
          <button
            onClick={fetchPerformanceData}
            className="text-sm text-gray-600 hover:text-black px-3 py-1 border border-gray-300 rounded hover:bg-gray-50"
          >
            새로고침
          </button>
        </div>
        {/* Performance Score */}
        <div className="bg-gradient-to-r from-purple-600 to-blue-600 p-6 rounded-xl text-white">
          <div className="text-center">
            <div className="text-4xl font-bold mb-2">
              {Math.round((metrics.accuracy + metrics.consistency + metrics.improvement) / 3)}
            </div>
            <div className="text-lg opacity-90 mb-4">전체 성과 점수</div>
            <div className="grid grid-cols-3 gap-4 text-center">
              <div>
                <div className="text-2xl font-semibold">{metrics.accuracy}%</div>
                <div className="text-sm opacity-75">정확도</div>
              </div>
              <div>
                <div className="text-2xl font-semibold">{metrics.consistency}%</div>
                <div className="text-sm opacity-75">일관성</div>
              </div>
              <div>
                <div className="text-2xl font-semibold">{metrics.improvement}%</div>
                <div className="text-sm opacity-75">성장률</div>
              </div>
            </div>
          </div>
        </div>

        {/* Key Metrics Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-lg border border-gray-200 text-center">
            <div className="text-2xl mb-2">🎯</div>
            <div className={`text-2xl font-bold ${getScoreColor(metrics.totalStudied / 10)}`}>
              {metrics.totalStudied}
            </div>
            <div className="text-sm text-gray-600">학습한 단어</div>
          </div>
          <div className="bg-white p-4 rounded-lg border border-gray-200 text-center">
            <div className="text-2xl mb-2">🔥</div>
            <div className="text-2xl font-bold text-orange-600">
              {metrics.streakDays > 0 ? `${metrics.streakDays}일` : '정보 없음'}
            </div>
            <div className="text-sm text-gray-600">연속 학습</div>
          </div>
          <div className="bg-white p-4 rounded-lg border border-gray-200 text-center">
            <div className="text-2xl mb-2">⏱️</div>
            <div className="text-2xl font-bold text-blue-600">
              {metrics.averageSessionTime > 0 ? `${metrics.averageSessionTime}분` : '정보 없음'}
            </div>
            <div className="text-sm text-gray-600">평균 학습시간</div>
          </div>
          <div className="bg-white p-4 rounded-lg border border-gray-200 text-center">
            <div className="text-2xl mb-2">⚡</div>
            <div className={`text-2xl font-bold ${getScoreColor(metrics.efficiency)}`}>
              {metrics.efficiency}%
            </div>
            <div className="text-sm text-gray-600">학습 효율</div>
          </div>
        </div>

        {/* Monthly Progress Chart */}
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <h3 className="text-sm font-medium text-black mb-4">월별 학습 진행률</h3>
          {monthlyProgress.length > 0 ? (
            <div className="h-64">
              <Bar
                data={{
                  labels: monthlyProgress.map(m => m.month),
                  datasets: [
                    {
                      label: '학습한 단어 수',
                      data: monthlyProgress.map(m => m.wordsLearned),
                      backgroundColor: 'rgba(59, 130, 246, 0.8)',
                      borderColor: '#3b82f6',
                      borderWidth: 1,
                      yAxisID: 'y',
                    },
                    {
                      label: '정확도 (%)',
                      data: monthlyProgress.map(m => m.accuracy),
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
                        text: '학습한 단어 수'
                      }
                    },
                    y1: {
                      type: 'linear' as const,
                      display: true,
                      position: 'right' as const,
                      title: {
                        display: true,
                        text: '정확도 (%)'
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
            <div className="h-64 flex items-center justify-center">
              <div className="text-center">
                <div className="text-4xl mb-2">📈</div>
                <div className="text-gray-500">월별 학습 데이터가 없습니다</div>
                <div className="text-sm text-gray-400 mt-1">
                  학습을 계속하시면 월별 진행률을 확인할 수 있습니다
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Learning Velocity */}
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <h3 className="text-sm font-medium text-black mb-4">학습 속도 추이</h3>
          {monthlyProgress.length > 0 ? (
            <div className="h-64">
              <Line
                data={{
                  labels: monthlyProgress.map(m => m.month),
                  datasets: [
                    {
                      label: '학습 시간 (시간)',
                      data: monthlyProgress.map(m => m.timeSpent),
                      borderColor: '#8b5cf6',
                      backgroundColor: 'rgba(139, 92, 246, 0.1)',
                      tension: 0.4,
                      yAxisID: 'y',
                    },
                    {
                      label: '시간당 단어 수',
                      data: monthlyProgress.map(m => Math.round(m.wordsLearned / m.timeSpent)),
                      borderColor: '#f59e0b',
                      backgroundColor: 'rgba(245, 158, 11, 0.1)',
                      tension: 0.4,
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
                        text: '학습 시간 (시간)'
                      }
                    },
                    y1: {
                      type: 'linear' as const,
                      display: true,
                      position: 'right' as const,
                      title: {
                        display: true,
                        text: '시간당 단어 수'
                      },
                      grid: {
                        drawOnChartArea: false,
                      },
                    },
                  },
                }}
              />
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center">
              <div className="text-center">
                <div className="text-4xl mb-2">⚡</div>
                <div className="text-gray-500">학습 속도 데이터가 없습니다</div>
                <div className="text-sm text-gray-400 mt-1">
                  학습 기록이 쌓이면 속도 추이를 확인할 수 있습니다
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Performance Badges */}
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <h3 className="text-sm font-medium text-black mb-4">성취 배지</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { name: '빠른 학습자', icon: '🚀', condition: metrics.efficiency > 80, description: '학습 효율 80% 달성' },
              { name: '꾸준한 학습자', icon: '📚', condition: metrics.streakDays > 7, description: '7일 연속 학습' },
              { name: '정확한 학습자', icon: '🎯', condition: metrics.accuracy > 85, description: '정확도 85% 달성' },
              { name: '열정적 학습자', icon: '🔥', condition: metrics.totalStudied > 100, description: '100개 단어 학습' },
              { name: '완벽주의자', icon: '💎', condition: metrics.accuracy > 95, description: '정확도 95% 달성' },
              { name: '마라토너', icon: '🏃', condition: metrics.streakDays > 30, description: '30일 연속 학습' },
              { name: '효율성 전문가', icon: '⚡', condition: metrics.efficiency > 90, description: '학습 효율 90% 달성' },
              { name: '단어 마스터', icon: '👑', condition: metrics.totalStudied > 500, description: '500개 단어 학습' }
            ].map((badge, index) => (
              <div 
                key={index} 
                className={`p-3 rounded-lg border-2 text-center transition-all ${
                  badge.condition 
                    ? 'bg-gradient-to-br from-yellow-50 to-orange-50 border-yellow-300 text-yellow-800' 
                    : 'bg-gray-50 border-gray-200 text-gray-400'
                }`}
              >
                <div className={`text-2xl mb-1 ${badge.condition ? '' : 'grayscale opacity-50'}`}>
                  {badge.icon}
                </div>
                <div className="text-xs font-medium mb-1">{badge.name}</div>
                <div className="text-xs opacity-75">{badge.description}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Study Insights */}
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <h3 className="text-sm font-medium text-black mb-4">학습 인사이트</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <h4 className="text-sm font-medium text-green-600">🎉 잘하고 있는 점</h4>
              <ul className="space-y-1 text-sm text-gray-700">
                {metrics.accuracy > 75 && <li>• 높은 정확도를 유지하고 있습니다</li>}
                {metrics.consistency > 70 && <li>• 꾸준한 학습 패턴을 보이고 있습니다</li>}
                {metrics.streakDays > 5 && <li>• 연속 학습으로 습관을 잘 유지하고 있습니다</li>}
                {metrics.efficiency > 75 && <li>• 효율적인 학습 방법을 사용하고 있습니다</li>}
              </ul>
            </div>
            <div className="space-y-3">
              <h4 className="text-sm font-medium text-blue-600">💡 개선할 점</h4>
              <ul className="space-y-1 text-sm text-gray-700">
                {metrics.accuracy < 75 && <li>• 정확도 향상을 위한 복습이 필요합니다</li>}
                {metrics.consistency < 70 && <li>• 더 일관된 학습 스케줄을 만들어보세요</li>}
                {metrics.streakDays < 5 && <li>• 연속 학습일수를 늘려보세요</li>}
                {metrics.efficiency < 75 && <li>• 학습 전략을 조정해보시기 바랍니다</li>}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default PerformanceDashboard