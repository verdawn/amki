import React, { useEffect } from 'react'
import type { User } from '../../types'
import { userService } from '../../services'
import { useApi, useMessages } from '../../hooks'
import { useAdmin } from '../../contexts'
import { Button, LoadingSpinner, Message } from '../ui'

const UserManagement: React.FC = () => {
  const { token } = useAdmin()
  const { data: users, loading, execute: fetchUsers } = useApi(
    () => userService.getAllUsers(token!)
  )
  const { error, success, showError, showSuccess } = useMessages()

  useEffect(() => {
    fetchUsers()
  }, [])

  const handleDeleteUser = async (userId: number) => {
    if (!confirm('정말로 이 사용자를 삭제하시겠습니까?')) return

    try {
      await userService.deleteUser(token!, userId)
      showSuccess('사용자가 삭제되었습니다.')
      fetchUsers() // Refresh list
    } catch (err) {
      showError(err instanceof Error ? err.message : '사용자 삭제 실패')
    }
  }

  if (loading) {
    return <LoadingSpinner text="사용자 목록을 불러오는 중..." />
  }

  return (
    <div>
      <h2 className="text-lg font-medium mb-4">사용자 목록</h2>
      
      {error && <Message type="error" message={error} />}
      {success && <Message type="success" message={success} />}
      
      <div className="bg-white shadow overflow-hidden sm:rounded-md">
        <ul className="divide-y divide-gray-200">
          {users?.map((user: User) => (
            <li key={user.id}>
              <div className="px-4 py-4 flex items-center justify-between">
                <div className="flex min-w-0 flex-1">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {user.username}
                    </p>
                    <p className="text-sm text-gray-500 truncate">
                      {user.email}
                    </p>
                    <p className="text-xs text-gray-400">
                      가입일: {new Date(user.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <div className="ml-4 flex-shrink-0">
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => handleDeleteUser(user.id)}
                  >
                    삭제
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

export default UserManagement