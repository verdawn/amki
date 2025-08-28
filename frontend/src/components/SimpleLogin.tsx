import { useState } from 'react'
import { authService } from '../services/authService'

interface User {
  id: string
  username: string
  email: string
}

interface LoginProps {
  onLogin: (user: User) => void
}

const SimpleLogin: React.FC<LoginProps> = ({ onLogin }) => {
  console.log('SimpleLogin component rendering')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleLogin = async () => {
    console.log('Login button clicked')
    setLoading(true)
    setError('')

    try {
      console.log('Calling authService.login')
      await authService.login('', '')
    } catch (error: any) {
      console.error('Login error:', error)
      setError(error.message || 'Login failed. Please try again.')
      setLoading(false)
    }
  }

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      width: '100vw',
      height: '100vh',
      backgroundColor: '#ffffff',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 9999
    }}>
      <h1 style={{ fontSize: '32px', marginBottom: '20px', color: '#000000' }}>AMKI</h1>
      <p style={{ marginBottom: '20px', color: '#666666' }}>한국어 사용자를 위한 영어 단어 학습</p>
      
      {error && (
        <div style={{ 
          backgroundColor: '#fee2e2', 
          border: '1px solid #fca5a5', 
          padding: '12px', 
          borderRadius: '8px',
          marginBottom: '20px',
          maxWidth: '300px'
        }}>
          <p style={{ color: '#dc2626', fontSize: '14px', margin: 0 }}>{error}</p>
        </div>
      )}

      <button
        onClick={handleLogin}
        disabled={loading}
        style={{
          width: '300px',
          padding: '12px 20px',
          backgroundColor: '#2563eb',
          color: '#ffffff',
          border: 'none',
          borderRadius: '8px',
          fontSize: '16px',
          cursor: loading ? 'not-allowed' : 'pointer',
          opacity: loading ? 0.5 : 1
        }}
      >
        {loading ? '로그인 중...' : 'Keycloak으로 로그인'}
      </button>

      <p style={{ marginTop: '20px', color: '#666666', fontSize: '14px' }}>
        안전한 인증을 위해 Keycloak을 사용합니다
      </p>
    </div>
  )
}

export default SimpleLogin