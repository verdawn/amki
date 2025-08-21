import React, { useState, useEffect } from 'react'
import { Button, LoadingSpinner } from '../ui'
import type { DeckWithStats } from '../../types'

export interface DeckFormData {
  name: string
  description: string
  is_public: boolean
}

interface DeckEditModalProps {
  deck?: DeckWithStats
  isOpen: boolean
  onClose: () => void
  onSuccess: (message: string) => void
  onError: (message: string) => void
  onSave: (deckId: number | undefined, data: DeckFormData) => Promise<void>
}

const DeckEditModal: React.FC<DeckEditModalProps> = ({
  deck,
  isOpen,
  onClose,
  onSuccess,
  onError,
  onSave,
}) => {
  const [formData, setFormData] = useState<DeckFormData>({
    name: '',
    description: '',
    is_public: false,
  })
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<{[key: string]: string}>({})

  const isEditMode = !!deck

  // Reset form when modal opens/closes or deck changes
  useEffect(() => {
    if (isOpen) {
      if (deck) {
        setFormData({
          name: deck.name,
          description: deck.description || '',
          is_public: deck.is_public,
        })
      } else {
        setFormData({
          name: '',
          description: '',
          is_public: false,
        })
      }
      setErrors({})
    }
  }, [isOpen, deck])

  const validateForm = (): boolean => {
    const newErrors: {[key: string]: string} = {}

    if (!formData.name.trim()) {
      newErrors.name = '덱 이름을 입력해주세요.'
    } else if (formData.name.trim().length < 2) {
      newErrors.name = '덱 이름은 최소 2글자 이상이어야 합니다.'
    } else if (formData.name.trim().length > 100) {
      newErrors.name = '덱 이름은 100글자를 초과할 수 없습니다.'
    }

    if (formData.description.length > 500) {
      newErrors.description = '설명은 500글자를 초과할 수 없습니다.'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!validateForm()) return

    setLoading(true)
    try {
      await onSave(deck?.id, formData)
      const message = isEditMode ? '덱이 성공적으로 수정되었습니다.' : '덱이 성공적으로 생성되었습니다.'
      onSuccess(message)
      onClose()
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 
        (isEditMode ? '덱 수정에 실패했습니다.' : '덱 생성에 실패했습니다.')
      onError(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target
    const checked = type === 'checkbox' ? (e.target as HTMLInputElement).checked : undefined

    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }))

    // Clear error when user starts typing
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }))
    }
  }

  const handleClose = () => {
    if (!loading) {
      onClose()
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-25 overflow-y-auto h-full w-full z-50">
      <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:p-0">
        {/* Backdrop */}
        <div 
          className="fixed inset-0 transition-opacity"
          onClick={handleClose}
        />

        {/* Modal */}
        <div className="relative inline-block w-full max-w-lg p-6 my-8 overflow-hidden text-left align-middle transition-all transform bg-white shadow-xl rounded-lg">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-medium text-gray-900">
              {isEditMode ? '덱 수정' : '새 덱 생성'}
            </h3>
            <button
              onClick={handleClose}
              disabled={loading}
              className="text-gray-400 hover:text-gray-600 disabled:opacity-50"
            >
              <span className="sr-only">닫기</span>
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Deck Name */}
            <div>
              <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
                덱 이름 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                id="name"
                name="name"
                value={formData.name}
                onChange={handleChange}
                disabled={loading}
                className={`w-full px-3 py-2 border rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-gray-100 disabled:cursor-not-allowed ${
                  errors.name 
                    ? 'border-red-300 focus:border-red-500 focus:ring-red-500' 
                    : 'border-gray-300 focus:border-indigo-500'
                }`}
                placeholder="예: 고급 영어 단어 모음"
                maxLength={100}
              />
              {errors.name && (
                <p className="mt-1 text-xs text-red-600">{errors.name}</p>
              )}
              <p className="mt-1 text-xs text-gray-500">
                {formData.name.length}/100자
              </p>
            </div>

            {/* Description */}
            <div>
              <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-1">
                설명
              </label>
              <textarea
                id="description"
                name="description"
                value={formData.description}
                onChange={handleChange}
                disabled={loading}
                rows={3}
                className={`w-full px-3 py-2 border rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-gray-100 disabled:cursor-not-allowed resize-none ${
                  errors.description 
                    ? 'border-red-300 focus:border-red-500 focus:ring-red-500' 
                    : 'border-gray-300 focus:border-indigo-500'
                }`}
                placeholder="덱에 대한 간단한 설명을 입력하세요..."
                maxLength={500}
              />
              {errors.description && (
                <p className="mt-1 text-xs text-red-600">{errors.description}</p>
              )}
              <p className="mt-1 text-xs text-gray-500">
                {formData.description.length}/500자
              </p>
            </div>

            {/* Public/Private Setting */}
            <div>
              <div className="flex items-start">
                <div className="flex items-center h-5">
                  <input
                    id="is_public"
                    name="is_public"
                    type="checkbox"
                    checked={formData.is_public}
                    onChange={handleChange}
                    disabled={loading}
                    className="w-4 h-4 text-indigo-600 bg-gray-100 border-gray-300 rounded focus:ring-indigo-500 focus:ring-2 disabled:cursor-not-allowed"
                  />
                </div>
                <div className="ml-3 text-sm">
                  <label htmlFor="is_public" className="font-medium text-gray-700">
                    공개 덱으로 설정
                  </label>
                  <p className="text-gray-500">
                    공개 덱은 모든 사용자가 볼 수 있습니다.
                  </p>
                </div>
              </div>
            </div>

            {/* Additional Info for Edit Mode */}
            {isEditMode && deck && (
              <div className="bg-gray-50 rounded-lg p-4 space-y-2">
                <h4 className="text-sm font-medium text-gray-900">덱 정보</h4>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-gray-600">단어 수:</span>
                    <span className="ml-2 font-medium text-gray-900">{deck.stats.word_count}개</span>
                  </div>
                  <div>
                    <span className="text-gray-600">완료율:</span>
                    <span className="ml-2 font-medium text-gray-900">{deck.stats.completion_rate}%</span>
                  </div>
                  <div>
                    <span className="text-gray-600">생성일:</span>
                    <span className="ml-2 font-medium text-gray-900">
                      {new Date(deck.created_at).toLocaleDateString('ko-KR')}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-600">마지막 학습:</span>
                    <span className="ml-2 font-medium text-gray-900">
                      {deck.stats.last_studied 
                        ? new Date(deck.stats.last_studied).toLocaleDateString('ko-KR')
                        : '없음'
                      }
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex justify-end space-x-3 pt-4">
              <Button
                type="button"
                variant="ghost"
                onClick={handleClose}
                disabled={loading}
              >
                취소
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={loading}
                className="min-w-[100px]"
              >
                {loading ? (
                  <LoadingSpinner size="sm" />
                ) : (
                  isEditMode ? '수정' : '생성'
                )}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}

export default DeckEditModal