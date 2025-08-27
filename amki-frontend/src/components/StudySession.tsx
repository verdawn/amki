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
  korean_def: string
  english_def: string
  pronunciation?: string
  etymology?: string
  synonyms?: any[]
  antonyms?: any[]
  derivatives?: any[]
  examples?: Array<{ example: string; translation: string }>
  difficulty_level?: number
  user_progress?: any
}

interface StudySettings {
  extraStudyPercentage: number
  extraStudyDays: number
  defaultNewCardsLimit: number
  defaultReviewCardsLimit: number
  defaultLanguageMode: 'korean' | 'english'
}

interface StudySessionProps {
  token: string
}

const StudySession: React.FC<StudySessionProps> = ({ token }) => {
  // 현재 설정 (상단 바에서 변경 가능)
  const [languageMode, setLanguageMode] = useState<'korean' | 'english'>('korean')
  const [newCardsLimit, setNewCardsLimit] = useState(20)
  const [reviewCardsLimit, setReviewCardsLimit] = useState(50)
  const [selectedDeckIds, setSelectedDeckIds] = useState<number[]>([])
  const [isDeckListExpanded, setIsDeckListExpanded] = useState(false)
  
  // 저장된 설정
  const [savedSettings, setSavedSettings] = useState<StudySettings>({
    extraStudyPercentage: 20,
    extraStudyDays: 3,
    defaultNewCardsLimit: 20,
    defaultReviewCardsLimit: 50,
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
  const [noMoreCards, setNoMoreCards] = useState(false)
  const [studyStarted, setStudyStarted] = useState(false)
  
  
  // 남은 카드 수 추적
  const [remainingNewCards, setRemainingNewCards] = useState(0)
  const [remainingReviewCards, setRemainingReviewCards] = useState(0)
  const [remainingShortTermCards, setRemainingShortTermCards] = useState(0)

  /**
   * 현재 카드의 타입 판단
   */
  const getCurrentCardType = (index: number) => {
    if (index >= studyWords.length) return null
    
    const word = studyWords[index]
    const now = new Date()
    const oneDayFromNow = new Date(now.getTime() + 24 * 60 * 60 * 1000)
    
    // 새카드: user_progress가 없거나 review_count가 0인 경우
    if (!word.user_progress || word.user_progress.review_count === 0) {
      return 'new'
    }
    
    // 단기복습카드: 다음 복습이 현재 시간 이후 24시간 이내인 경우
    if (word.user_progress.next_review) {
      const nextReview = new Date(word.user_progress.next_review)
      if (nextReview > now && nextReview <= oneDayFromNow) {
        return 'short-term'
      }
    }
    
    // 일반 복습카드: 그 외 모든 경우
    return 'review'
  }

  /**
   * 남은 카드 수 업데이트
   */
  const updateRemainingCards = () => {
    let newCount = 0
    let reviewCount = 0
    let shortTermCount = 0
    
    // 현재 인덱스부터 끝까지의 카드를 계산
    for (let i = currentIndex; i < studyWords.length; i++) {
      const cardType = getCurrentCardType(i)
      if (cardType === 'new') newCount++
      else if (cardType === 'review') reviewCount++
      else if (cardType === 'short-term') shortTermCount++
    }
    
    setRemainingNewCards(newCount)
    setRemainingReviewCards(reviewCount)
    setRemainingShortTermCards(shortTermCount)
  }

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
        setNewCardsLimit(settings.defaultNewCardsLimit || 20)
        setReviewCardsLimit(settings.defaultReviewCardsLimit || 50)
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
        limit: newCardsLimit + reviewCardsLimit,
        new_cards_limit: newCardsLimit,
        review_cards_limit: reviewCardsLimit,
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
      console.log('첫 번째 단어 상세:', response.words?.[0])
      
      if (response.words && response.words.length > 0) {
        setStudyWords(response.words)
        setCurrentIndex(0)
        setShowAnswer(false)
        setStudiedCount(0)
        setNoMoreCards(false)
        setStudyStarted(true)
        
        // 초기 남은 카드 수 계산
        let newCount = 0
        let reviewCount = 0
        let shortTermCount = 0
        
        const now = new Date()
        const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000)
        
        response.words.forEach((word) => {
          if (!word.user_progress || word.user_progress.review_count === 0) {
            newCount++
          } else if (word.user_progress.next_review && 
                     new Date(word.user_progress.next_review) >= oneDayAgo && 
                     new Date(word.user_progress.next_review) <= now) {
            shortTermCount++
          } else {
            reviewCount++
          }
        })
        
        setRemainingNewCards(newCount)
        setRemainingReviewCards(reviewCount)
        setRemainingShortTermCards(shortTermCount)
        
        console.log('학습 세션 시작 성공:', response.words.length, '개 단어')
        console.log('단어들의 동의어/반의어 정보:')
        response.words.forEach((word, idx) => {
          console.log(`단어 ${idx + 1} (${word.word}):`, {
            synonyms: word.synonyms,
            antonyms: word.antonyms,
            derivatives: word.derivatives,
            etymology: word.etymology
          })
        })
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
  }, [availableDecks, selectedDeckIds, newCardsLimit, reviewCardsLimit, languageMode, savedSettings, token])

  /**
   * 답안 제출 및 다음 카드로 이동
   */
  const handleAnswer = async (difficulty: 'unknown' | 'hard' | 'normal' | 'easy', customInterval?: number) => {
    const currentWord = studyWords[currentIndex]
    
    try {
      // 답안 결과를 백엔드에 전송
      const response = await apiClient.post('/api/study/answer', {
        word_id: currentWord.id,
        difficulty: difficulty,
        study_mode: languageMode,
        schedule_interval: customInterval || 0
      }, { token })
      
      console.log('답안 제출 응답:', response)
      
      setStudiedCount(prev => prev + 1)
      
      // 답변 제출 후 즉시 학습 세션을 다시 불러와서 단기복습카드 업데이트
      await startStudySession()
      
      // 새로고침된 카드 목록에서 현재 인덱스 조정
      setCurrentIndex(0)
      setShowAnswer(false)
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
  }, [languageMode, newCardsLimit, reviewCardsLimit, studyStarted, availableDecks, startStudySession])

  // 현재 인덱스 변경 시 남은 카드 수 업데이트
  useEffect(() => {
    updateRemainingCards()
  }, [currentIndex, studyWords])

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
          <div className="flex items-center space-x-2 mb-3 flex-wrap">
            <select
              value={languageMode}
              onChange={(e) => setLanguageMode(e.target.value as 'korean' | 'english')}
              className="px-3 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="korean">한국어 모드</option>
              <option value="english">English 모드</option>
            </select>
            <select
              value={newCardsLimit}
              onChange={(e) => setNewCardsLimit(parseInt(e.target.value))}
              className="px-3 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value={5}>새카드 5개</option>
              <option value={10}>새카드 10개</option>
              <option value={15}>새카드 15개</option>
              <option value={20}>새카드 20개</option>
              <option value={30}>새카드 30개</option>
            </select>
            <select
              value={reviewCardsLimit}
              onChange={(e) => setReviewCardsLimit(parseInt(e.target.value))}
              className="px-3 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value={20}>복습 20개</option>
              <option value={30}>복습 30개</option>
              <option value={50}>복습 50개</option>
              <option value={70}>복습 70개</option>
              <option value={100}>복습 100개</option>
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
  
  // 디버깅: 현재 단어 구조 확인
  console.log('현재 단어 객체:', currentWord)
  console.log('동의어:', currentWord?.synonyms)
  console.log('반의어:', currentWord?.antonyms)
  console.log('파생어:', currentWord?.derivatives)

  return (
    <div className="h-full flex flex-col bg-gray-50 overflow-hidden">
      {/* 상단 설정 및 진행률 바 */}
      <div className="bg-white border-b border-gray-200 px-6 py-4 flex-shrink-0">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center space-x-2 flex-wrap">
            <select
              value={languageMode}
              onChange={(e) => setLanguageMode(e.target.value as 'korean' | 'english')}
              className="px-3 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="korean">한국어 모드</option>
              <option value="english">English 모드</option>
            </select>
            <select
              value={newCardsLimit}
              onChange={(e) => setNewCardsLimit(parseInt(e.target.value))}
              className="px-3 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value={5}>새카드 5개</option>
              <option value={10}>새카드 10개</option>
              <option value={15}>새카드 15개</option>
              <option value={20}>새카드 20개</option>
              <option value={30}>새카드 30개</option>
            </select>
            <select
              value={reviewCardsLimit}
              onChange={(e) => setReviewCardsLimit(parseInt(e.target.value))}
              className="px-3 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value={20}>복습 20개</option>
              <option value={30}>복습 30개</option>
              <option value={50}>복습 50개</option>
              <option value={70}>복습 70개</option>
              <option value={100}>복습 100개</option>
            </select>
          </div>
          <div className="text-sm text-gray-600 flex items-center space-x-3">
            <div className="flex items-center space-x-2">
              <span className="text-blue-600 font-medium text-sm">
                {remainingNewCards}
              </span>
              <span className="text-green-600 font-medium text-sm">
                {remainingReviewCards}
              </span>
              <span className="text-red-600 font-medium text-sm">
                {remainingShortTermCards}
              </span>
            </div>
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
      <div className="flex-1 flex p-2">
        <div className="w-full max-w-2xl mx-auto">
          <div className="bg-white rounded-2xl shadow-lg border border-gray-200 h-full flex flex-col">
            {/* 카드 내용 */}
            <div className="flex-1 flex flex-col items-center justify-center p-4 text-center">
              {/* 앞면: 영어 단어 */}
              <div className={showAnswer ? "mb-4" : "mb-8"}>
                <h2 className={showAnswer ? "text-2xl font-bold text-gray-800 mb-2" : "text-4xl font-bold text-gray-800 mb-4"}>
                  {currentWord.word}
                </h2>
                {currentWord.pronunciation && (
                  <p className={showAnswer ? "text-sm text-gray-500" : "text-lg text-gray-500"}>
                    [{currentWord.pronunciation}]
                  </p>
                )}
              </div>

              {/* 뒷면: 의미/정의 */}
              {showAnswer && (
                <div className="w-full space-y-2">
                  {/* 기본 의미/정의 */}
                  <div className="border-t border-gray-200 pt-3">
                    {languageMode === 'korean' ? (
                      <p className="text-lg text-gray-700">{currentWord.korean_def}</p>
                    ) : (
                      <p className="text-lg text-gray-700">{currentWord.english_def}</p>
                    )}
                  </div>

                  {/* 어원 */}
                  {currentWord.etymology && (
                    <div className="border-t border-gray-200 pt-2">
                      <h4 className="text-sm font-semibold text-gray-600 mb-1">어원 (Etymology)</h4>
                      <p className="text-sm text-gray-600">{currentWord.etymology}</p>
                    </div>
                  )}

                  {/* 동의어 */}
                  {currentWord.synonyms && Array.isArray(currentWord.synonyms) && currentWord.synonyms.length > 0 && (
                    <div className="border-t border-gray-200 pt-2">
                      <h4 className="text-sm font-semibold text-gray-600 mb-1">동의어 (Synonyms)</h4>
                      <div className="overflow-x-auto">
                        <div className="flex gap-1" style={{minWidth: 'max-content'}}>
                          {currentWord.synonyms.slice(0, 5).map((synonym, idx) => (
                            <span key={idx} className="px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded-full whitespace-nowrap">
                              {typeof synonym === 'string' ? synonym : synonym?.synonym || 'Unknown'}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 반의어 */}
                  {currentWord.antonyms && Array.isArray(currentWord.antonyms) && currentWord.antonyms.length > 0 && (
                    <div className="border-t border-gray-200 pt-2">
                      <h4 className="text-sm font-semibold text-gray-600 mb-1">반의어 (Antonyms)</h4>
                      <div className="overflow-x-auto">
                        <div className="flex gap-1" style={{minWidth: 'max-content'}}>
                          {currentWord.antonyms.slice(0, 5).map((antonym, idx) => (
                            <span key={idx} className="px-2 py-1 bg-red-100 text-red-700 text-xs rounded-full whitespace-nowrap">
                              {typeof antonym === 'string' ? antonym : antonym?.antonym || 'Unknown'}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 파생어 */}
                  {currentWord.derivatives && Array.isArray(currentWord.derivatives) && currentWord.derivatives.length > 0 && (
                    <div className="border-t border-gray-200 pt-2">
                      <h4 className="text-sm font-semibold text-gray-600 mb-1">파생어 (Derivatives)</h4>
                      <div className="overflow-x-auto">
                        <div className="flex gap-1" style={{minWidth: 'max-content'}}>
                          {currentWord.derivatives.slice(0, 5).map((derivative, idx) => (
                            <span key={idx} className="px-2 py-1 bg-green-100 text-green-700 text-xs rounded-full whitespace-nowrap">
                              {typeof derivative === 'string' ? derivative : derivative?.derivative || 'Unknown'}
                              {derivative?.type && typeof derivative !== 'string' && (
                                <span className="ml-1 text-xs opacity-75">({derivative.type})</span>
                              )}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 예문 */}
                  {currentWord.examples && currentWord.examples.length > 0 && (
                    <div className="border-t border-gray-200 pt-2">
                      <h4 className="text-sm font-semibold text-gray-600 mb-2">예문 (Examples)</h4>
                      <div className="space-y-2">
                        {currentWord.examples.slice(0, 2).map((example, idx) => (
                          <div key={idx} className="text-sm text-gray-600 bg-gray-50 p-2 rounded">
                            <p className="font-medium text-gray-800">{example.example}</p>
                            <p className="text-gray-600 mt-1">{example.translation}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 카드 하단 버튼 */}
            <div className="border-t border-gray-200 p-3">
              {!showAnswer ? (
                <button
                  onClick={() => setShowAnswer(true)}
                  className="w-full py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors"
                >
                  정답 보기
                </button>
              ) : (
                <div className="space-y-2">
                  {/* 신규 카드인지 확인 */}
                  {(!currentWord.user_progress || currentWord.user_progress.review_count === 0) ? (
                    // 신규 카드 - 모름 옵션 없음, 3개 옵션만
                    <div className="grid grid-cols-3 gap-1">
                      <button
                        onClick={() => handleAnswer('hard')}
                        className="py-1.5 bg-orange-500 text-white rounded text-sm hover:bg-orange-600 transition-colors"
                      >
                        어려움 (1분)
                      </button>
                      <button
                        onClick={() => handleAnswer('normal')}
                        className="py-1.5 bg-blue-500 text-white rounded text-sm hover:bg-blue-600 transition-colors"
                      >
                        보통 (10분)
                      </button>
                      <button
                        onClick={() => handleAnswer('easy')}
                        className="py-1.5 bg-green-500 text-white rounded text-sm hover:bg-green-600 transition-colors"
                      >
                        쉬움 (1일)
                      </button>
                    </div>
                  ) : (
                    // 복습 카드 - 모든 옵션 사용 가능
                    <div className="grid grid-cols-4 gap-1">
                      <button
                        onClick={() => handleAnswer('unknown')}
                        className="py-1.5 bg-red-500 text-white rounded text-sm hover:bg-red-600 transition-colors"
                      >
                        모름 (1분)
                      </button>
                      <button
                        onClick={() => handleAnswer('hard')}
                        className="py-1.5 bg-orange-500 text-white rounded text-sm hover:bg-orange-600 transition-colors"
                      >
                        어려움 (5분)
                      </button>
                      <button
                        onClick={() => handleAnswer('normal')}
                        className="py-1.5 bg-blue-500 text-white rounded text-sm hover:bg-blue-600 transition-colors"
                      >
                        보통 (1일)
                      </button>
                      <button
                        onClick={() => handleAnswer('easy')}
                        className="py-1.5 bg-green-500 text-white rounded text-sm hover:bg-green-600 transition-colors"
                      >
                        쉬움 (3일)
                      </button>
                    </div>
                  )}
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