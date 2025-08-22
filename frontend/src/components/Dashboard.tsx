import { useState } from 'react'
import WordManager from './WordManager'
import FlashcardStudy from './FlashcardStudy'
import EnhancedFlashcardStudy from './EnhancedFlashcardStudy'
import CategoryLearning from './CategoryLearning'
import LearningDashboard from './LearningDashboard'
import WeaknessAnalysis from './WeaknessAnalysis'
import PerformanceDashboard from './PerformanceDashboard'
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
type StudyMode = 'menu' | 'flashcards' | 'enhanced' | 'category' | 'analytics' | 'weakness' | 'performance'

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
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-w-6xl mx-auto">
                    
                    {/* Enhanced Flashcard Study */}
                    <div
                      onClick={() => setStudyMode('enhanced')}
                      className="bg-gradient-to-br from-blue-50 to-indigo-50 p-6 rounded-lg border border-blue-200 cursor-pointer hover:border-blue-300 hover:shadow-md transition-all"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="text-3xl">🚀</div>
                        <div className="text-xs bg-blue-500 text-white px-2 py-1 rounded-full">NEW</div>
                      </div>
                      <h3 className="text-lg font-semibold text-black mb-2">Enhanced 복습</h3>
                      <p className="text-sm text-gray-600 mb-4">
                        SM-2 알고리즘 기반의 과학적 스페이스드 리피티션으로 효율적인 학습을 제공합니다.
                      </p>
                      <div className="text-xs text-blue-600 font-medium">시작하기 →</div>
                    </div>

                    {/* Legacy Flashcard Study */}
                    <div
                      onClick={() => setStudyMode('flashcards')}
                      className="bg-white p-6 rounded-lg border border-gray-200 cursor-pointer hover:border-blue-300 hover:shadow-md transition-all"
                    >
                      <div className="text-3xl mb-3">🎯</div>
                      <h3 className="text-lg font-semibold text-black mb-2">기본 복습</h3>
                      <p className="text-sm text-gray-600 mb-4">
                        기존 방식의 복습 학습으로 익숙한 인터페이스를 제공합니다.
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
                        학습 진도와 성과를 분석하고 통계를 확인합니다.
                      </p>
                      <div className="text-xs text-blue-600 font-medium">보기 →</div>
                    </div>

                    {/* Weakness Analysis */}
                    <div
                      onClick={() => setStudyMode('weakness')}
                      className="bg-gradient-to-br from-red-50 to-orange-50 p-6 rounded-lg border border-red-200 cursor-pointer hover:border-red-300 hover:shadow-md transition-all"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="text-3xl">🎯</div>
                        <div className="text-xs bg-red-500 text-white px-2 py-1 rounded-full">AI</div>
                      </div>
                      <h3 className="text-lg font-semibold text-black mb-2">취약점 분석</h3>
                      <p className="text-sm text-gray-600 mb-4">
                        AI 기반 취약점 파악 및 맞춤형 학습 방법을 제안합니다.
                      </p>
                      <div className="text-xs text-red-600 font-medium">분석 시작 →</div>
                    </div>

                    {/* Performance Dashboard */}
                    <div
                      onClick={() => setStudyMode('performance')}
                      className="bg-gradient-to-br from-purple-50 to-pink-50 p-6 rounded-lg border border-purple-200 cursor-pointer hover:border-purple-300 hover:shadow-md transition-all"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="text-3xl">🏆</div>
                        <div className="text-xs bg-purple-500 text-white px-2 py-1 rounded-full">PRO</div>
                      </div>
                      <h3 className="text-lg font-semibold text-black mb-2">성과 대시보드</h3>
                      <p className="text-sm text-gray-600 mb-4">
                        학습 성과를 종합적으로 분석하고 성취 배지를 확인합니다.
                      </p>
                      <div className="text-xs text-purple-600 font-medium">성과 보기 →</div>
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
            
            {studyMode === 'enhanced' && (
              <EnhancedFlashcardStudy 
                token={token} 
                onBack={() => setStudyMode('menu')}
              />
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
            
            {studyMode === 'weakness' && (
              <WeaknessAnalysis 
                token={token}
              />
            )}
            
            {studyMode === 'performance' && (
              <PerformanceDashboard 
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