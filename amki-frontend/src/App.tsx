import { useState, useEffect } from 'react'
import { bffAuthService, type AMKIUser, type SessionStatus } from './services/keycloakService'
import Dashboard from './components/Dashboard'

function App() {
  const [user, setUser] = useState<AMKIUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isRedirecting, setIsRedirecting] = useState(false)

  const handleLogin = async () => {
    if (isRedirecting) return // 이미 리다이렉트 중이면 무시
    
    try {
      setError(null)
      setIsRedirecting(true)
      console.log('Starting login process...')
      
      // Get login URL from BFF
      const loginResponse = await bffAuthService.startLogin()
      
      console.log('Redirecting to:', loginResponse.redirect_url)
      
      // Redirect to Keycloak login
      window.location.href = loginResponse.redirect_url
      
    } catch (loginError) {
      console.error('Login error:', loginError)
      setError('로그인 시작 중 오류가 발생했습니다.')
      setIsRedirecting(false)
    }
  }

  const handleLogout = async () => {
    try {
      console.log('Logging out...')
      
      // Logout via BFF
      await bffAuthService.logout()
      
      // Clear user state
      setUser(null)
      
      console.log('Logout completed')
      
    } catch (logoutError) {
      console.error('Logout error:', logoutError)
      // Clear user state anyway
      setUser(null)
    }
  }

  const handleRefreshSession = async () => {
    try {
      const sessionStatus = await bffAuthService.refreshSession()
      if (sessionStatus.authenticated && sessionStatus.user) {
        setUser(sessionStatus.user)
        console.log('Session refreshed')
      } else {
        setUser(null)
        console.log('Session refresh failed')
      }
    } catch (refreshError) {
      console.error('Session refresh error:', refreshError)
      setUser(null)
    }
  }

  useEffect(() => {
    // AbortController로 안전한 cleanup 제공
    const abortController = new AbortController()
    let timeoutId: number | undefined
    
    const initAuth = async () => {
      try {
        // 이미 중단된 경우 작업하지 않음
        if (abortController.signal.aborted) return
        
        console.log('Checking session status...')
        
        // Check current session status with BFF
        const sessionStatus: SessionStatus = await bffAuthService.getSessionStatus()
        
        if (abortController.signal.aborted) return // 중단되었으면 상태 업데이트 안함
        
        if (sessionStatus.authenticated && sessionStatus.user) {
          setUser(sessionStatus.user)
          console.log('User authenticated:', sessionStatus.user)
        } else {
          console.log('User not authenticated, redirecting to login')
          // loading 상태를 유지하여 스피너 계속 보여주기
          // 인증되지 않은 경우 자동으로 로그인 페이지로 리다이렉트
          if (!isRedirecting && !abortController.signal.aborted) {
            timeoutId = setTimeout(() => {
              if (!abortController.signal.aborted) {
                handleLogin()
              }
            }, 100) // 약간의 지연 후 리다이렉트
          }
          return
        }
        
      } catch (initError) {
        if (abortController.signal.aborted) return // 중단되었으면 에러 처리 안함
        
        console.error('Auth initialization error:', initError)
        setError('인증 초기화 중 오류가 발생했습니다.')
        // 에러 발생 시에도 로그인으로 리다이렉트
        if (!isRedirecting && !abortController.signal.aborted) {
          timeoutId = setTimeout(() => {
            if (!abortController.signal.aborted) {
              handleLogin()
            }
          }, 2000) // 에러 메시지를 보여준 후 리다이렉트
        }
      } finally {
        if (!abortController.signal.aborted) {
          setLoading(false)
        }
      }
    }

    initAuth()

    // Cleanup function - StrictMode 재마운트에 안전
    return () => {
      abortController.abort()
      if (timeoutId) {
        clearTimeout(timeoutId)
      }
    }
  }, []) // 빈 의존성 배열로 초기화만 한 번 실행

  // 별도 useEffect로 주기적 세션 체크 (안전한 cleanup 포함)
  useEffect(() => {
    // 사용자가 로그인되지 않았으면 세션 체크 불필요
    if (!user) return
    
    const sessionCheckInterval = setInterval(async () => {
      try {
        const sessionStatus = await bffAuthService.getSessionStatus()
        if (!sessionStatus.authenticated && user) {
          // Session expired
          console.log('Session expired, redirecting to login')
          setUser(null)
          // 자동으로 로그인 페이지로 리다이렉트
          if (!isRedirecting) {
            handleLogin()
          }
        }
      } catch (error) {
        console.error('Session check error:', error)
        // 세션 체크 실패 시에도 로그인으로 리다이렉트
        if (user && !isRedirecting) {
          setUser(null)
          handleLogin()
        }
      }
    }, 30 * 1000) // 30초마다 체크

    // Cleanup function - interval 정리
    return () => {
      clearInterval(sessionCheckInterval)
    }
  }, [user, isRedirecting]) // user와 isRedirecting 상태에 의존

  if (loading) {
    return (
      <div className="h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <div className="text-lg text-gray-600">AMKI 로딩 중...</div>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="h-screen bg-red-50 flex items-center justify-center">
        <div className="bg-white p-8 rounded-xl shadow-lg max-w-md w-full mx-4">
          <div className="text-center">
            <div className="text-red-500 text-5xl mb-4">⚠️</div>
            <h1 className="text-2xl font-bold text-gray-900 mb-4">인증 오류</h1>
            <p className="text-gray-600 mb-6">{error}</p>
            <div className="space-y-2">
              <button
                onClick={() => {
                  setError(null)
                  window.location.reload()
                }}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-4 rounded-lg transition-colors duration-200"
              >
                다시 시도
              </button>
              <button
                onClick={handleRefreshSession}
                className="w-full bg-gray-600 hover:bg-gray-700 text-white font-medium py-2 px-4 rounded-lg transition-colors duration-200"
              >
                세션 새로고침
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <div className="text-lg text-gray-600">로그인 중...</div>
        </div>
      </div>
    )
  }

  return (
    <Dashboard 
      user={{
        id: parseInt(user.id) || 0,
        username: user.username,
        email: user.email
      }} 
      token="session_managed_by_bff" 
      onLogout={handleLogout} 
      onUserUpdate={(updatedUser) => {
        console.log('User update requested:', updatedUser)
        // BFF handles user data, so we might need to refresh session
        handleRefreshSession()
      }} 
    />
  )
}

export default App
