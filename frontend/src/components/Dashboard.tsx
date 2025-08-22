import { useState } from 'react'
import WordManager from './WordManager'
import FlashcardStudy from './FlashcardStudy'
import CategoryLearning from './CategoryLearning'
import LearningDashboard from './LearningDashboard'
import DeckManager from './DeckManager'
import WelcomePage from './WelcomePage'
import ProfileSettings from './ProfileSettings'

interface User {
  id: number
  username: string
  email: string
}

interface DashboardProps {
  user: User
  token: string
  onLogout: () => void
  onUserUpdate?: (user: User) => void
}

type ActiveTab = 'welcome' | 'words' | 'decks' | 'study' | 'profile'
type StudyMode = 'menu' | 'flashcards' | 'category' | 'analytics'

const Dashboard: React.FC<DashboardProps> = ({ user, token, onLogout, onUserUpdate }) => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('welcome')
  const [studyMode, setStudyMode] = useState<StudyMode>('menu')

  // Show welcome page on first load
  if (activeTab === 'welcome') {
    return (
      <WelcomePage
        user={user}
        token={token}
        onContinue={() => setActiveTab('study')}
      />
    )
  }

  return (
    <div className="h-screen bg-white flex flex-col overflow-hidden">
      {/* Header */}
      <header className="border-b border-gray-200 flex-shrink-0">
        <div className="px-4 py-3">
          <div className="flex justify-between items-center">
            <div className="flex items-center space-x-3">
              <h1 className="text-lg font-bold text-black">AMKI</h1>
              <span className="text-sm text-gray-600 hidden sm:inline">
                안녕하세요, {user.username}님
              </span>
            </div>
            <div className="flex items-center space-x-2">
              <button
                onClick={() => setActiveTab('welcome')}
                className="text-gray-500 hover:text-black p-1"
                title="홈으로"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                </svg>
              </button>
              <button
                onClick={onLogout}
                className="px-2 py-1 border border-gray-300 rounded text-xs hover:bg-gray-50"
              >
                로그아웃
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-hidden">
        {activeTab === 'words' && <WordManager token={token} />}
        {activeTab === 'decks' && <DeckManager token={token} />}
        {activeTab === 'study' && (
          <>
            {studyMode === 'menu' && (
              <div className="h-full flex flex-col bg-gray-50">
                {/* Header */}
                <div className="bg-white border-b border-gray-200 p-4 flex-shrink-0">
                  <h1 className="text-lg font-semibold text-black">학습 모드 선택</h1>
                  <p className="text-sm text-gray-600 mt-1">원하는 학습 방식을 선택하세요</p>
                </div>

                {/* Study Options */}
                <div className="flex-1 overflow-y-auto p-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-4xl mx-auto">
                    
                    {/* Flashcard Study */}
                    <div
                      onClick={() => setStudyMode('flashcards')}
                      className="bg-white p-6 rounded-lg border border-gray-200 cursor-pointer hover:border-blue-300 hover:shadow-md transition-all"
                    >
                      <div className="text-3xl mb-3">🎯</div>
                      <h3 className="text-lg font-semibold text-black mb-2">복습 학습</h3>
                      <p className="text-sm text-gray-600 mb-4">
                        간격 반복 알고리즘을 기반으로 복습이 필요한 단어들을 학습합니다.
                      </p>
                      <div className="text-xs text-blue-600 font-medium">시작하기 →</div>
                    </div>

                    {/* Category Learning */}
                    <div
                      onClick={() => setStudyMode('category')}
                      className="bg-white p-6 rounded-lg border border-gray-200 cursor-pointer hover:border-blue-300 hover:shadow-md transition-all"
                    >
                      <div className="text-3xl mb-3">📚</div>
                      <h3 className="text-lg font-semibold text-black mb-2">카테고리별 학습</h3>
                      <p className="text-sm text-gray-600 mb-4">
                        특정 카테고리에 집중해서 단어를 체계적으로 학습합니다.
                      </p>
                      <div className="text-xs text-blue-600 font-medium">시작하기 →</div>
                    </div>

                    {/* Learning Analytics */}
                    <div
                      onClick={() => setStudyMode('analytics')}
                      className="bg-white p-6 rounded-lg border border-gray-200 cursor-pointer hover:border-blue-300 hover:shadow-md transition-all"
                    >
                      <div className="text-3xl mb-3">📊</div>
                      <h3 className="text-lg font-semibold text-black mb-2">학습 분석</h3>
                      <p className="text-sm text-gray-600 mb-4">
                        학습 진도와 성과를 분석하고 취약점을 파악합니다.
                      </p>
                      <div className="text-xs text-blue-600 font-medium">보기 →</div>
                    </div>

                    {/* Quick Stats */}
                    <div className="bg-white p-6 rounded-lg border border-gray-200">
                      <div className="text-3xl mb-3">⚡</div>
                      <h3 className="text-lg font-semibold text-black mb-2">빠른 통계</h3>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-gray-600">학습한 단어:</span>
                          <span className="font-medium text-black">-</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">완전 습득:</span>
                          <span className="font-medium text-green-600">-</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">복습 필요:</span>
                          <span className="font-medium text-orange-600">-</span>
                        </div>
                      </div>
                    </div>

                  </div>
                </div>
              </div>
            )}
            
            {studyMode === 'flashcards' && (
              <FlashcardStudy 
                token={token} 
                onBack={() => setStudyMode('menu')} 
              />
            )}
            
            {studyMode === 'category' && (
              <CategoryLearning 
                token={token} 
                onBack={() => setStudyMode('menu')}
              />
            )}
            
            {studyMode === 'analytics' && (
              <LearningDashboard 
                token={token} 
              />
            )}
          </>
        )}
        {activeTab === 'profile' && (
          <ProfileSettings 
            user={user}
            token={token} 
            onUserUpdate={onUserUpdate || (() => {})}
          />
        )}
      </main>

      {/* Bottom Navigation */}
      <nav className="border-t border-gray-200 bg-white flex-shrink-0">
        <div className="flex">
          <button
            onClick={() => {
              setActiveTab('study')
              setStudyMode('menu')
            }}
            className={`flex-1 py-3 px-1 text-center border-t-2 ${
              activeTab === 'study'
                ? 'border-black text-black'
                : 'border-transparent text-gray-500'
            }`}
          >
            <div className="text-xs">🎯</div>
            <div className="text-xs font-medium mt-1">학습</div>
          </button>
          <button
            onClick={() => setActiveTab('words')}
            className={`flex-1 py-3 px-1 text-center border-t-2 ${
              activeTab === 'words'
                ? 'border-black text-black'
                : 'border-transparent text-gray-500'
            }`}
          >
            <div className="text-xs">📝</div>
            <div className="text-xs font-medium mt-1">단어</div>
          </button>
          <button
            onClick={() => setActiveTab('decks')}
            className={`flex-1 py-3 px-1 text-center border-t-2 ${
              activeTab === 'decks'
                ? 'border-black text-black'
                : 'border-transparent text-gray-500'
            }`}
          >
            <div className="text-xs">📚</div>
            <div className="text-xs font-medium mt-1">덱</div>
          </button>
          <button
            onClick={() => setActiveTab('profile')}
            className={`flex-1 py-3 px-1 text-center border-t-2 ${
              activeTab === 'profile'
                ? 'border-black text-black'
                : 'border-transparent text-gray-500'
            }`}
          >
            <div className="text-xs">⚙️</div>
            <div className="text-xs font-medium mt-1">설정</div>
          </button>
        </div>
      </nav>
    </div>
  )
}

export default Dashboard