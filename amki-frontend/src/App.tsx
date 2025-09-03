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
        
        // 프리엠프티브 갱신: 토큰이 10분 내에 만료되면 미리 갱신
        const now = Date.now() / 1000 // Unix timestamp
        const willExpireSoon = sessionStatus.expires_at && (sessionStatus.expires_at - now) < 10 * 60 // 10분
        
        if (sessionStatus.authenticated && willExpireSoon) {
          console.log('Token will expire soon, preemptively refreshing...')
          try {
            const refreshResult = await bffAuthService.refreshSession()
            if (refreshResult.authenticated && refreshResult.user) {
              console.log('Preemptive refresh successful')
              setUser(refreshResult.user)
            } else {
              console.log('Preemptive refresh failed, but session still valid')
            }
          } catch (refreshError) {
            console.error('Preemptive refresh error:', refreshError)
            // 프리엠프티브 갱신 실패는 치명적이지 않음
          }
        } else if (!sessionStatus.authenticated && user) {
          // 세션 만료 시 먼저 갱신 시도
          console.log('Session expired, attempting refresh...')
          try {
            const refreshResult = await bffAuthService.refreshSession()

            if (refreshResult.authenticated && refreshResult.user) {
              // 갱신 성공
              console.log('Session refreshed successfully')
              setUser(refreshResult.user)
            } else {
              // 갱신 실패 시에만 로그인 페이지로
              console.log('Session refresh failed, redirecting to login')
              setUser(null)
              if (!isRedirecting) {
                handleLogin()
              }
            }
          } catch (refreshError) {
            console.error('Session refresh error:', refreshError)
            console.log('Session refresh failed, redirecting to login')
            setUser(null)
            if (!isRedirecting) {
              handleLogin()
            }
          }
        }
      } catch (error) {
        console.error('Session check error:', error)
        // 에러 시에도 갱신 시도
        try {
          console.log('Session check failed, attempting refresh...')
          const refreshResult = await bffAuthService.refreshSession()
          if (refreshResult.authenticated && refreshResult.user) {
            console.log('Session recovered through refresh')
            setUser(refreshResult.user)
          } else {
            throw new Error('Refresh failed')
          }
        } catch (refreshError) {
          console.error('Session refresh error:', refreshError)
          if (user && !isRedirecting) {
            setUser(null)
            handleLogin()
          }
        }
      }
    }, 5 * 60 * 1000) // 5분마다 체크 (30초에서 5분으로 연장)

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
