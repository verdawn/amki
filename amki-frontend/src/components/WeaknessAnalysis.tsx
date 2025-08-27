import React, { useState, useEffect } from 'react'
import { EnhancedWordAPI } from '../services/enhanced-word-api'
import EnhancedStudyAPI from '../services/enhanced-study-api'
import type { StudyStatistics, StudyRecommendations } from '../services/enhanced-study-api'
import { WordHelpers } from '../utils/word-helpers'
import { 
  Chart as ChartJS,
  RadialLinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
} from 'chart.js'
import { Radar } from 'react-chartjs-2'

ChartJS.register(
  RadialLinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend
)

interface WeaknessAnalysisProps {
  token: string
}

interface WeaknessArea {
  category: string
  avgScore: number
  count: number
  recommendedActions: string[]
  priority: 'high' | 'medium' | 'low'
}

interface StudyPattern {
  timeOfDay: string
  efficiency: number
  accuracy: number
}

const WeaknessAnalysis: React.FC<WeaknessAnalysisProps> = ({ token }) => {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [studyStats, setStudyStats] = useState<StudyStatistics | null>(null)
  const [recommendations, setRecommendations] = useState<StudyRecommendations | null>(null)
  const [weaknessAreas, setWeaknessAreas] = useState<WeaknessArea[]>([])
  const [studyPatterns, setStudyPatterns] = useState<StudyPattern[]>([])
  const [api] = useState(() => new EnhancedStudyAPI(token))

  useEffect(() => {
    fetchAnalysisData()
  }, [])

  const fetchAnalysisData = async () => {
    try {
      setLoading(true)
      const [statsData, recommendationsData] = await Promise.all([
        api.getStatistics(),
        api.getRecommendations()
      ])

      setStudyStats(statsData)
      setRecommendations(recommendationsData.recommendations)
      
      // Analyze weaknesses based on mastery distribution
      generateWeaknessAnalysis(statsData)
      generateStudyPatterns()
    } catch (error) {
      setError('분석 데이터를 가져올 수 없습니다.')
      console.error('Failed to fetch analysis data:', error)
    } finally {
      setLoading(false)
    }
  }

  const generateWeaknessAnalysis = (stats: StudyStatistics) => {
    const areas: WeaknessArea[] = []

    // Analyze by mastery distribution
    if (stats.mastery_distribution.beginner > stats.mastery_distribution.advanced) {
      areas.push({
        category: '기초 단어 습득',
        avgScore: 30,
        count: stats.mastery_distribution.beginner,
        recommendedActions: [
          '기본 단어부터 차근차근 복습하세요',
          '매일 조금씩이라도 꾸준히 학습하세요',
          '단어 카드를 활용한 반복 학습을 추천합니다'
        ],
        priority: 'high'
      })
    }

    if (stats.retention_rate < 70) {
      areas.push({
        category: '기억 유지',
        avgScore: Math.round(stats.retention_rate),
        count: Math.floor(stats.total_words * 0.3),
        recommendedActions: [
          '복습 주기를 단축해보세요',
          '연상법이나 어원 학습을 활용하세요',
          '실제 문맥에서 단어를 사용해보세요'
        ],
        priority: 'high'
      })
    }

    if (stats.due_count > 20) {
      areas.push({
        category: '복습 관리',
        avgScore: Math.max(0, 100 - (stats.due_count * 2)),
        count: stats.due_count,
        recommendedActions: [
          '복습 대기 중인 단어들을 우선 처리하세요',
          '하루 학습량을 늘려보세요',
          '복습 알림을 설정하세요'
        ],
        priority: stats.due_count > 50 ? 'high' : 'medium'
      })
    }

    if (stats.average_interval < 7) {
      areas.push({
        category: '학습 효율성',
        avgScore: Math.round(stats.study_efficiency * 100),
        count: Math.floor(stats.total_words * 0.2),
        recommendedActions: [
          '너무 자주 복습하고 있을 수 있습니다',
          '확실히 아는 단어는 복습 간격을 늘리세요',
          '어려운 단어에 더 집중하세요'
        ],
        priority: 'medium'
      })
    }

    setWeaknessAreas(areas)
  }

  const generateStudyPatterns = () => {
    // No real study pattern data available - set empty array
    // In real app, this would come from actual study session data
    const patterns: StudyPattern[] = []
    setStudyPatterns(patterns)
  }

  const getPriorityColor = (priority: WeaknessArea['priority']) => {
    switch (priority) {
      case 'high': return 'text-red-600 bg-red-50 border-red-200'
      case 'medium': return 'text-orange-600 bg-orange-50 border-orange-200'
      case 'low': return 'text-yellow-600 bg-yellow-50 border-yellow-200'
    }
  }

  const getPriorityLabel = (priority: WeaknessArea['priority']) => {
    switch (priority) {
      case 'high': return '긴급'
      case 'medium': return '보통'
      case 'low': return '낮음'
    }
  }

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <div className="text-gray-500">취약점 분석 중...</div>
        </div>
      </div>
    )
  }

  if (error || !studyStats) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <div className="text-red-500 mb-2">{error || '데이터를 불러올 수 없습니다'}</div>
          <button
            onClick={fetchAnalysisData}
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
          <h1 className="text-lg font-semibold text-black">취약점 분석 & 개선 제안</h1>
          <button
            onClick={fetchAnalysisData}
            className="text-sm text-gray-600 hover:text-black px-3 py-1 border border-gray-300 rounded hover:bg-gray-50"
          >
            새로고침
          </button>
        </div>
        {/* Study Pattern Radar Chart */}
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <h3 className="text-sm font-medium text-black mb-4">시간대별 학습 효율성</h3>
          {studyPatterns.length > 0 ? (
            <>
              <div className="h-64">
                <Radar
                  data={{
                    labels: studyPatterns.map(p => p.timeOfDay),
                    datasets: [
                      {
                        label: '효율성',
                        data: studyPatterns.map(p => p.efficiency),
                        backgroundColor: 'rgba(59, 130, 246, 0.2)',
                        borderColor: 'rgba(59, 130, 246, 1)',
                        borderWidth: 2,
                      },
                      {
                        label: '정확도',
                        data: studyPatterns.map(p => p.accuracy),
                        backgroundColor: 'rgba(34, 197, 94, 0.2)',
                        borderColor: 'rgba(34, 197, 94, 1)',
                        borderWidth: 2,
                      }
                    ]
                  }}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                      legend: {
                        position: 'top' as const,
                      }
                    },
                    scales: {
                      r: {
                        angleLines: {
                          display: false
                        },
                        suggestedMin: 0,
                        suggestedMax: 100
                      }
                    }
                  }}
                />
              </div>
              <div className="mt-4 text-sm text-gray-600">
                💡 <strong>추천:</strong> 가장 효율성이 높은 시간대에 어려운 단어를 집중적으로 학습하세요
              </div>
            </>
          ) : (
            <div className="h-64 flex items-center justify-center">
              <div className="text-center">
                <div className="text-4xl mb-2">📊</div>
                <div className="text-gray-500">시간대별 학습 데이터가 없습니다</div>
                <div className="text-sm text-gray-400 mt-1">
                  충분한 학습 기록이 쌓이면 시간대별 효율성을 분석할 수 있습니다
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Weakness Areas */}
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <h3 className="text-sm font-medium text-black mb-4">주요 취약점</h3>
          {weaknessAreas.length > 0 ? (
            <div className="space-y-4">
              {weaknessAreas.map((area, index) => (
                <div 
                  key={index} 
                  className={`p-4 rounded-lg border-2 ${getPriorityColor(area.priority)}`}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h4 className="font-medium">{area.category}</h4>
                      <div className="text-sm opacity-75">
                        대상 단어: {area.count}개 | 평균 점수: {area.avgScore}%
                      </div>
                    </div>
                    <span className={`px-2 py-1 rounded text-xs font-medium ${getPriorityColor(area.priority)}`}>
                      {getPriorityLabel(area.priority)}
                    </span>
                  </div>
                  <div className="space-y-2">
                    <div className="font-medium text-sm">개선 방법:</div>
                    <ul className="space-y-1 text-sm">
                      {area.recommendedActions.map((action, actionIndex) => (
                        <li key={actionIndex} className="flex items-start space-x-2">
                          <span className="text-current">•</span>
                          <span>{action}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <div className="text-6xl mb-4">🎉</div>
              <div className="text-green-600 font-medium">취약점이 발견되지 않았습니다!</div>
              <div className="text-sm text-gray-600 mt-2">
                현재 학습 패턴이 매우 우수합니다. 이 상태를 유지하세요!
              </div>
            </div>
          )}
        </div>

        {/* AI Recommendations */}
        {recommendations && (
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-4 rounded-lg border border-blue-200">
            <h3 className="text-sm font-medium text-black mb-4 flex items-center">
              <span className="mr-2">🤖</span>
              AI 맞춤 학습 추천
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="text-sm font-medium text-blue-800">일일 목표</div>
                <div className="text-sm text-blue-700">
                  하루 {recommendations.daily_words}개 단어, {recommendations.session_minutes}분 학습
                </div>
              </div>
              <div className="space-y-2">
                <div className="text-sm font-medium text-blue-800">학습 빈도</div>
                <div className="text-sm text-blue-700">
                  {recommendations.study_frequency}
                </div>
              </div>
              <div className="space-y-2">
                <div className="text-sm font-medium text-blue-800">우선순위</div>
                <div className="text-sm text-blue-700">
                  {recommendations.priority}
                </div>
              </div>
              <div className="space-y-2">
                <div className="text-sm font-medium text-blue-800">즉시 실행</div>
                <div className="text-sm text-blue-700">
                  {recommendations.immediate_action}
                </div>
              </div>
            </div>
            <div className="mt-4 p-3 bg-blue-100 rounded border border-blue-200">
              <div className="text-sm font-medium text-blue-800 mb-1">추천 학습 모드</div>
              <div className="text-sm text-blue-700">{recommendations.study_mode}</div>
            </div>
          </div>
        )}

        {/* Action Plan */}
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <h3 className="text-sm font-medium text-black mb-4">7일 개선 계획</h3>
          <div className="space-y-3">
            {[
              { day: 1, task: '취약점이 가장 많은 카테고리 집중 복습', status: 'pending' },
              { day: 2, task: '복습 대기 중인 단어 50% 처리', status: 'pending' },
              { day: 3, task: '새로운 학습 전략 적용 및 테스트', status: 'pending' },
              { day: 4, task: '효율적인 시간대에 어려운 단어 학습', status: 'pending' },
              { day: 5, task: '중간점검 및 진도 확인', status: 'pending' },
              { day: 6, task: '약한 부분 재복습 및 보강', status: 'pending' },
              { day: 7, task: '종합 평가 및 다음 주 계획 수립', status: 'pending' }
            ].map((plan, index) => (
              <div key={index} className="flex items-center space-x-3 p-3 bg-gray-50 rounded">
                <div className="flex-shrink-0 w-8 h-8 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-sm font-medium">
                  {plan.day}
                </div>
                <div className="flex-grow text-sm text-gray-700">{plan.task}</div>
                <div className="flex-shrink-0">
                  <span className="px-2 py-1 bg-gray-200 text-gray-600 rounded-full text-xs">
                    대기
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export default WeaknessAnalysis