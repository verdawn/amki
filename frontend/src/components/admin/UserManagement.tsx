import React, { useState, useEffect } from 'react'
import type { User, UserWithStats } from '../../types'
import { userService } from '../../services'
import { useApi, useSelection, useMessages, useDebounce } from '../../hooks'
import { useAdmin } from '../../contexts'
import { LoadingSpinner, Message } from '../ui'
import UserFilters from './UserFilters'
import UserListItem from './UserListItem'
import UserDetailModal from './UserDetailModal'
import UserCreateEditModal, { type UserFormData } from './UserCreateEditModal'
import { HeaderCheckbox, FloatingActionBar } from './BulkActions'

const UserManagement: React.FC = () => {
  const { token } = useAdmin()
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [selectedUser, setSelectedUser] = useState<User | null>(null)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  
  const debouncedSearch = useDebounce(searchQuery, 500)
  const { error, success, showError, showSuccess } = useMessages()
  
  // Mock API call - need to update userService to support pagination/filtering
  const { data, loading, execute: fetchUsers } = useApi(
    () => userService.getAllUsers(token!)
  )

  const rawUsers = data || []
  
  // Add mock statistics to users
  const users: UserWithStats[] = rawUsers.map(user => ({
    ...user,
    stats: {
      total_words: Math.floor(Math.random() * 500) + 50,
      words_due: Math.floor(Math.random() * 50),
      words_learned: Math.floor(Math.random() * 200) + 20,
      average_maturity: Math.random() * 3 + 1,
      study_streak: Math.floor(Math.random() * 30),
      last_study_date: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000).toISOString(),
    }
  }))
  
  // Mock status counts - these should come from backend
  const statusCounts = {
    total: users.length,
    active: users.filter(u => {
      const daysSince = Math.floor((Date.now() - new Date(u.created_at).getTime()) / (1000 * 60 * 60 * 24))
      return daysSince <= 30
    }).length,
    recent: users.filter(u => {
      const daysSince = Math.floor((Date.now() - new Date(u.created_at).getTime()) / (1000 * 60 * 60 * 24))
      return daysSince <= 7
    }).length,
  }

  const selection = useSelection<User>({ 
    items: users, 
    getItemId: (user) => user.id 
  })

  useEffect(() => {
    fetchUsers()
  }, [debouncedSearch, statusFilter])

  const handleDeleteUser = async (userId: number) => {
    if (!confirm('정말로 이 사용자를 삭제하시겠습니까?')) return

    try {
      await userService.deleteUser(token!, userId)
      showSuccess('사용자가 삭제되었습니다.')
      fetchUsers()
    } catch (err) {
      showError(err instanceof Error ? err.message : '사용자 삭제 실패')
    }
  }

  const handleDeleteSelected = async () => {
    const selectedIds = Array.from(selection.selectedIds) as number[]
    if (selectedIds.length === 0) {
      showError('선택된 사용자가 없습니다.')
      return
    }

    if (!confirm(`선택된 ${selectedIds.length}명의 사용자를 삭제하시겠습니까?`)) return

    try {
      const results = await Promise.allSettled(
        selectedIds.map(id => userService.deleteUser(token!, id))
      )
      
      const success = results.filter(r => r.status === 'fulfilled').length
      const failed = results.filter(r => r.status === 'rejected').length
      
      if (success > 0) {
        showSuccess(`${success}명의 사용자가 삭제되었습니다.`)
        if (failed > 0) {
          showError(`${failed}명은 삭제 실패했습니다.`)
        }
        fetchUsers()
        selection.deselectAll()
      } else {
        showError('사용자 삭제에 실패했습니다.')
      }
    } catch (err) {
      showError('사용자 삭제 중 오류가 발생했습니다.')
    }
  }

  const handleEditUser = (user: User) => {
    setEditingUser(user)
  }

  const handleCreateUser = () => {
    setIsCreateModalOpen(true)
  }

  const handleSaveUser = async (userData: UserFormData, isEdit: boolean) => {
    if (isEdit && editingUser) {
      // Update existing user
      const updateData: any = {
        username: userData.username,
        email: userData.email,
        is_active: userData.is_active,
      }
      
      // Only include password if provided
      if (userData.password && userData.password.trim()) {
        updateData.password = userData.password
      }

      await userService.updateUser(token!, editingUser.id, updateData)
      setEditingUser(null)
    } else {
      // Create new user
      await userService.createUser(token!, {
        username: userData.username,
        email: userData.email,
        password: userData.password!,
        is_active: userData.is_active,
      })
      setIsCreateModalOpen(false)
    }
    
    // Refresh user list
    fetchUsers()
  }

  const handleViewUserDetails = (user: User) => {
    setSelectedUser(user)
  }

  // Filter users based on search and status
  const filteredUsers = users.filter(user => {
    const matchesSearch = !debouncedSearch || 
      user.username.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
      user.email.toLowerCase().includes(debouncedSearch.toLowerCase())
    
    if (!matchesSearch) return false

    if (!statusFilter) return true
    
    const daysSince = Math.floor((Date.now() - new Date(user.created_at).getTime()) / (1000 * 60 * 60 * 24))
    
    switch (statusFilter) {
      case 'active':
        return daysSince <= 30
      case 'recent':
        return daysSince <= 7
      default:
        return true
    }
  })

  return (
    <div className="space-y-4 lg:space-y-6">
      {/* Filters Section */}
      <UserFilters
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        statusCounts={statusCounts}
        totalUsers={filteredUsers.length}
        onCreateUser={handleCreateUser}
      />

      {/* Messages */}
      <div>
        {error && <Message type="error" message={error} />}
        {success && <Message type="success" message={success} />}
      </div>

      {/* User List */}
      <div className="bg-white shadow rounded-lg">
        {loading ? (
          <div className="p-6 lg:p-8">
            <LoadingSpinner text="사용자 목록을 불러오는 중..." />
          </div>
        ) : (
          <div>
            {/* Table Header */}
            <div className="px-4 lg:px-6 py-3 lg:py-4 border-b border-gray-200 bg-gray-50">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  <HeaderCheckbox
                    selectedCount={selection.selectedIds.size}
                    totalCount={filteredUsers.length}
                    selectAll={selection.isAllSelected}
                    onSelectAll={selection.toggleAll}
                  />
                  <h3 className="text-base lg:text-lg font-medium text-gray-900">
                    사용자 목록 ({filteredUsers.length}명)
                  </h3>
                </div>
              </div>
            </div>

            {/* User Items */}
            <ul className="divide-y divide-gray-200">
              {filteredUsers.map((user) => (
                <UserListItem
                  key={user.id}
                  user={user}
                  isSelected={selection.isSelected(user.id)}
                  onToggleSelect={() => selection.toggle(user.id)}
                  onEdit={() => handleEditUser(user)}
                  onDelete={() => handleDeleteUser(user.id)}
                  onViewDetails={() => handleViewUserDetails(user)}
                />
              ))}
            </ul>

            {filteredUsers.length === 0 && (
              <div className="p-8 text-center text-gray-500">
                조건에 맞는 사용자가 없습니다.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Floating Action Bar */}
      <FloatingActionBar
        selectedCount={selection.selectedIds.size}
        totalCount={filteredUsers.length}
        onSelectAll={selection.deselectAll}
        onDeleteSelected={handleDeleteSelected}
      />

      {/* User Detail Modal */}
      {selectedUser && (
        <UserDetailModal
          user={selectedUser}
          isOpen={!!selectedUser}
          onClose={() => setSelectedUser(null)}
        />
      )}

      {/* User Create Modal */}
      <UserCreateEditModal
        user={null}
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSuccess={showSuccess}
        onError={showError}
        onSave={handleSaveUser}
      />

      {/* User Edit Modal */}
      {editingUser && (
        <UserCreateEditModal
          user={editingUser}
          isOpen={!!editingUser}
          onClose={() => setEditingUser(null)}
          onSuccess={showSuccess}
          onError={showError}
          onSave={handleSaveUser}
        />
      )}
    </div>
  )
}

export default UserManagement