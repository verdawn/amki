import { useState, useEffect } from 'react'
import SimpleLogin from './components/SimpleLogin'
import Dashboard from './components/Dashboard'
import { authService } from './services/authService'

interface User {
  id: string
  username: string
  email: string
}

function App() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Check for existing session on app start
    checkSession()
  }, [])

  const checkSession = async () => {
    console.log('Checking session...')
    try {
      const sessionStatus = await authService.checkSession()
      console.log('Session status:', sessionStatus)
      if (sessionStatus.authenticated && sessionStatus.user) {
        console.log('User authenticated:', sessionStatus.user)
        setUser(sessionStatus.user)
      } else {
        console.log('No active session')
      }
    } catch (error) {
      console.error('Failed to check session:', error)
    } finally {
      console.log('Setting loading to false')
      setLoading(false)
    }
  }

  const handleLogin = (userData: User) => {
    setUser(userData)
  }

  const handleLogout = async () => {
    try {
      await authService.logout()
    } catch (error) {
      console.error('Logout failed:', error)
    }
    setUser(null)
  }

  const handleUserUpdate = (updatedUser: User) => {
    setUser(updatedUser)
  }

  console.log('App render - loading:', loading, 'user:', user)

  if (loading) {
    console.log('Rendering loading screen')
    return (
      <div className="h-screen bg-white flex items-center justify-center overflow-hidden">
        <div className="text-lg">로딩 중...</div>
      </div>
    )
  }

  if (!user) {
    console.log('Rendering login screen')
    return <SimpleLogin onLogin={handleLogin} />
  }

  console.log('Rendering dashboard')
  return <Dashboard user={user} onLogout={handleLogout} onUserUpdate={handleUserUpdate} />
}

export default App
