import { useState } from 'react'
import WordManager from './WordManager'
import FlashcardStudy from './FlashcardStudy'
import DeckManager from './DeckManager'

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

type ActiveTab = 'words' | 'decks' | 'study'

const Dashboard: React.FC<DashboardProps> = ({ user, token, onLogout }) => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('words')

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center py-4 sm:py-6 space-y-3 sm:space-y-0">
            <div className="flex flex-col sm:flex-row sm:items-center">
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">AMKI</h1>
              <span className="mt-1 sm:mt-0 sm:ml-4 text-sm sm:text-base text-gray-600">Welcome, {user.username}!</span>
            </div>
            <button
              onClick={onLogout}
              className="bg-red-600 hover:bg-red-700 text-white px-4 py-3 sm:py-2 rounded-md text-sm font-medium min-h-[44px] sm:min-h-0 self-start sm:self-auto"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Navigation */}
      <nav className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex space-x-4 sm:space-x-8">
            <button
              onClick={() => setActiveTab('words')}
              className={`py-3 sm:py-4 px-2 sm:px-1 border-b-2 font-medium text-sm min-h-[44px] sm:min-h-0 flex items-center ${
                activeTab === 'words'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Words
            </button>
            <button
              onClick={() => setActiveTab('decks')}
              className={`py-3 sm:py-4 px-2 sm:px-1 border-b-2 font-medium text-sm min-h-[44px] sm:min-h-0 flex items-center ${
                activeTab === 'decks'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Decks
            </button>
            <button
              onClick={() => setActiveTab('study')}
              className={`py-3 sm:py-4 px-2 sm:px-1 border-b-2 font-medium text-sm min-h-[44px] sm:min-h-0 flex items-center ${
                activeTab === 'study'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Study
            </button>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-0 sm:px-4 lg:px-8 py-4 sm:py-8">
        {activeTab === 'words' && <WordManager token={token} />}
        {activeTab === 'decks' && <DeckManager token={token} />}
        {activeTab === 'study' && (
          <FlashcardStudy 
            token={token} 
            onBack={() => setActiveTab('words')} 
          />
        )}
      </main>
    </div>
  )
}

export default Dashboard