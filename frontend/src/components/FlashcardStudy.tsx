import { useState, useEffect } from 'react'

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

interface FlashcardStudyProps {
  token: string
  onBack?: () => void
}

const FlashcardStudy: React.FC<FlashcardStudyProps> = ({ token, onBack }) => {
  const [words, setWords] = useState<Word[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [showAnswer, setShowAnswer] = useState(false)
  const [mode, setMode] = useState<'korean' | 'english'>('korean')
  const [loading, setLoading] = useState(false)
  const [sessionStats, setSessionStats] = useState({
    correct: 0,
    incorrect: 0,
    total: 0
  })
  const [nextScheduleInfo, setNextScheduleInfo] = useState<{
    interval_days: number;
    interval_text: string;
    next_review: string;
  } | null>(null)

  useEffect(() => {
    fetchWords()
  }, [])

  const fetchWords = async () => {
    try {
      // Fetch words that are due for study using spaced repetition
      const response = await fetch('http://192.168.0.202:8081/api/words?study=true&limit=20', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      if (response.ok) {
        const data = await response.json()
        setWords(data.filter((word: Word) => word.korean_def || word.english_def))
      }
    } catch (error) {
      console.error('Failed to fetch words:', error)
    }
  }

  const currentWord = words[currentIndex]

  const getNextScheduleInfo = async () => {
    if (!currentWord || !showAnswer) return
    
    try {
      const response = await fetch(`http://192.168.0.202:8081/api/words/${currentWord.id}/schedule-preview`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      if (response.ok) {
        const data = await response.json()
        setNextScheduleInfo({
          interval_days: data.interval_days,
          interval_text: data.interval_text,
          next_review: data.next_review
        })
      }
    } catch (error) {
      console.error('Failed to get schedule info:', error)
    }
  }

  // Get schedule info when answer is shown
  useEffect(() => {
    if (showAnswer && currentWord) {
      getNextScheduleInfo()
    } else {
      setNextScheduleInfo(null)
    }
  }, [showAnswer, currentWord])

  const handleAnswer = async (correct: boolean) => {
    if (!currentWord) return

    setLoading(true)
    
    try {
      await fetch(`http://192.168.0.202:8081/api/words/${currentWord.id}/progress`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ correct })
      })

      setSessionStats(prev => ({
        ...prev,
        [correct ? 'correct' : 'incorrect']: prev[correct ? 'correct' : 'incorrect'] + 1,
        total: prev.total + 1
      }))

      if (correct) {
        // Remove correctly answered words from the current session
        const newWords = words.filter((_, index) => index !== currentIndex)
        setWords(newWords)
        
        // Adjust current index if needed
        if (currentIndex >= newWords.length) {
          setCurrentIndex(0)
        }
      } else {
        // For incorrect answers, reschedule randomly within the session
        const newWords = [...words]
        const currentWord = newWords[currentIndex]
        
        // Remove from current position
        newWords.splice(currentIndex, 1)
        
        // Insert at a random future position (not immediately next)
        if (newWords.length > 0) {
          const minPosition = Math.min(currentIndex + 2, newWords.length)
          const randomPosition = minPosition + Math.floor(Math.random() * (newWords.length - minPosition + 1))
          newWords.splice(randomPosition, 0, currentWord)
        } else {
          // If no other words, put it back at the end
          newWords.push(currentWord)
        }
        
        setWords(newWords)
        
        // Adjust current index if needed
        if (currentIndex >= newWords.length) {
          setCurrentIndex(0)
        }
      }
      
      setShowAnswer(false)
    } catch (error) {
      console.error('Failed to update progress:', error)
      nextCard()
    } finally {
      setLoading(false)
    }
  }

  const nextCard = () => {
    setShowAnswer(false)
    setCurrentIndex((prevIndex) => (prevIndex + 1) % words.length)
  }

  const resetSession = () => {
    setCurrentIndex(0)
    setShowAnswer(false)
    setSessionStats({ correct: 0, incorrect: 0, total: 0 })
  }

  if (words.length === 0) {
    return (
      <div className="fixed inset-0 bg-gray-50 flex flex-col z-50">
        <div className="bg-white shadow-sm border-b px-4 py-2 flex-shrink-0">
          <button
            onClick={onBack || (() => window.history.back())}
            className="text-blue-600 hover:text-blue-800 text-sm font-medium px-2 py-1 bg-blue-50 rounded min-h-[44px] flex items-center justify-center"
          >
            ← 나가기
          </button>
        </div>
        <div className="flex-1 flex items-center justify-center px-4">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">학습할 단어가 없습니다</h2>
            <p className="text-gray-600 mb-4">더 이상 복습할 단어가 없습니다. 새로운 단어를 추가해보세요!</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 bg-gray-50 flex flex-col overflow-hidden z-50">
      {/* Study Mode Header with back button */}
      <div className="bg-white shadow-sm border-b px-4 py-2 flex-shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <button
              onClick={onBack || (() => window.history.back())}
              className="text-blue-600 hover:text-blue-800 text-sm font-medium px-2 py-1 bg-blue-50 rounded min-h-[44px] flex items-center justify-center"
            >
              ← 나가기
            </button>
            <div className="text-sm text-gray-600">
              {currentIndex + 1} / {words.length}
            </div>
          </div>
          
          <div className="flex items-center space-x-3">
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as 'korean' | 'english')}
              className="text-xs border-gray-300 rounded px-2 py-1 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="korean">한국어</option>
              <option value="english">English</option>
            </select>
            
            <button
              onClick={resetSession}
              className="text-xs text-blue-600 hover:text-blue-800 px-2 py-1"
            >
              Reset
            </button>
          </div>
        </div>
        
        {sessionStats.total > 0 && (
          <div className="flex justify-center space-x-4 text-xs text-gray-500 mt-1">
            <span className="text-green-600">✓ {sessionStats.correct}</span>
            <span className="text-red-600">✗ {sessionStats.incorrect}</span>
            <span className="font-medium">{Math.round((sessionStats.correct / sessionStats.total) * 100)}%</span>
          </div>
        )}
      </div>

      {/* Main Card Area - Full remaining height */}
      <div className="flex-1 flex items-center justify-center p-3 min-h-0">
        <div className="w-full max-w-md h-full flex items-center">
          {currentWord && (
            <div className="bg-white rounded-2xl shadow-xl p-4 w-full flex flex-col h-full max-h-full overflow-hidden">
              {/* Question Word - Highly Emphasized */}
              <div className="text-center flex-1 flex flex-col justify-center min-h-0">
                <div className="mb-6 sm:mb-8">
                  <h3 className="text-3xl sm:text-4xl md:text-5xl font-black text-blue-900 mb-3 tracking-tight leading-tight">
                    {currentWord.word}
                  </h3>
                  {currentWord.pronunciation && (
                    <p className="text-base sm:text-lg text-gray-600 font-medium">
                      /{currentWord.pronunciation}/
                    </p>
                  )}
                </div>

                {/* Answer Section */}
                {showAnswer && (
                  <div className="space-y-3 overflow-y-auto max-h-64">
                    {/* Main Definition - Highly Emphasized */}
                    <div className="bg-blue-50 rounded-xl p-3 border-l-4 border-blue-500">
                      <div className="text-lg sm:text-xl font-bold text-blue-900 leading-snug">
                        {mode === 'korean' ? currentWord.korean_def : currentWord.english_def}
                      </div>
                    </div>

                    {/* Additional Information - Less Prominent */}
                    <div className="space-y-2 text-sm">
                      {currentWord.synonyms.length > 0 && (
                        <div className="bg-green-50 rounded-lg p-2">
                          <span className="font-semibold text-green-800">유사어: </span>
                          <span className="text-green-700">{currentWord.synonyms.map(s => s.synonym).join(', ')}</span>
                        </div>
                      )}

                      {currentWord.antonyms.length > 0 && (
                        <div className="bg-red-50 rounded-lg p-2">
                          <span className="font-semibold text-red-800">반대어: </span>
                          <span className="text-red-700">{currentWord.antonyms.map(a => a.antonym).join(', ')}</span>
                        </div>
                      )}

                      {currentWord.etymology && (
                        <div className="bg-gray-50 rounded-lg p-2">
                          <span className="font-semibold text-gray-800">어원: </span>
                          <span className="text-gray-700">{currentWord.etymology}</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Fixed Bottom Actions */}
      <div className="bg-white border-t px-4 py-3 flex-shrink-0">
        {!showAnswer ? (
          <button
            onClick={() => setShowAnswer(true)}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white py-4 rounded-xl text-lg font-bold shadow-lg"
          >
            답 보기
          </button>
        ) : (
          <div className="grid grid-cols-3 gap-3">
            <button
              onClick={() => handleAnswer(false)}
              disabled={loading}
              className="bg-red-500 hover:bg-red-600 text-white py-3 rounded-xl font-bold disabled:bg-red-300 shadow-lg"
            >
              틀림
            </button>
            <button
              onClick={() => handleAnswer(true)}
              disabled={loading}
              className="bg-green-500 hover:bg-green-600 text-white py-3 rounded-xl font-bold disabled:bg-green-300 shadow-lg flex flex-col items-center justify-center"
            >
              <span>맞음</span>
              {nextScheduleInfo && (
                <span className="text-xs opacity-90 mt-1">
                  다음: {nextScheduleInfo.interval_text} 후
                </span>
              )}
            </button>
            <button
              onClick={nextCard}
              className="bg-gray-500 hover:bg-gray-600 text-white py-3 rounded-xl font-bold shadow-lg"
            >
              건너뛰기
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export default FlashcardStudy