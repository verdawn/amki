import { useState } from 'react'
import WordManager from './WordManager'
import EnhancedFlashcardStudy from './EnhancedFlashcardStudy'
import DeckManager from './DeckManager'
import WelcomePage from './WelcomePage'

interface User {
  id: number
  username: string
  email: string
}

interface DashboardProps {
  user: User
  token: string
  onLogout: () => void
}

type ActiveTab = 'welcome' | 'words' | 'decks' | 'study'

const Dashboard: React.FC<DashboardProps> = ({ user, token, onLogout }) => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('welcome')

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
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center py-4 sm:py-6 space-y-3 sm:space-y-0">
            <div className="flex flex-col sm:flex-row sm:items-center">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center">
                  <span className="text-white font-bold text-sm">A</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
                  AMKI
                </h1>
              </div>
              <span className="mt-1 sm:mt-0 sm:ml-4 text-sm sm:text-base text-gray-600">
                안녕하세요, {user.username}님! 👋
              </span>
            </div>
            <div className="flex items-center space-x-3">
              <button
                onClick={() => setActiveTab('welcome')}
                className="text-gray-500 hover:text-indigo-600 p-2 rounded-lg hover:bg-indigo-50 transition-colors"
                title="홈으로"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                </svg>
              </button>
              <button
                onClick={onLogout}
                className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center space-x-2"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                <span>로그아웃</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Navigation */}
      <nav className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex space-x-1 sm:space-x-4">
            <button
              onClick={() => setActiveTab('study')}
              className={`py-3 sm:py-4 px-4 sm:px-6 border-b-2 font-medium text-sm min-h-[44px] sm:min-h-0 flex items-center space-x-2 transition-colors ${
                activeTab === 'study'
                  ? 'border-indigo-500 text-indigo-600 bg-indigo-50'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 hover:bg-gray-50'
              }`}
            >
              <span className="text-lg">🎯</span>
              <span>학습하기</span>
            </button>
            <button
              onClick={() => setActiveTab('words')}
              className={`py-3 sm:py-4 px-4 sm:px-6 border-b-2 font-medium text-sm min-h-[44px] sm:min-h-0 flex items-center space-x-2 transition-colors ${
                activeTab === 'words'
                  ? 'border-indigo-500 text-indigo-600 bg-indigo-50'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 hover:bg-gray-50'
              }`}
            >
              <span className="text-lg">📝</span>
              <span>단어 관리</span>
            </button>
            <button
              onClick={() => setActiveTab('decks')}
              className={`py-3 sm:py-4 px-4 sm:px-6 border-b-2 font-medium text-sm min-h-[44px] sm:min-h-0 flex items-center space-x-2 transition-colors ${
                activeTab === 'decks'
                  ? 'border-indigo-500 text-indigo-600 bg-indigo-50'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 hover:bg-gray-50'
              }`}
            >
              <span className="text-lg">📚</span>
              <span>덱 관리</span>
            </button>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-0 sm:px-4 lg:px-8 py-4 sm:py-8">
        {activeTab === 'words' && <WordManager token={token} />}
        {activeTab === 'decks' && <DeckManager token={token} />}
        {activeTab === 'study' && (
          <EnhancedFlashcardStudy 
            token={token} 
            onBack={() => setActiveTab('welcome')} 
          />
        )}
      </main>
    </div>
  )
}

export default Dashboard