import { useState } from 'react'
import WordManager from './WordManager'
import FlashcardStudy from './FlashcardStudy'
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

const Dashboard: React.FC<DashboardProps> = ({ user, token, onLogout, onUserUpdate }) => {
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
          <FlashcardStudy 
            token={token} 
            onBack={() => setActiveTab('welcome')} 
          />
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