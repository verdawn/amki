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
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="border-b border-gray-200">
        <div className="max-w-6xl mx-auto px-4 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center space-x-4">
              <h1 className="text-xl font-bold text-black">AMKI</h1>
              <span className="text-gray-600">안녕하세요, {user.username}님</span>
            </div>
            <div className="flex items-center space-x-3">
              <button
                onClick={() => setActiveTab('welcome')}
                className="text-gray-500 hover:text-black p-2"
                title="홈으로"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                </svg>
              </button>
              <button
                onClick={onLogout}
                className="px-3 py-1 border border-gray-300 rounded text-sm hover:bg-gray-50"
              >
                로그아웃
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Navigation */}
      <nav className="border-b border-gray-200">
        <div className="max-w-6xl mx-auto px-4">
          <div className="flex space-x-6">
            <button
              onClick={() => setActiveTab('study')}
              className={`py-3 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'study'
                  ? 'border-black text-black'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              학습하기
            </button>
            <button
              onClick={() => setActiveTab('words')}
              className={`py-3 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'words'
                  ? 'border-black text-black'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              단어 관리
            </button>
            <button
              onClick={() => setActiveTab('decks')}
              className={`py-3 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'decks'
                  ? 'border-black text-black'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              덱 관리
            </button>
            <button
              onClick={() => setActiveTab('profile')}
              className={`py-3 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'profile'
                  ? 'border-black text-black'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              설정
            </button>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 py-6">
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
    </div>
  )
}

export default Dashboard