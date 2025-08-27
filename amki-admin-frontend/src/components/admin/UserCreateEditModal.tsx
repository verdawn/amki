import React, { useState, useEffect } from 'react'
import { Button } from '../ui'
import type { User } from '../../types'

interface UserCreateEditModalProps {
  user?: User | null  // null/undefined = create mode, User = edit mode
  isOpen: boolean
  onClose: () => void
  onSuccess: (message: string) => void
  onError: (message: string) => void
  onSave: (userData: UserFormData, isEdit: boolean) => Promise<void>
}

export interface UserFormData {
  username: string
  email: string
  password?: string
  confirmPassword?: string
  is_active: boolean
}

const UserCreateEditModal: React.FC<UserCreateEditModalProps> = ({
  user,
  isOpen,
  onClose,
  onSuccess,
  onError,
  onSave,
}) => {
  const isEditMode = !!user
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState<UserFormData>({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    is_active: true,
  })
  const [errors, setErrors] = useState<Partial<UserFormData>>({})

  // Initialize form data when modal opens or user changes
  useEffect(() => {
    if (isOpen) {
      if (isEditMode && user) {
        setFormData({
          username: user.username,
          email: user.email,
          password: '',
          confirmPassword: '',
          is_active: user.is_active ?? true,
        })
      } else {
        // Create mode - reset form
        setFormData({
          username: '',
          email: '',
          password: '',
          confirmPassword: '',
          is_active: true,
        })
      }
      setErrors({})
    }
  }, [isOpen, isEditMode, user])

  const validateForm = (): boolean => {
    const newErrors: Partial<UserFormData> = {}

    // Username validation
    if (!formData.username.trim()) {
      newErrors.username = '사용자명을 입력해주세요.'
    } else if (formData.username.length < 3) {
      newErrors.username = '사용자명은 3자 이상이어야 합니다.'
    } else if (!/^[a-zA-Z0-9_]+$/.test(formData.username)) {
      newErrors.username = '사용자명은 영문, 숫자, 언더스코어만 사용 가능합니다.'
    }

    // Email validation
    if (!formData.email.trim()) {
      newErrors.email = '이메일을 입력해주세요.'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = '올바른 이메일 형식을 입력해주세요.'
    }

    // Password validation (required for create, optional for edit)
    if (!isEditMode) {
      if (!formData.password) {
        newErrors.password = '비밀번호를 입력해주세요.'
      } else if (formData.password.length < 6) {
        newErrors.password = '비밀번호는 6자 이상이어야 합니다.'
      }
    } else {
      // Edit mode: only validate if password is provided
      if (formData.password && formData.password.length < 6) {
        newErrors.password = '비밀번호는 6자 이상이어야 합니다.'
      }
    }

    // Confirm password validation
    if (formData.password && formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = '비밀번호가 일치하지 않습니다.'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!validateForm()) {
      return
    }

    setLoading(true)
    try {
      await onSave(formData, isEditMode)
      onSuccess(isEditMode ? '사용자 정보가 수정되었습니다.' : '새 사용자가 생성되었습니다.')
      onClose()
    } catch (error) {
      onError(error instanceof Error ? error.message : '사용자 저장 중 오류가 발생했습니다.')
    } finally {
      setLoading(false)
    }
  }

  const handleChange = (field: keyof UserFormData, value: string | boolean) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: undefined }))
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-25 overflow-y-auto h-full w-full z-50">
      <div className="relative top-20 mx-auto p-5 border w-11/12 max-w-md shadow-lg rounded-lg bg-white">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900">
            {isEditMode ? '사용자 수정' : '새 사용자 생성'}
          </h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {/* Username */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              사용자명 *
            </label>
            <input
              type="text"
              value={formData.username}
              onChange={(e) => handleChange('username', e.target.value)}
              className={`
                block w-full px-3 py-2 border rounded-lg text-sm
                focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500
                ${errors.username ? 'border-red-300' : 'border-gray-300'}
              `}
              placeholder="사용자명을 입력하세요"
            />
            {errors.username && (
              <p className="mt-1 text-sm text-red-600">{errors.username}</p>
            )}
          </div>

          {/* Email */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              이메일 *
            </label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => handleChange('email', e.target.value)}
              className={`
                block w-full px-3 py-2 border rounded-lg text-sm
                focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500
                ${errors.email ? 'border-red-300' : 'border-gray-300'}
              `}
              placeholder="이메일을 입력하세요"
            />
            {errors.email && (
              <p className="mt-1 text-sm text-red-600">{errors.email}</p>
            )}
          </div>

          {/* Password */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              비밀번호 {isEditMode ? '(변경하려면 입력)' : '*'}
            </label>
            <input
              type="password"
              value={formData.password}
              onChange={(e) => handleChange('password', e.target.value)}
              className={`
                block w-full px-3 py-2 border rounded-lg text-sm
                focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500
                ${errors.password ? 'border-red-300' : 'border-gray-300'}
              `}
              placeholder={isEditMode ? "새 비밀번호 (선택사항)" : "비밀번호를 입력하세요"}
            />
            {errors.password && (
              <p className="mt-1 text-sm text-red-600">{errors.password}</p>
            )}
          </div>

          {/* Confirm Password */}
          {formData.password && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                비밀번호 확인 *
              </label>
              <input
                type="password"
                value={formData.confirmPassword}
                onChange={(e) => handleChange('confirmPassword', e.target.value)}
                className={`
                  block w-full px-3 py-2 border rounded-lg text-sm
                  focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500
                  ${errors.confirmPassword ? 'border-red-300' : 'border-gray-300'}
                `}
                placeholder="비밀번호를 다시 입력하세요"
              />
              {errors.confirmPassword && (
                <p className="mt-1 text-sm text-red-600">{errors.confirmPassword}</p>
              )}
            </div>
          )}

          {/* Active Status */}
          <div className="flex items-center">
            <input
              type="checkbox"
              checked={formData.is_active}
              onChange={(e) => handleChange('is_active', e.target.checked)}
              className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
            />
            <label className="ml-2 text-sm text-gray-700">
              활성 사용자
            </label>
          </div>

          {/* Footer */}
          <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200">
            <Button 
              type="button" 
              variant="ghost" 
              onClick={onClose}
              disabled={loading}
            >
              취소
            </Button>
            <Button 
              type="submit" 
              variant="primary"
              disabled={loading}
            >
              {loading ? '저장 중...' : (isEditMode ? '수정' : '생성')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default UserCreateEditModal