import React, { useState, useEffect } from 'react'

interface Word {
  id: number
  word: string
  korean_def: string
  english_def: string
  pronunciation: string
  etymology: string
  synonyms: Array<{ synonym: string }>
  antonyms: Array<{ antonym: string }>
  derivatives: Array<{ derivative: string; type: string }>
  user_progress?: {
    familiarity: number
    review_count: number
    correct_count: number
  }
}

interface SessionStats {
  correct: number
  incorrect: number
  total: number
  timeElapsed: number
  averageTime: number
}

interface EnhancedFlashcardStudyProps {
  token: string
  onBack?: () => void
}

const EnhancedFlashcardStudy: React.FC<EnhancedFlashcardStudyProps> = ({ token, onBack }) => {
  const [words, setWords] = useState<Word[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [showAnswer, setShowAnswer] = useState(false)
  const [mode, setMode] = useState<'korean' | 'english'>('korean')
  const [loading, setLoading] = useState(false)
  const [sessionStats, setSessionStats] = useState<SessionStats>({
    correct: 0,
    incorrect: 0,
    total: 0,
    timeElapsed: 0,
    averageTime: 0
  })
  const [startTime, setStartTime] = useState<number>(Date.now())
  const [cardStartTime, setCardStartTime] = useState<number>(Date.now())
  const [sessionCompleted, setSessionCompleted] = useState(false)
  const [currentScore, setCurrentScore] = useState<number | null>(null)

  const currentWord = words[currentIndex]
  const progress = words.length > 0 ? ((currentIndex + 1) / words.length) * 100 : 0

  useEffect(() => {
    fetchWords()
    setStartTime(Date.now())
  }, [])

  useEffect(() => {
    if (currentWord) {
      setCardStartTime(Date.now())
    }
  }, [currentIndex])

  const fetchWords = async () => {
    setLoading(true)
    try {
      const response = await fetch('http://192.168.0.202:8081/api/words?study=true&limit=20', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      if (response.ok) {
        const data = await response.json()
        setWords(data.words || [])
      } else {
        // Mock data for development
        setWords([
          {
            id: 1,
            word: "serendipity",
            korean_def: "뜻밖의 행운, 우연한 발견",
            english_def: "The occurrence and development of events by chance in a happy or beneficial way",
            pronunciation: "/ˌserənˈdɪpəti/",
            etymology: "Coined by Horace Walpole in 1754",
            synonyms: [{ synonym: "luck" }, { synonym: "fortune" }],
            antonyms: [{ synonym: "misfortune" }],
            derivatives: [{ derivative: "serendipitous", type: "adjective" }],
            user_progress: { familiarity: 3, review_count: 5, correct_count: 3 }
          },
          {
            id: 2,
            word: "ephemeral",
            korean_def: "일시적인, 덧없는",
            english_def: "Lasting for a very short time",
            pronunciation: "/ɪˈfemərəl/",
            etymology: "From Greek ephemeros 'lasting only a day'",
            synonyms: [{ synonym: "temporary" }, { synonym: "fleeting" }],
            antonyms: [{ synonym: "permanent" }],
            derivatives: [{ derivative: "ephemerally", type: "adverb" }],
            user_progress: { familiarity: 2, review_count: 3, correct_count: 1 }
          }
        ])
      }
    } catch (error) {
      console.error('Failed to fetch words:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleAnswer = async (isCorrect: boolean) => {
    const timeSpent = Date.now() - cardStartTime
    const newStats = {
      ...sessionStats,
      total: sessionStats.total + 1,
      correct: sessionStats.correct + (isCorrect ? 1 : 0),
      incorrect: sessionStats.incorrect + (isCorrect ? 0 : 1),
      timeElapsed: Date.now() - startTime,
      averageTime: ((sessionStats.averageTime * sessionStats.total) + timeSpent) / (sessionStats.total + 1)
    }
    setSessionStats(newStats)

    // Update user progress
    try {
      await fetch(`http://192.168.0.202:8081/api/words/${currentWord.id}/progress`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          correct: isCorrect,
          time_spent: timeSpent,
          mode: mode
        })
      })
    } catch (error) {
      console.error('Failed to update progress:', error)
    }

    setCurrentScore(isCorrect ? 1 : 0)
    
    setTimeout(() => {
      if (currentIndex < words.length - 1) {
        setCurrentIndex(prev => prev + 1)
        setShowAnswer(false)
        setCurrentScore(null)
      } else {
        setSessionCompleted(true)
      }
    }, 1500)
  }

  const restartSession = () => {
    setCurrentIndex(0)
    setShowAnswer(false)
    setSessionCompleted(false)
    setSessionStats({
      correct: 0,
      incorrect: 0,
      total: 0,
      timeElapsed: 0,
      averageTime: 0
    })
    setStartTime(Date.now())
    setCurrentScore(null)
  }

  const formatTime = (ms: number) => {
    const seconds = Math.floor(ms / 1000)
    const minutes = Math.floor(seconds / 60)
    return `${minutes}:${(seconds % 60).toString().padStart(2, '0')}`
  }

  const getAccuracy = () => {
    return sessionStats.total > 0 ? Math.round((sessionStats.correct / sessionStats.total) * 100) : 0
  }

  const getDifficultyColor = (familiarity: number) => {
    if (familiarity >= 4) return 'text-green-600 bg-green-100'
    if (familiarity >= 3) return 'text-yellow-600 bg-yellow-100'
    if (familiarity >= 2) return 'text-orange-600 bg-orange-100'
    return 'text-red-600 bg-red-100'
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-indigo-600 mx-auto mb-6"></div>
          <h2 className="text-2xl font-semibold text-gray-800 mb-2">학습 준비 중...</h2>
          <p className="text-gray-600">최적의 단어들을 선별하고 있습니다.</p>
        </div>
      </div>
    )
  }

  if (words.length === 0) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-8">
          <div className="w-24 h-24 bg-gray-200 rounded-full flex items-center justify-center mx-auto mb-6">
            <span className="text-4xl">📚</span>
          </div>
          <h2 className="text-2xl font-semibold text-gray-800 mb-4">학습할 단어가 없습니다</h2>
          <p className="text-gray-600 mb-6">새로운 단어를 추가하거나 기존 단어의 복습 시간을 기다려주세요.</p>
          <button
            onClick={onBack}
            className="bg-indigo-600 text-white px-6 py-3 rounded-lg hover:bg-indigo-700 transition-colors"
          >
            돌아가기
          </button>
        </div>
      </div>
    )
  }

  if (sessionCompleted) {
    const accuracy = getAccuracy()
    const timeElapsed = formatTime(sessionStats.timeElapsed)
    const avgTime = formatTime(sessionStats.averageTime)

    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50 flex items-center justify-center p-4">
        <div className="max-w-2xl mx-auto">
          <div className="bg-white rounded-2xl shadow-xl p-8 text-center">
            <div className="w-20 h-20 bg-gradient-to-r from-green-400 to-emerald-600 rounded-full flex items-center justify-center mx-auto mb-6">
              <span className="text-3xl text-white">🎉</span>
            </div>
            
            <h2 className="text-3xl font-bold text-gray-900 mb-2">학습 완료!</h2>
            <p className="text-gray-600 mb-8">훌륭하게 해내셨습니다!</p>

            {/* Stats Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
              <div className="bg-blue-50 rounded-xl p-4">
                <div className="text-2xl font-bold text-blue-600">{sessionStats.total}</div>
                <div className="text-sm text-blue-800">총 문제</div>
              </div>
              <div className="bg-green-50 rounded-xl p-4">
                <div className="text-2xl font-bold text-green-600">{sessionStats.correct}</div>
                <div className="text-sm text-green-800">정답</div>
              </div>
              <div className="bg-orange-50 rounded-xl p-4">
                <div className="text-2xl font-bold text-orange-600">{accuracy}%</div>
                <div className="text-sm text-orange-800">정확도</div>
              </div>
              <div className="bg-purple-50 rounded-xl p-4">
                <div className="text-2xl font-bold text-purple-600">{timeElapsed}</div>
                <div className="text-sm text-purple-800">소요 시간</div>
              </div>
            </div>

            {/* Performance Message */}
            <div className="bg-gray-50 rounded-xl p-6 mb-8">
              <h3 className="font-semibold text-gray-900 mb-2">
                {accuracy >= 90 ? '완벽해요! 🏆' : 
                 accuracy >= 70 ? '잘하고 있어요! 🎯' : 
                 '연습이 필요해요! 💪'}
              </h3>
              <p className="text-gray-600">
                {accuracy >= 90 ? '모든 단어를 완벽하게 기억하고 있습니다!' :
                 accuracy >= 70 ? '대부분의 단어를 잘 기억하고 있습니다.' :
                 '조금 더 연습하면 실력이 늘 거예요!'}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <button
                onClick={restartSession}
                className="bg-indigo-600 text-white px-6 py-3 rounded-lg hover:bg-indigo-700 transition-colors flex items-center justify-center space-x-2"
              >
                <span>🔄</span>
                <span>다시 학습하기</span>
              </button>
              <button
                onClick={onBack}
                className="bg-gray-600 text-white px-6 py-3 rounded-lg hover:bg-gray-700 transition-colors flex items-center justify-center space-x-2"
              >
                <span>🏠</span>
                <span>홈으로 돌아가기</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-4xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <button
              onClick={onBack}
              className="flex items-center space-x-2 text-gray-600 hover:text-gray-800 transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
              </svg>
              <span>돌아가기</span>
            </button>

            <div className="flex items-center space-x-6">
              {/* Mode Toggle */}
              <div className="flex items-center space-x-2">
                <span className="text-sm text-gray-600">모드:</span>
                <button
                  onClick={() => setMode(mode === 'korean' ? 'english' : 'korean')}
                  className="flex items-center space-x-2 bg-gray-100 rounded-lg px-3 py-1 hover:bg-gray-200 transition-colors"
                >
                  <span className="text-sm">
                    {mode === 'korean' ? '🇰🇷 한국어' : '🇺🇸 English'}
                  </span>
                </button>
              </div>

              {/* Progress */}
              <div className="text-sm text-gray-600">
                {currentIndex + 1} / {words.length}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-4xl mx-auto px-4">
          <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-indigo-500 to-purple-600 transition-all duration-500 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </div>

      {/* Stats Bar */}
      <div className="bg-white border-b border-gray-200 py-3">
        <div className="max-w-4xl mx-auto px-4">
          <div className="flex items-center justify-center space-x-8">
            <div className="flex items-center space-x-2">
              <span className="text-green-600">✓</span>
              <span className="text-sm text-gray-600">{sessionStats.correct}개 정답</span>
            </div>
            <div className="flex items-center space-x-2">
              <span className="text-red-600">✗</span>
              <span className="text-sm text-gray-600">{sessionStats.incorrect}개 오답</span>
            </div>
            <div className="flex items-center space-x-2">
              <span className="text-blue-600">⏱</span>
              <span className="text-sm text-gray-600">{formatTime(sessionStats.timeElapsed)}</span>
            </div>
            <div className="flex items-center space-x-2">
              <span className="text-purple-600">📊</span>
              <span className="text-sm text-gray-600">{getAccuracy()}% 정확도</span>
            </div>
          </div>
        </div>
      </div>

      {/* Flashcard */}
      <div className="max-w-2xl mx-auto px-4 py-8">
        <div className="relative">
          {/* Score Animation */}
          {currentScore !== null && (
            <div className="absolute -top-4 left-1/2 transform -translate-x-1/2 z-10">
              <div className={`animate-bounce px-4 py-2 rounded-full text-white font-bold ${
                currentScore === 1 ? 'bg-green-500' : 'bg-red-500'
              }`}>
                {currentScore === 1 ? '정답! 🎉' : '오답 😅'}
              </div>
            </div>
          )}

          <div 
            className={`bg-white rounded-2xl shadow-xl border-2 transition-all duration-500 transform hover:scale-105 ${
              currentScore === 1 ? 'border-green-400 shadow-green-100' :
              currentScore === 0 ? 'border-red-400 shadow-red-100' :
              'border-gray-200'
            }`}
          >
            {/* Card Header */}
            <div className="bg-gradient-to-r from-indigo-500 to-purple-600 text-white p-6 rounded-t-2xl">
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="text-3xl font-bold mb-1">{currentWord.word}</h1>
                  {currentWord.pronunciation && (
                    <p className="text-indigo-100 text-lg">/{currentWord.pronunciation}/</p>
                  )}
                </div>
                {currentWord.user_progress && (
                  <div className={`px-3 py-1 rounded-full text-xs font-medium ${getDifficultyColor(currentWord.user_progress.familiarity)}`}>
                    레벨 {currentWord.user_progress.familiarity}
                  </div>
                )}
              </div>
            </div>

            {/* Card Content */}
            <div className="p-8">
              {!showAnswer ? (
                <div className="text-center">
                  <p className="text-gray-600 mb-8 text-lg">이 단어의 뜻은 무엇일까요?</p>
                  <button
                    onClick={() => setShowAnswer(true)}
                    className="bg-indigo-600 text-white px-8 py-4 rounded-xl font-semibold hover:bg-indigo-700 transition-colors transform hover:scale-105 shadow-lg"
                  >
                    답 보기 👀
                  </button>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Main Definition */}
                  <div className="text-center">
                    <div className="text-2xl font-bold text-gray-900 mb-4">
                      {mode === 'korean' ? currentWord.korean_def : currentWord.english_def}
                    </div>
                    
                    {mode === 'korean' && currentWord.english_def && (
                      <div className="text-gray-600 text-lg italic">
                        "{currentWord.english_def}"
                      </div>
                    )}
                  </div>

                  {/* Additional Info */}
                  {(currentWord.etymology || currentWord.synonyms?.length > 0 || currentWord.antonyms?.length > 0) && (
                    <div className="border-t border-gray-200 pt-6 space-y-4">
                      {currentWord.etymology && (
                        <div>
                          <h4 className="font-semibold text-gray-700 mb-1">어원</h4>
                          <p className="text-gray-600 text-sm">{currentWord.etymology}</p>
                        </div>
                      )}
                      
                      {currentWord.synonyms?.length > 0 && (
                        <div>
                          <h4 className="font-semibold text-gray-700 mb-1">유의어</h4>
                          <div className="flex flex-wrap gap-2">
                            {currentWord.synonyms.map((syn, index) => (
                              <span key={index} className="bg-blue-100 text-blue-800 px-2 py-1 rounded text-sm">
                                {syn.synonym}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                      
                      {currentWord.antonyms?.length > 0 && (
                        <div>
                          <h4 className="font-semibold text-gray-700 mb-1">반의어</h4>
                          <div className="flex flex-wrap gap-2">
                            {currentWord.antonyms.map((ant, index) => (
                              <span key={index} className="bg-red-100 text-red-800 px-2 py-1 rounded text-sm">
                                {ant.antonym}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Answer Buttons */}
                  <div className="flex space-x-4 justify-center pt-6">
                    <button
                      onClick={() => handleAnswer(false)}
                      className="flex-1 bg-red-500 text-white py-4 px-6 rounded-xl font-semibold hover:bg-red-600 transition-colors transform hover:scale-105 flex items-center justify-center space-x-2"
                    >
                      <span>😅</span>
                      <span>모르겠어요</span>
                    </button>
                    <button
                      onClick={() => handleAnswer(true)}
                      className="flex-1 bg-green-500 text-white py-4 px-6 rounded-xl font-semibold hover:bg-green-600 transition-colors transform hover:scale-105 flex items-center justify-center space-x-2"
                    >
                      <span>🎯</span>
                      <span>알고 있었어요</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default EnhancedFlashcardStudy