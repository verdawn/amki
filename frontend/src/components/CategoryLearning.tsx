import { useState, useEffect } from 'react'
import { EnhancedWordAPI } from '../services/enhanced-word-api'
import { WordHelpers } from '../utils/word-helpers'
import type { EnhancedWord, WordTypeEnum } from '../types/enhanced-word'

interface CategoryLearningProps {
  token: string
  onBack?: () => void
}

interface StudySession {
  category: string
  words: EnhancedWord[]
  currentWordIndex: number
  isActive: boolean
  correctAnswers: number
  totalAnswers: number
}

const CategoryLearning: React.FC<CategoryLearningProps> = ({ token, onBack }) => {
  const [availableCategories, setAvailableCategories] = useState<string[]>([])
  const [selectedCategory, setSelectedCategory] = useState<string>('')
  const [session, setSession] = useState<StudySession | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showAnswer, setShowAnswer] = useState(false)
  const [studyMode, setStudyMode] = useState<'korean' | 'english'>('korean')

  useEffect(() => {
    fetchAvailableCategories()
  }, [])

  const fetchAvailableCategories = async () => {
    try {
      setLoading(true)
      const analytics = await EnhancedWordAPI.getLearningAnalytics()
      const categories = analytics.category_stats
        .filter((stat: any) => stat.category && stat.word_count > 0)
        .map((stat: any) => stat.category)
      setAvailableCategories(categories)
    } catch (error) {
      setError('카테고리를 불러오는데 실패했습니다.')
      console.error('Failed to fetch categories:', error)
    } finally {
      setLoading(false)
    }
  }

  const startCategorySession = async () => {
    if (!selectedCategory) return

    try {
      setLoading(true)
      setError('')

      // Get words filtered by category
      const response = await EnhancedWordAPI.getWordsByFilter({
        category: selectedCategory,
        limit: 20
      })

      if (!response.words || response.words.length === 0) {
        setError('선택한 카테고리에 학습할 단어가 없습니다.')
        return
      }

      // Shuffle words for variety
      const shuffledWords = [...response.words].sort(() => Math.random() - 0.5)

      setSession({
        category: selectedCategory,
        words: shuffledWords,
        currentWordIndex: 0,
        isActive: true,
        correctAnswers: 0,
        totalAnswers: 0
      })
      
      setShowAnswer(false)
    } catch (error) {
      setError('학습 세션을 시작하는데 실패했습니다.')
      console.error('Failed to start session:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleAnswer = (correct: boolean) => {
    if (!session) return

    const updatedSession = {
      ...session,
      correctAnswers: session.correctAnswers + (correct ? 1 : 0),
      totalAnswers: session.totalAnswers + 1
    }

    setSession(updatedSession)

    // Move to next word after a short delay
    setTimeout(() => {
      if (updatedSession.currentWordIndex < updatedSession.words.length - 1) {
        setSession({
          ...updatedSession,
          currentWordIndex: updatedSession.currentWordIndex + 1
        })
        setShowAnswer(false)
      } else {
        // Session complete
        setSession({
          ...updatedSession,
          isActive: false
        })
      }
    }, 1000)
  }

  const resetSession = () => {
    setSession(null)
    setShowAnswer(false)
    setSelectedCategory('')
  }

  const currentWord = session?.words[session.currentWordIndex]
  const progress = session ? ((session.currentWordIndex + 1) / session.words.length) * 100 : 0
  const accuracy = session && session.totalAnswers > 0 
    ? Math.round((session.correctAnswers / session.totalAnswers) * 100) 
    : 0

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-gray-500">로딩 중...</div>
      </div>
    )
  }

  // Session completed
  if (session && !session.isActive) {
    return (
      <div className="h-full flex flex-col items-center justify-center bg-gray-50">
        <div className="bg-white p-8 rounded-lg border border-gray-200 text-center max-w-md">
          <div className="text-2xl font-bold text-green-600 mb-4">🎉 세션 완료!</div>
          <div className="space-y-2 mb-6">
            <div className="text-lg font-medium text-black">
              카테고리: {WordHelpers.formatCategoryLabel(session.category)}
            </div>
            <div className="text-sm text-gray-600">
              총 {session.words.length}개 단어 학습
            </div>
            <div className="text-lg font-bold text-blue-600">
              정답률: {accuracy}% ({session.correctAnswers}/{session.totalAnswers})
            </div>
          </div>
          <div className="space-y-2">
            <button
              onClick={startCategorySession}
              className="w-full px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
            >
              다시 시작
            </button>
            <button
              onClick={resetSession}
              className="w-full px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700"
            >
              카테고리 선택으로 돌아가기
            </button>
          </div>
        </div>
      </div>
    )
  }

  // Active session
  if (session && session.isActive && currentWord) {
    return (
      <div className="h-full flex flex-col bg-gray-50">
        {/* Session Header */}
        <div className="bg-white border-b border-gray-200 p-4 flex-shrink-0">
          <div className="flex items-center justify-between mb-2">
            <h1 className="text-lg font-semibold text-black">
              카테고리 학습: {WordHelpers.formatCategoryLabel(session.category)}
            </h1>
            <div className="flex space-x-2">
              {onBack && (
                <button
                  onClick={onBack}
                  className="text-sm text-gray-600 hover:text-black px-3 py-1 border border-gray-300 rounded hover:bg-gray-50"
                >
                  ← 뒤로
                </button>
              )}
              <button
                onClick={resetSession}
                className="text-sm text-gray-600 hover:text-black px-3 py-1 border border-gray-300 rounded hover:bg-gray-50"
              >
                종료
              </button>
            </div>
          </div>
          
          {/* Progress Bar */}
          <div className="w-full bg-gray-200 rounded-full h-2 mb-2">
            <div
              className="bg-blue-600 h-2 rounded-full transition-all duration-300"
              style={{ width: `${progress}%` }}
            ></div>
          </div>
          
          <div className="flex items-center justify-between text-sm text-gray-600">
            <span>{session.currentWordIndex + 1} / {session.words.length}</span>
            <span>정답률: {accuracy}%</span>
          </div>
        </div>

        {/* Study Card */}
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="bg-white p-8 rounded-lg border border-gray-200 text-center max-w-lg w-full">
            {/* Word */}
            <div className="mb-6">
              <div className="text-3xl font-bold text-black mb-2">
                {currentWord.word}
              </div>
              {currentWord.pronunciation && (
                <div className="text-sm text-gray-500">
                  [{currentWord.pronunciation}]
                </div>
              )}
            </div>

            {/* Word Types */}
            {currentWord.word_types && currentWord.word_types.length > 0 && (
              <div className="mb-4">
                <div className="flex justify-center space-x-2">
                  {currentWord.word_types.map((type, index) => (
                    <span
                      key={index}
                      className={`text-xs px-2 py-1 rounded border ${
                        type.is_primary
                          ? 'bg-blue-100 text-blue-700 border-blue-200 font-medium'
                          : 'bg-gray-100 text-gray-600 border-gray-200'
                      }`}
                    >
                      {WordHelpers.formatWordTypeLabel(type.type as WordTypeEnum)}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Answer Section */}
            {showAnswer ? (
              <div className="space-y-4">
                <div className="text-left space-y-2">
                  {studyMode === 'korean' && currentWord.korean_def && (
                    <div>
                      <div className="text-sm font-medium text-gray-600">한국어 뜻:</div>
                      <div className="text-gray-800">{currentWord.korean_def}</div>
                    </div>
                  )}
                  {studyMode === 'english' && currentWord.english_def && (
                    <div>
                      <div className="text-sm font-medium text-gray-600">영어 정의:</div>
                      <div className="text-gray-800">{currentWord.english_def}</div>
                    </div>
                  )}
                  {currentWord.etymology && (
                    <div>
                      <div className="text-sm font-medium text-gray-600">어원:</div>
                      <div className="text-sm text-gray-700">{currentWord.etymology}</div>
                    </div>
                  )}
                </div>

                <div className="flex space-x-4 pt-4">
                  <button
                    onClick={() => handleAnswer(false)}
                    className="flex-1 px-4 py-3 bg-red-100 text-red-700 rounded hover:bg-red-200 transition-colors"
                  >
                    틀렸음
                  </button>
                  <button
                    onClick={() => handleAnswer(true)}
                    className="flex-1 px-4 py-3 bg-green-100 text-green-700 rounded hover:bg-green-200 transition-colors"
                  >
                    맞았음
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setShowAnswer(true)}
                className="px-6 py-3 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
              >
                답 보기
              </button>
            )}
          </div>
        </div>
      </div>
    )
  }

  // Category selection
  return (
    <div className="h-full flex flex-col bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 p-4 flex-shrink-0">
        <div className="flex items-center justify-between mb-1">
          <h1 className="text-lg font-semibold text-black">카테고리별 학습</h1>
          {onBack && (
            <button
              onClick={onBack}
              className="text-sm text-gray-600 hover:text-black px-3 py-1 border border-gray-300 rounded hover:bg-gray-50"
            >
              ← 뒤로
            </button>
          )}
        </div>
        <p className="text-sm text-gray-600">
          특정 카테고리에 집중해서 단어를 학습하세요
        </p>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4">
            {error}
          </div>
        )}

        {/* Study Mode Selection */}
        <div className="bg-white p-4 rounded-lg border border-gray-200 mb-6">
          <h3 className="text-sm font-medium text-black mb-3">학습 모드</h3>
          <div className="flex space-x-4">
            <label className="flex items-center">
              <input
                type="radio"
                value="korean"
                checked={studyMode === 'korean'}
                onChange={(e) => setStudyMode(e.target.value as 'korean' | 'english')}
                className="mr-2"
              />
              <span className="text-sm text-gray-700">한국어 모드</span>
            </label>
            <label className="flex items-center">
              <input
                type="radio"
                value="english"
                checked={studyMode === 'english'}
                onChange={(e) => setStudyMode(e.target.value as 'korean' | 'english')}
                className="mr-2"
              />
              <span className="text-sm text-gray-700">영어 모드</span>
            </label>
          </div>
        </div>

        {/* Category Selection */}
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <h3 className="text-sm font-medium text-black mb-4">학습할 카테고리 선택</h3>
          
          {availableCategories.length > 0 ? (
            <div className="space-y-3">
              {availableCategories.map((category) => (
                <div
                  key={category}
                  className={`p-3 border rounded cursor-pointer transition-colors ${
                    selectedCategory === category
                      ? 'border-blue-500 bg-blue-50'
                      : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                  }`}
                  onClick={() => setSelectedCategory(category)}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-black">
                      {WordHelpers.formatCategoryLabel(category)}
                    </span>
                    <input
                      type="radio"
                      checked={selectedCategory === category}
                      onChange={() => setSelectedCategory(category)}
                      className="text-blue-600"
                    />
                  </div>
                </div>
              ))}

              {selectedCategory && (
                <button
                  onClick={startCategorySession}
                  disabled={loading}
                  className="w-full mt-4 px-4 py-3 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? '시작 중...' : '학습 시작'}
                </button>
              )}
            </div>
          ) : (
            <div className="text-center text-gray-500 py-8">
              <div className="text-sm">사용 가능한 카테고리가 없습니다.</div>
              <div className="text-xs mt-1">
                먼저 단어를 추가하고 카테고리를 설정해주세요.
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default CategoryLearning