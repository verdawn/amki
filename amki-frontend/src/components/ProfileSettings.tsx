import React, { useState } from 'react'
import { apiClient } from '../services/api'

interface User {
  id: number
  username: string
  email: string
}

interface ProfileSettingsProps {
  user: User
  token: string
  onUserUpdate: (user: User) => void
}

const ProfileSettings: React.FC<ProfileSettingsProps> = ({ user, token, onUserUpdate }) => {
  const [activeTab, setActiveTab] = useState<'profile' | 'settings'>('profile')
  const [formData, setFormData] = useState({
    username: user.username,
    email: user.email,
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  })
  const [studySettings, setStudySettings] = useState({
    extraStudyPercentage: 20,
    extraStudyDays: 3,
    defaultDailyTarget: 100,
    defaultLanguageMode: 'korean' as 'korean' | 'english'
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const updateProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    setSuccess('')

    try {
      const updatedUser = await apiClient.put<User>('/api/profile', {
        username: formData.username,
        email: formData.email
      }, { token })
      onUserUpdate(updatedUser)
      setSuccess('프로필이 성공적으로 업데이트되었습니다.')
    } catch (error: any) {
      setError(error.message || '네트워크 오류가 발생했습니다.')
    } finally {
      setLoading(false)
    }
  }

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (formData.newPassword !== formData.confirmPassword) {
      setError('새 비밀번호가 일치하지 않습니다.')
      return
    }

    setLoading(true)
    setError('')
    setSuccess('')

    try {
      const response = await fetch('/api/change-password', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          currentPassword: formData.currentPassword,
          newPassword: formData.newPassword
        })
      })

      if (response.ok) {
        setSuccess('비밀번호가 성공적으로 변경되었습니다.')
        setFormData({
          ...formData,
          currentPassword: '',
          newPassword: '',
          confirmPassword: ''
        })
      } else {
        const data = await response.json()
        setError(data.error || '비밀번호 변경에 실패했습니다.')
      }
    } catch (error) {
      setError('네트워크 오류가 발생했습니다.')
    } finally {
      setLoading(false)
    }
  }

  const saveStudySettings = async () => {
    setLoading(true)
    setError('')
    setSuccess('')

    try {
      // Save to localStorage for now (could be extended to save to backend)
      localStorage.setItem('amki_study_settings', JSON.stringify(studySettings))
      setSuccess('학습 설정이 성공적으로 저장되었습니다.')
    } catch (error) {
      setError('설정 저장에 실패했습니다.')
    } finally {
      setLoading(false)
    }
  }

  // Load study settings from localStorage on component mount
  React.useEffect(() => {
    const savedSettings = localStorage.getItem('amki_study_settings')
    if (savedSettings) {
      try {
        const parsed = JSON.parse(savedSettings)
        setStudySettings(parsed)
      } catch (error) {
        console.error('Failed to parse saved study settings:', error)
      }
    }
  }, [])

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Header with Tabs */}
      <div className="bg-white border-b border-gray-200 flex-shrink-0">
        <div className="p-3">
          <h2 className="text-lg font-bold text-black mb-3">계정 설정</h2>
          <div className="flex space-x-4">
            <button
              onClick={() => setActiveTab('profile')}
              className={`py-2 px-3 border-b-2 font-medium text-sm rounded-t ${
                activeTab === 'profile'
                  ? 'border-black text-black bg-gray-50'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              프로필
            </button>
            <button
              onClick={() => setActiveTab('settings')}
              className={`py-2 px-3 border-b-2 font-medium text-sm rounded-t ${
                activeTab === 'settings'
                  ? 'border-black text-black bg-gray-50'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              설정
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {/* Messages */}
        {error && (
          <div className="bg-red-50 border-b border-red-200 p-3">
            <p className="text-xs text-red-700">{error}</p>
          </div>
        )}

        {success && (
          <div className="bg-green-50 border-b border-green-200 p-3">
            <p className="text-xs text-green-700">{success}</p>
          </div>
        )}

        {/* Profile Tab */}
        {activeTab === 'profile' && (
          <div className="p-3">
            <h3 className="text-sm font-medium text-black mb-3">프로필 정보</h3>
            
            <form onSubmit={updateProfile} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  사용자명
                </label>
                <input
                  type="text"
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  className="w-full px-2 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-black focus:border-black"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  이메일
                </label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-2 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-black focus:border-black"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="bg-black text-white px-4 py-2 rounded text-sm hover:bg-gray-800 disabled:opacity-50 w-full"
              >
                {loading ? '업데이트 중...' : '프로필 업데이트'}
              </button>
            </form>
          </div>
        )}

        {/* Settings Tab */}
        {activeTab === 'settings' && (
          <div className="p-3 space-y-4">
            {/* Password Change */}
            <div className="border border-gray-200 rounded p-3">
              <h3 className="text-sm font-medium text-black mb-3">비밀번호 변경</h3>
              
              <form onSubmit={changePassword} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    현재 비밀번호
                  </label>
                  <input
                    type="password"
                    value={formData.currentPassword}
                    onChange={(e) => setFormData({ ...formData, currentPassword: e.target.value })}
                    className="w-full px-2 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-black focus:border-black"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    새 비밀번호
                  </label>
                  <input
                    type="password"
                    value={formData.newPassword}
                    onChange={(e) => setFormData({ ...formData, newPassword: e.target.value })}
                    className="w-full px-2 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-black focus:border-black"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    새 비밀번호 확인
                  </label>
                  <input
                    type="password"
                    value={formData.confirmPassword}
                    onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                    className="w-full px-2 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-black focus:border-black"
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="bg-black text-white px-4 py-2 rounded text-sm hover:bg-gray-800 disabled:opacity-50 w-full"
                >
                  {loading ? '변경 중...' : '비밀번호 변경'}
                </button>
              </form>
            </div>

            {/* Study Settings */}
            <div className="border border-gray-200 rounded p-3">
              <h3 className="text-sm font-medium text-black mb-3">학습 설정</h3>
              
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-medium">일일 목표</div>
                    <div className="text-xs text-gray-600">하루 학습 단어 수</div>
                  </div>
                  <select 
                    value={studySettings.defaultDailyTarget}
                    onChange={(e) => setStudySettings({...studySettings, defaultDailyTarget: parseInt(e.target.value)})}
                    className="border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-black"
                  >
                    <option value="10">10개</option>
                    <option value="20">20개</option>
                    <option value="30">30개</option>
                    <option value="50">50개</option>
                    <option value="100">100개</option>
                  </select>
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-medium">학습 모드</div>
                    <div className="text-xs text-gray-600">기본 언어 설정</div>
                  </div>
                  <select 
                    value={studySettings.defaultLanguageMode}
                    onChange={(e) => setStudySettings({...studySettings, defaultLanguageMode: e.target.value as 'korean' | 'english'})}
                    className="border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-black"
                  >
                    <option value="korean">한국어</option>
                    <option value="english">English</option>
                  </select>
                </div>

                <div className="border-t border-gray-200 pt-3">
                  <h4 className="text-xs font-medium text-gray-700 mb-2">고급 설정</h4>
                  
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs font-medium">추가 학습 비율</div>
                        <div className="text-xs text-gray-500">목표량 부족시 추가 학습 비율</div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <input
                          type="number"
                          min="10"
                          max="50"
                          value={studySettings.extraStudyPercentage}
                          onChange={(e) => setStudySettings({...studySettings, extraStudyPercentage: parseInt(e.target.value)})}
                          className="w-16 px-2 py-1 border border-gray-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-black"
                        />
                        <span className="text-xs text-gray-500">%</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs font-medium">추가 학습 대상 일수</div>
                        <div className="text-xs text-gray-500">며칠 이내 복습 카드까지 포함</div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <input
                          type="number"
                          min="1"
                          max="7"
                          value={studySettings.extraStudyDays}
                          onChange={(e) => setStudySettings({...studySettings, extraStudyDays: parseInt(e.target.value)})}
                          className="w-16 px-2 py-1 border border-gray-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-black"
                        />
                        <span className="text-xs text-gray-500">일</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <button 
                onClick={saveStudySettings}
                disabled={loading}
                className="mt-3 bg-black text-white px-4 py-2 rounded text-sm hover:bg-gray-800 w-full disabled:opacity-50"
              >
                {loading ? '저장 중...' : '설정 저장'}
              </button>
            </div>

            {/* Account Info */}
            <div className="border border-gray-200 rounded p-3">
              <h3 className="text-sm font-medium text-black mb-3">계정 정보</h3>
              
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-gray-600">계정 ID</span>
                  <span>{user.id}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">가입일</span>
                  <span>2024년 1월</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">마지막 로그인</span>
                  <span>오늘</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default ProfileSettings