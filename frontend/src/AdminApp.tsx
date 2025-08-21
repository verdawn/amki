import AdminLogin from './components/AdminLogin'
import AdminDashboardNew from './components/AdminDashboardNew'
import { LoadingSpinner } from './components/ui'
import { AdminProvider, useAdmin } from './contexts'

const AdminAppContent = () => {
  const { admin, loading, isAuthenticated, login, logout } = useAdmin()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner text="로딩 중..." />
      </div>
    )
  }

  if (!isAuthenticated) {
    return <AdminLogin onLogin={login} />
  }

  return <AdminDashboardNew admin={admin!} onLogout={logout} />
}

const AdminApp = () => {
  return (
    <AdminProvider>
      <AdminAppContent />
    </AdminProvider>
  )
}

export default AdminApp