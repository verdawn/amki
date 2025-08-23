import { useState } from 'react'
import WordManager from './WordManager'
import EnhancedFlashcardStudy from './EnhancedFlashcardStudy'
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

type ActiveTab = 'welcome' | 'words' | 'decks' | 'study' | 'diagnosis' | 'profile'
type StudyMode = 'enhanced'
type DiagnosisMode = 'menu' | 'analytics' | 'weakness' | 'performance'

const Dashboard: React.FC<DashboardProps> = ({ user, token, onLogout, onUserUpdate }) => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('welcome')
  const [studyMode, setStudyMode] = useState<StudyMode>('enhanced')
  const [diagnosisMode, setDiagnosisMode] = useState<DiagnosisMode>('menu')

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
          <EnhancedFlashcardStudy 
            token={token} 
            onBack={() => setActiveTab('welcome')}
          />
        )}
        {activeTab === 'diagnosis' && (
          <>
            {diagnosisMode === 'menu' && (
              <div className="h-full flex flex-col bg-gray-50">
                {/* Header */}
                <div className="bg-white border-b border-gray-200 p-4 flex-shrink-0">
                  <h1 className="text-lg font-semibold text-black">학습 진단</h1>
                  <p className="text-sm text-gray-600 mt-1">학습 상태를 분석하고 개선 방향을 확인하세요</p>
                </div>

                {/* Diagnosis Options */}
                <div className="flex-1 overflow-y-auto p-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-4xl mx-auto">
                    
                    {/* Learning Analytics */}
                    <div
                      onClick={() => setDiagnosisMode('analytics')}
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
                      onClick={() => setDiagnosisMode('weakness')}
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
                      onClick={() => setDiagnosisMode('performance')}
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
            
            {diagnosisMode === 'analytics' && (
              <div className="h-full flex flex-col">
                <div className="bg-white border-b border-gray-200 p-4 flex-shrink-0">
                  <button
                    onClick={() => setDiagnosisMode('menu')}
                    className="flex items-center space-x-2 text-gray-600 hover:text-gray-800 transition-colors"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
                    </svg>
                    <span>돌아가기</span>
                  </button>
                </div>
                <div className="flex-1 overflow-hidden">
                  <LearningDashboard token={token} />
                </div>
              </div>
            )}
            
            {diagnosisMode === 'weakness' && (
              <div className="h-full flex flex-col">
                <div className="bg-white border-b border-gray-200 p-4 flex-shrink-0">
                  <button
                    onClick={() => setDiagnosisMode('menu')}
                    className="flex items-center space-x-2 text-gray-600 hover:text-gray-800 transition-colors"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
                    </svg>
                    <span>돌아가기</span>
                  </button>
                </div>
                <div className="flex-1 overflow-hidden">
                  <WeaknessAnalysis token={token} />
                </div>
              </div>
            )}
            
            {diagnosisMode === 'performance' && (
              <div className="h-full flex flex-col">
                <div className="bg-white border-b border-gray-200 p-4 flex-shrink-0">
                  <button
                    onClick={() => setDiagnosisMode('menu')}
                    className="flex items-center space-x-2 text-gray-600 hover:text-gray-800 transition-colors"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
                    </svg>
                    <span>돌아가기</span>
                  </button>
                </div>
                <div className="flex-1 overflow-hidden">
                  <PerformanceDashboard token={token} />
                </div>
              </div>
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
            onClick={() => setActiveTab('study')}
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
            onClick={() => {
              setActiveTab('diagnosis')
              setDiagnosisMode('menu')
            }}
            className={`flex-1 py-3 px-1 text-center border-t-2 ${
              activeTab === 'diagnosis'
                ? 'border-black text-black'
                : 'border-transparent text-gray-500'
            }`}
          >
            <div className="text-xs">📊</div>
            <div className="text-xs font-medium mt-1">진단</div>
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