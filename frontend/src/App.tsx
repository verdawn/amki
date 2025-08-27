import { useState, useEffect } from 'react'
import Login from './components/Login'
import Dashboard from './components/Dashboard'

interface User {
  id: number
  username: string
  email: string
}

function App() {
  const [user, setUser] = useState<User | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Check for saved token on app start
    const savedToken = localStorage.getItem('amki_token')
    if (savedToken) {
      setToken(savedToken)
      fetchProfile(savedToken)
    } else {
      setLoading(false)
    }
  }, [])

  const fetchProfile = async (authToken: string) => {
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/profile`, {
        headers: {
          'Authorization': `Bearer ${authToken}`
        }
      })
      
      if (response.ok) {
        const userData = await response.json()
        setUser(userData)
      } else {
        // Token might be invalid, clear it
        localStorage.removeItem('amki_token')
        setToken(null)
      }
    } catch (error) {
      console.error('Failed to fetch profile:', error)
      localStorage.removeItem('amki_token')
      setToken(null)
    } finally {
      setLoading(false)
    }
  }

  const handleLogin = (authToken: string, userData: User) => {
    setToken(authToken)
    setUser(userData)
    localStorage.setItem('amki_token', authToken)
  }

  const handleLogout = () => {
    setUser(null)
    setToken(null)
    localStorage.removeItem('amki_token')
  }

  const handleUserUpdate = (updatedUser: User) => {
    setUser(updatedUser)
  }

  if (loading) {
    return (
      <div className="h-screen bg-white flex items-center justify-center overflow-hidden">
        <div className="text-lg">로딩 중...</div>
      </div>
    )
  }

  if (!user || !token) {
    return <Login onLogin={handleLogin} />
  }

  return <Dashboard user={user} token={token} onLogout={handleLogout} onUserUpdate={handleUserUpdate} />
}

export default App
