import React, { useState, useEffect, useCallback } from 'react'
import { apiClient } from '../services/api'

interface Deck {
  id: number
  name: string
  description?: string
  word_count?: number
}

interface StudyWord {
  id: number
  word: string
  meaning: string
  definition?: string
  pronunciation?: string
  examples?: Array<{ example: string; translation: string }>
  difficulty_level?: number
}

interface StudySettings {
  extraStudyPercentage: number
  extraStudyDays: number
  defaultDailyTarget: number
  defaultLanguageMode: 'korean' | 'english'
}

interface StudySessionProps {
  token: string
}

const StudySession: React.FC<StudySessionProps> = ({ token }) => {
  // 현재 설정 (상단 바에서 변경 가능)
  const [languageMode, setLanguageMode] = useState<'korean' | 'english'>('korean')
  const [dailyTarget, setDailyTarget] = useState(100)
  const [selectedDeckIds, setSelectedDeckIds] = useState<number[]>([])
  const [isDeckListExpanded, setIsDeckListExpanded] = useState(false)
  
  // 저장된 설정
  const [savedSettings, setSavedSettings] = useState<StudySettings>({
    extraStudyPercentage: 20,
    extraStudyDays: 3,
    defaultDailyTarget: 100,
    defaultLanguageMode: 'korean'
  })
  
  // 덱 및 학습 데이터
  const [availableDecks, setAvailableDecks] = useState<Deck[]>([])
  const [studyWords, setStudyWords] = useState<StudyWord[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [showAnswer, setShowAnswer] = useState(false)
  const [loading, setLoading] = useState(false)
  
  // 학습 진행 상태
  const [studiedCount, setStudiedCount] = useState(0)
  const [isExtraStudy, setIsExtraStudy] = useState(false)
  const [noMoreCards, setNoMoreCards] = useState(false)
  const [studyStarted, setStudyStarted] = useState(false)

  /**
   * 저장된 설정 불러오기
   */
  const loadSavedSettings = () => {
    try {
      const saved = localStorage.getItem('amki_study_settings')
      if (saved) {
        const settings = JSON.parse(saved)
        setSavedSettings(settings)
        setLanguageMode(settings.defaultLanguageMode)
        setDailyTarget(settings.defaultDailyTarget)
        // 저장된 선택 덱 불러오기
        const savedSelectedDecks = localStorage.getItem('amki_selected_decks')
        if (savedSelectedDecks) {
          setSelectedDeckIds(JSON.parse(savedSelectedDecks))
        }
      }
    } catch (error) {
      console.error('Failed to load saved settings:', error)
    }
  }

  /**
   * 사용 가능한 덱 목록 조회
   */
  const fetchAvailableDecks = useCallback(async () => {
    try {
      console.log('덱 목록 조회 시작, token:', token ? 'present' : 'missing')
      setLoading(true)
      const response = await apiClient.get<Deck[]>('/api/decks', undefined, { token })
      console.log('덱 목록 조회 성공:', response?.length || 0, '개 덱')
      setAvailableDecks(response || [])
      // 첫 번째 로드 시 모든 덱을 기본 선택
      if (selectedDeckIds.length === 0 && response && response.length > 0) {
        const allDeckIds = response.map(deck => deck.id)
        setSelectedDeckIds(allDeckIds)
        localStorage.setItem('amki_selected_decks', JSON.stringify(allDeckIds))
      }
    } catch (error) {
      console.error('덱 목록 조회 실패:', error)
    } finally {
      setLoading(false)
    }
  }, [token])

  /**
   * 학습 세션 시작 (모든 덱 자동 선택)
   */
  const startStudySession = useCallback(async () => {
    if (availableDecks.length === 0) {
      console.log('덱이 아직 로드되지 않았습니다.')
      return // 덱이 로드되지 않았으면 대기
    }

    try {
      setLoading(true)
      setNoMoreCards(false)
      
      // 선택된 덱 ID만 사용
      const activeDeckIds = selectedDeckIds.length > 0 ? selectedDeckIds : availableDecks.map(deck => deck.id)
      console.log('선택된 덱:', activeDeckIds)
      
      // API 호출로 학습 카드 조회
      const params = {
        decks: activeDeckIds.join(','),
        limit: dailyTarget,
        mode: languageMode,
        extra_percentage: savedSettings.extraStudyPercentage,
        extra_days: savedSettings.extraStudyDays
      }

      console.log('API 요청 파라미터:', params)

      const response = await apiClient.get<{
        words: StudyWord[]
        is_extra_study: boolean
        message?: string
      }>('/api/study/session', params, { token })
      
      console.log('API 응답:', response)
      
      if (response.words && response.words.length > 0) {
        setStudyWords(response.words)
        setIsExtraStudy(response.is_extra_study || false)
        setCurrentIndex(0)
        setShowAnswer(false)
        setStudiedCount(0)
        setNoMoreCards(false)
        setStudyStarted(true)
        console.log('학습 세션 시작 성공:', response.words.length, '개 단어')
      } else {
        console.log('학습할 단어가 없습니다')
        setNoMoreCards(true)
        setStudyStarted(true)
        setStudyWords([])
      }
      
    } catch (error) {
      console.error('학습 세션 시작 실패:', error)
      setNoMoreCards(true)
      setStudyStarted(true)
      setStudyWords([])
    } finally {
      setLoading(false)
    }
  }, [availableDecks, selectedDeckIds, dailyTarget, languageMode, savedSettings, token])

  /**
   * 답안 제출 및 다음 카드로 이동
   */
  const handleAnswer = async (isCorrect: boolean) => {
    const currentWord = studyWords[currentIndex]
    
    try {
      // 답안 결과를 백엔드에 전송
      await apiClient.post('/api/study/answer', {
        word_id: currentWord.id,
        is_correct: isCorrect,
        study_mode: languageMode
      }, { token })
      
      setStudiedCount(prev => prev + 1)
      
      // 다음 카드로 이동
      if (currentIndex + 1 < studyWords.length) {
        setCurrentIndex(currentIndex + 1)
        setShowAnswer(false)
      } else {
        // 학습 완료
        alert(`학습 완료! ${studiedCount + 1}개 카드를 학습했습니다.`)
        startStudySession() // 새로운 학습 세션 시작
      }
    } catch (error) {
      console.error('답안 제출 실패:', error)
    }
  }

  /**
   * 덱 선택/해제 토글
   */
  const toggleDeckSelection = (deckId: number) => {
    setSelectedDeckIds(prev => {
      const newSelection = prev.includes(deckId)
        ? prev.filter(id => id !== deckId)
        : [...prev, deckId]
      
      localStorage.setItem('amki_selected_decks', JSON.stringify(newSelection))
      return newSelection
    })
  }

  /**
   * 학습 세션 재시작
   */
  const resetSession = () => {
    startStudySession()
  }

  // 컴포넌트 마운트 시 초기 설정 로드
  useEffect(() => {
    console.log('StudySession 컴포넌트 마운트됨, token:', token ? 'present' : 'missing')
    loadSavedSettings()
    if (token) {
      fetchAvailableDecks()
    }
  }, [])

  // token이 변경될 때 덱 다시 로드
  useEffect(() => {
    if (token && availableDecks.length === 0) {
      console.log('token 변경 감지, 덱 다시 로드')
      fetchAvailableDecks()
    }
  }, [token])

  // 덱 로드 완료 후 학습 시작
  useEffect(() => {
    console.log('덱 로드 상태 체크:', {
      availableDecksCount: availableDecks.length,
      studyStarted,
      token: token ? 'present' : 'missing'
    })
    if (availableDecks.length > 0 && !studyStarted) {
      console.log('학습 시작 조건 만족, startStudySession 호출')
      startStudySession()
    }
  }, [availableDecks, studyStarted, startStudySession])

  // 덱 선택 변경 시 재시작
  useEffect(() => {
    if (studyStarted && availableDecks.length > 0 && selectedDeckIds.length > 0) {
      console.log('덱 선택 변경 감지, 학습 세션 재시작:', selectedDeckIds)
      startStudySession()
    }
  }, [selectedDeckIds, studyStarted, availableDecks, startStudySession])

  // 설정 변경 시 재시작
  useEffect(() => {
    if (studyStarted && availableDecks.length > 0) {
      startStudySession()
    }
  }, [languageMode, dailyTarget, studyStarted, availableDecks, startStudySession])

  // 로딩 상태
  if (loading) {
    return (
      <div className="h-full flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <div className="text-gray-600">로딩 중...</div>
        </div>
      </div>
    )
  }

  // 학습할 카드가 없는 경우
  if (noMoreCards) {
    return (
      <div className="h-full flex flex-col bg-gray-50 overflow-hidden">
        {/* 상단 설정 바 */}
        <div className="bg-white border-b border-gray-200 px-6 py-4 flex-shrink-0">
          <div className="flex items-center space-x-4 mb-3">
            <select
              value={languageMode}
              onChange={(e) => setLanguageMode(e.target.value as 'korean' | 'english')}
              className="px-3 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="korean">한국어 모드</option>
              <option value="english">English 모드</option>
            </select>
            <select
              value={dailyTarget}
              onChange={(e) => setDailyTarget(parseInt(e.target.value))}
              className="px-3 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value={10}>10개</option>
              <option value={20}>20개</option>
              <option value={30}>30개</option>
              <option value={50}>50개</option>
              <option value={100}>100개</option>
            </select>
          </div>
          
          {/* 덱 선택 표시 및 확장/축소 */}
          <button
            onClick={() => setIsDeckListExpanded(!isDeckListExpanded)}
            className="flex items-center justify-between w-full p-2 bg-gray-50 rounded border hover:bg-gray-100 transition-colors"
          >
            <span className="text-sm text-gray-700">
              선택된 덱: {selectedDeckIds.length}개 / {availableDecks.length}개
            </span>
            <svg 
              className={`w-4 h-4 transition-transform ${isDeckListExpanded ? 'rotate-180' : ''}`}
              fill="none" 
              stroke="currentColor" 
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          
          {/* 확장된 덱 리스트 */}
          {isDeckListExpanded && (
            <div className="mt-3 p-3 bg-gray-50 rounded border">
              <div className="grid grid-cols-2 gap-2">
                {availableDecks.map(deck => (
                  <button
                    key={deck.id}
                    onClick={() => toggleDeckSelection(deck.id)}
                    className={`px-3 py-2 text-sm rounded border transition-colors text-left ${
                      selectedDeckIds.includes(deck.id)
                        ? 'bg-blue-100 border-blue-300 text-blue-700'
                        : 'bg-white border-gray-300 text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    <div className="font-medium">{deck.name}</div>
                    <div className="text-xs text-gray-500">{deck.word_count || 0}개 단어</div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex-1 flex items-center justify-center p-6">
          <div className="text-center max-w-md">
            <div className="text-6xl mb-4">📚</div>
            <h2 className="text-xl font-semibold text-gray-800 mb-2">
              학습할 카드가 없습니다
            </h2>
            <p className="text-gray-600 mb-6">
              {savedSettings.extraStudyDays}일 이내에 복습할 카드가 없습니다.
              새로운 단어를 추가하거나 설정을 변경해보세요.
            </p>
            <button
              onClick={resetSession}
              className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              다시 시도
            </button>
          </div>
        </div>
      </div>
    )
  }

  // 아직 학습 데이터가 없거나 현재 단어가 없는 경우
  if (!studyStarted || studyWords.length === 0 || !studyWords[currentIndex]) {
    return (
      <div className="h-full flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <div className="text-gray-600">{loading ? '학습 준비 중...' : '학습 데이터 로딩 중...'}</div>
        </div>
      </div>
    )
  }

  // 학습 카드 렌더링
  const currentWord = studyWords[currentIndex]
  const progress = ((currentIndex + 1) / studyWords.length) * 100

  return (
    <div className="h-full flex flex-col bg-gray-50 overflow-hidden">
      {/* 상단 설정 및 진행률 바 */}
      <div className="bg-white border-b border-gray-200 px-6 py-4 flex-shrink-0">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center space-x-4">
            <select
              value={languageMode}
              onChange={(e) => setLanguageMode(e.target.value as 'korean' | 'english')}
              className="px-3 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="korean">한국어 모드</option>
              <option value="english">English 모드</option>
            </select>
            <select
              value={dailyTarget}
              onChange={(e) => setDailyTarget(parseInt(e.target.value))}
              className="px-3 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value={10}>10개</option>
              <option value={20}>20개</option>
              <option value={30}>30개</option>
              <option value={50}>50개</option>
              <option value={100}>100개</option>
            </select>
          </div>
          <div className="text-sm text-gray-600">
            {currentIndex + 1} / {studyWords.length}
            {isExtraStudy && <span className="ml-2 text-blue-600 font-medium">(추가 학습)</span>}
          </div>
        </div>
        
        {/* 덱 선택 표시 및 확장/축소 */}
        <button
          onClick={() => setIsDeckListExpanded(!isDeckListExpanded)}
          className="flex items-center justify-between w-full p-2 bg-gray-50 rounded border hover:bg-gray-100 transition-colors mb-3"
        >
          <span className="text-sm text-gray-700">
            선택된 덱: {selectedDeckIds.length}개 / {availableDecks.length}개
          </span>
          <svg 
            className={`w-4 h-4 transition-transform ${isDeckListExpanded ? 'rotate-180' : ''}`}
            fill="none" 
            stroke="currentColor" 
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>
        
        {/* 확장된 덱 리스트 */}
        {isDeckListExpanded && (
          <div className="mb-3 p-3 bg-gray-50 rounded border">
            <div className="grid grid-cols-2 gap-2">
              {availableDecks.map(deck => (
                <button
                  key={deck.id}
                  onClick={() => toggleDeckSelection(deck.id)}
                  className={`px-3 py-2 text-sm rounded border transition-colors text-left ${
                    selectedDeckIds.includes(deck.id)
                      ? 'bg-blue-100 border-blue-300 text-blue-700'
                      : 'bg-white border-gray-300 text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  <div className="font-medium">{deck.name}</div>
                  <div className="text-xs text-gray-500">{deck.word_count || 0}개 단어</div>
                </button>
              ))}
            </div>
          </div>
        )}
        
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div 
            className="bg-blue-600 h-2 rounded-full transition-all duration-300"
            style={{ width: `${progress}%` }}
          ></div>
        </div>
      </div>

      {/* 학습 카드 */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-2xl">
          <div className="bg-white rounded-2xl shadow-lg border border-gray-200 min-h-[400px] flex flex-col">
            {/* 카드 내용 */}
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              {/* 앞면: 영어 단어 */}
              <div className="mb-8">
                <h2 className="text-4xl font-bold text-gray-800 mb-4">
                  {currentWord.word}
                </h2>
                {currentWord.pronunciation && (
                  <p className="text-lg text-gray-500">
                    [{currentWord.pronunciation}]
                  </p>
                )}
              </div>

              {/* 뒷면: 의미/정의 */}
              {showAnswer && (
                <div className="w-full space-y-6">
                  <div className="border-t border-gray-200 pt-6">
                    {languageMode === 'korean' ? (
                      <div>
                        <h3 className="text-xl font-semibold text-gray-800 mb-3">한국어 뜻</h3>
                        <p className="text-lg text-gray-700">{currentWord.meaning}</p>
                      </div>
                    ) : (
                      <div>
                        <h3 className="text-xl font-semibold text-gray-800 mb-3">English Definition</h3>
                        <p className="text-lg text-gray-700">{currentWord.definition}</p>
                      </div>
                    )}
                  </div>

                  {/* 예문 */}
                  {currentWord.examples && currentWord.examples.length > 0 && (
                    <div className="border-t border-gray-200 pt-6">
                      <h3 className="text-sm font-semibold text-gray-600 mb-3">예문</h3>
                      <div className="space-y-2">
                        {currentWord.examples.slice(0, 2).map((example, idx) => (
                          <div key={idx} className="text-sm text-gray-600">
                            <p className="font-medium">{example.example}</p>
                            <p className="text-gray-500">{example.translation}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 카드 하단 버튼 */}
            <div className="border-t border-gray-200 p-6">
              {!showAnswer ? (
                <button
                  onClick={() => setShowAnswer(true)}
                  className="w-full py-4 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors"
                >
                  정답 보기
                </button>
              ) : (
                <div className="flex gap-4">
                  <button
                    onClick={() => handleAnswer(false)}
                    className="flex-1 py-4 bg-red-500 text-white rounded-lg font-semibold hover:bg-red-600 transition-colors"
                  >
                    틀렸음
                  </button>
                  <button
                    onClick={() => handleAnswer(true)}
                    className="flex-1 py-4 bg-green-500 text-white rounded-lg font-semibold hover:bg-green-600 transition-colors"
                  >
                    맞았음
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default StudySession