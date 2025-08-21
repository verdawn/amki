import React, { useState } from 'react'
import { Button, LoadingSpinner } from '../ui'
import type { DeckWithStats } from '../../types'

interface DeckCloneModalProps {
  deck: DeckWithStats | null
  isOpen: boolean
  onClose: () => void
  onSuccess: (message: string) => void
  onError: (message: string) => void
  onClone: (deckId: number, name: string, description?: string) => Promise<void>
}

const DeckCloneModal: React.FC<DeckCloneModalProps> = ({
  deck,
  isOpen,
  onClose,
  onSuccess,
  onError,
  onClone,
}) => {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<{[key: string]: string}>({})

  // Reset form when modal opens or deck changes
  React.useEffect(() => {
    if (isOpen && deck) {
      setName(`${deck.name} 복사본`)
      setDescription(deck.description || '')
      setErrors({})
    }
  }, [isOpen, deck])

  const validateForm = (): boolean => {
    const newErrors: {[key: string]: string} = {}

    if (!name.trim()) {
      newErrors.name = '덱 이름을 입력해주세요.'
    } else if (name.trim().length < 2) {
      newErrors.name = '덱 이름은 최소 2글자 이상이어야 합니다.'
    } else if (name.trim().length > 100) {
      newErrors.name = '덱 이름은 100글자를 초과할 수 없습니다.'
    }

    if (description.length > 500) {
      newErrors.description = '설명은 500글자를 초과할 수 없습니다.'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!deck) return
    if (!validateForm()) return

    setLoading(true)
    try {
      await onClone(deck.id, name.trim(), description.trim() || undefined)
      onSuccess(`덱 "${name.trim()}"이 성공적으로 복제되었습니다.`)
      onClose()
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : '덱 복제에 실패했습니다.'
      onError(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  const handleClose = () => {
    if (!loading) {
      onClose()
    }
  }

  if (!isOpen || !deck) return null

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
              덱 복제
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

          {/* Source Deck Info */}
          <div className="bg-gray-50 rounded-lg p-4 mb-6">
            <div className="flex items-center space-x-3 mb-2">
              <h4 className="font-medium text-gray-900">복제할 덱</h4>
              <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                deck.is_public 
                  ? 'bg-blue-100 text-blue-800' 
                  : 'bg-gray-100 text-gray-800'
              }`}>
                {deck.is_public ? '공개' : '비공개'}
              </span>
            </div>
            <p className="text-gray-900 font-medium">{deck.name}</p>
            {deck.description && (
              <p className="text-sm text-gray-600 mt-1">{deck.description}</p>
            )}
            <div className="flex items-center space-x-4 mt-3 text-sm text-gray-500">
              <span>{deck.stats.word_count}개 단어</span>
              <span>•</span>
              <span>완료율 {deck.stats.completion_rate}%</span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* New Deck Name */}
            <div>
              <label htmlFor="clone-name" className="block text-sm font-medium text-gray-700 mb-1">
                새 덱 이름 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                id="clone-name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value)
                  if (errors.name) {
                    setErrors(prev => ({ ...prev, name: '' }))
                  }
                }}
                disabled={loading}
                className={`w-full px-3 py-2 border rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-gray-100 disabled:cursor-not-allowed ${
                  errors.name 
                    ? 'border-red-300 focus:border-red-500 focus:ring-red-500' 
                    : 'border-gray-300 focus:border-indigo-500'
                }`}
                placeholder="복제된 덱의 이름을 입력하세요"
                maxLength={100}
              />
              {errors.name && (
                <p className="mt-1 text-xs text-red-600">{errors.name}</p>
              )}
              <p className="mt-1 text-xs text-gray-500">
                {name.length}/100자
              </p>
            </div>

            {/* New Deck Description */}
            <div>
              <label htmlFor="clone-description" className="block text-sm font-medium text-gray-700 mb-1">
                설명 (선택사항)
              </label>
              <textarea
                id="clone-description"
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value)
                  if (errors.description) {
                    setErrors(prev => ({ ...prev, description: '' }))
                  }
                }}
                disabled={loading}
                rows={3}
                className={`w-full px-3 py-2 border rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-gray-100 disabled:cursor-not-allowed resize-none ${
                  errors.description 
                    ? 'border-red-300 focus:border-red-500 focus:ring-red-500' 
                    : 'border-gray-300 focus:border-indigo-500'
                }`}
                placeholder="복제된 덱에 대한 설명을 입력하세요"
                maxLength={500}
              />
              {errors.description && (
                <p className="mt-1 text-xs text-red-600">{errors.description}</p>
              )}
              <p className="mt-1 text-xs text-gray-500">
                {description.length}/500자
              </p>
            </div>

            {/* Clone Info */}
            <div className="bg-blue-50 rounded-lg p-4">
              <div className="flex items-start">
                <svg className="w-5 h-5 text-blue-600 mt-0.5 mr-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <div className="text-sm">
                  <p className="text-blue-800 font-medium mb-1">복제 정보</p>
                  <ul className="text-blue-700 space-y-1">
                    <li>• 모든 단어와 정의가 새 덱으로 복사됩니다</li>
                    <li>• 복제된 덱은 비공개로 생성됩니다</li>
                    <li>• 학습 진행률은 초기화됩니다</li>
                  </ul>
                </div>
              </div>
            </div>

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
                  '복제'
                )}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}

export default DeckCloneModal