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
      <div className="h-full flex items-center justify-center p-4">
        <div className="text-center">
          <h2 className="text-lg font-bold text-black mb-2">학습할 단어가 없습니다</h2>
          <p className="text-gray-600 mb-4">더 이상 복습할 단어가 없습니다.</p>
          <button
            onClick={onBack || (() => window.history.back())}
            className="bg-black text-white px-4 py-2 rounded-md text-sm hover:bg-gray-800"
          >
            돌아가기
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 flex-shrink-0">
        <div className="text-sm text-gray-600">
          {currentIndex + 1} / {words.length}
        </div>
        <select
          value={mode}
          onChange={(e) => setMode(e.target.value as 'korean' | 'english')}
          className="text-xs border border-gray-300 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-black"
        >
          <option value="korean">한국어</option>
          <option value="english">English</option>
        </select>
      </div>

      {sessionStats.total > 0 && (
        <div className="flex justify-center space-x-4 text-sm text-gray-600 py-2 bg-gray-50 flex-shrink-0">
          <span className="text-green-600">✓ {sessionStats.correct}</span>
          <span className="text-red-600">✗ {sessionStats.incorrect}</span>
          <span>{Math.round((sessionStats.correct / sessionStats.total) * 100)}%</span>
        </div>
      )}

      {/* Card */}
      <div className="flex-1 flex items-center justify-center p-4 overflow-hidden">
        {currentWord && (
          <div className="w-full max-w-sm">
            <div className="text-center">
              <h3 className="text-3xl font-bold text-black mb-3">
                {currentWord.word}
              </h3>
              {currentWord.pronunciation && (
                <p className="text-gray-600 mb-6">
                  /{currentWord.pronunciation}/
                </p>
              )}

              {showAnswer && (
                <div className="space-y-4">
                  <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                    <div className="text-lg font-medium text-black">
                      {mode === 'korean' ? currentWord.korean_def : currentWord.english_def}
                    </div>
                  </div>

                  <div className="space-y-2 text-sm">
                    {currentWord.synonyms.length > 0 && (
                      <div className="text-left">
                        <span className="font-medium">유사어: </span>
                        <span className="text-gray-600">{currentWord.synonyms.map(s => s.synonym).join(', ')}</span>
                      </div>
                    )}

                    {currentWord.antonyms.length > 0 && (
                      <div className="text-left">
                        <span className="font-medium">반대어: </span>
                        <span className="text-gray-600">{currentWord.antonyms.map(a => a.antonym).join(', ')}</span>
                      </div>
                    )}

                    {currentWord.etymology && (
                      <div className="text-left">
                        <span className="font-medium">어원: </span>
                        <span className="text-gray-600">{currentWord.etymology}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="p-4 flex-shrink-0">
        {!showAnswer ? (
          <button
            onClick={() => setShowAnswer(true)}
            className="w-full bg-black text-white py-4 rounded-lg font-medium hover:bg-gray-800 text-lg"
          >
            답 보기
          </button>
        ) : (
          <div className="grid grid-cols-3 gap-3">
            <button
              onClick={() => handleAnswer(false)}
              disabled={loading}
              className="bg-red-500 text-white py-3 rounded-lg font-medium hover:bg-red-600 disabled:opacity-50"
            >
              틀림
            </button>
            <button
              onClick={() => handleAnswer(true)}
              disabled={loading}
              className="bg-green-500 text-white py-3 rounded-lg font-medium hover:bg-green-600 disabled:opacity-50"
            >
              맞음
            </button>
            <button
              onClick={nextCard}
              className="border border-gray-300 py-3 rounded-lg font-medium hover:bg-gray-50"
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