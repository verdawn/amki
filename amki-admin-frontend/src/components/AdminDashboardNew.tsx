import React, { useState, useEffect } from 'react'
import type { Admin } from '../types'
import UserManagement from './admin/UserManagement'
import WordManagement from './admin/WordManagement'
import DeckManagement from './admin/DeckManagement'

interface AdminDashboardProps {
  admin: Admin
  onLogout: () => void
}

type TabType = 'users' | 'words' | 'decks'

const AdminDashboardNew: React.FC<AdminDashboardProps> = ({ admin, onLogout }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  // URL에서 탭 상태 읽기
  const getTabFromURL = (): TabType => {
    const params = new URLSearchParams(window.location.search)
    const tab = params.get('tab') as TabType
    return ['users', 'words', 'decks'].includes(tab) ? tab : 'users'
  }

  const [activeTab, setActiveTab] = useState<TabType>(getTabFromURL())

  // URL 업데이트 함수
  const updateURL = (tab: TabType) => {
    const url = new URL(window.location.href)
    url.searchParams.set('tab', tab)
    window.history.replaceState({}, '', url.toString())
  }

  // 탭 변경 핸들러
  const handleTabChange = (tab: TabType) => {
    setActiveTab(tab)
    updateURL(tab)
    setSidebarOpen(false)
  }

  // 페이지 로드 시 URL에서 탭 상태 복원
  useEffect(() => {
    const handlePopState = () => {
      setActiveTab(getTabFromURL())
    }
    
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  const tabs: { key: TabType; label: string; icon: string }[] = [
    { key: 'users', label: '사용자 관리', icon: '👥' },
    { key: 'words', label: '단어 관리', icon: '📝' },
    { key: 'decks', label: '덱 관리', icon: '📚' },
  ]

  const renderContent = () => {
    switch (activeTab) {
      case 'users':
        return <UserManagement />
      case 'words':
        return <WordManagement />
      case 'decks':
        return <DeckManagement />
      default:
        return null
    }
  }

  return (
    <div className="flex h-screen bg-gray-100">
      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 z-40 lg:hidden" 
          onClick={() => setSidebarOpen(false)}
        >
          <div className="absolute inset-0 bg-gray-600 opacity-75"></div>
        </div>
      )}

      {/* Sidebar */}
      <div className={`${
        sidebarOpen ? 'translate-x-0' : '-translate-x-full'
      } fixed inset-y-0 left-0 z-50 w-64 bg-white shadow-lg flex flex-col transition-transform duration-300 ease-in-out lg:translate-x-0 lg:static lg:inset-0`}>
        {/* Logo/Brand */}
        <div className="flex items-center justify-center h-16 px-4 border-b border-gray-200">
          <h1 className="text-xl font-bold text-gray-900">AMKI Admin</h1>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-4 py-6">
          <div className="space-y-2">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                onClick={() => handleTabChange(tab.key)}
                className={`w-full flex items-center px-3 py-3 text-left rounded-lg transition-colors ${
                  activeTab === tab.key
                    ? 'bg-indigo-100 text-indigo-700 border-l-4 border-indigo-500'
                    : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                }`}
              >
                <span className="text-xl mr-3">{tab.icon}</span>
                <span className="font-medium">{tab.label}</span>
              </button>
            ))}
          </div>
        </nav>

        {/* Admin info and logout */}
        <div className="p-4 border-t border-gray-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <div className="w-8 h-8 bg-indigo-500 rounded-full flex items-center justify-center">
                <span className="text-white text-sm font-semibold">
                  {admin.username.charAt(0).toUpperCase()}
                </span>
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium text-gray-700">{admin.username}</p>
                <p className="text-xs text-gray-500">관리자</p>
              </div>
            </div>
            <button
              onClick={onLogout}
              className="text-gray-400 hover:text-red-600 transition-colors"
              title="로그아웃"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-white shadow-sm border-b border-gray-200">
          <div className="px-4 lg:px-6 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4">
                {/* Mobile menu button */}
                <button
                  onClick={() => setSidebarOpen(true)}
                  className="lg:hidden text-gray-500 hover:text-gray-700"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                  </svg>
                </button>
                <h2 className="text-xl lg:text-2xl font-semibold text-gray-900">
                  {tabs.find(tab => tab.key === activeTab)?.label}
                </h2>
              </div>
              <div className="text-xs lg:text-sm text-gray-500 hidden sm:block">
                {new Date().toLocaleDateString('ko-KR', { 
                  year: 'numeric', 
                  month: 'long', 
                  day: 'numeric',
                  weekday: 'long'
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-auto p-4 lg:p-6 bg-gray-50">
          <div className="max-w-full">
            {renderContent()}
          </div>
        </div>
      </div>
    </div>
  )
}

export default AdminDashboardNew