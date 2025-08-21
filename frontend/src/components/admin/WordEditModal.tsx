import React, { useState, useEffect } from 'react'
import type { Word } from '../../types'
import { wordService } from '../../services'
import { Button, LoadingSpinner } from '../ui'

interface WordEditModalProps {
  word: Word
  token: string
  isOpen: boolean
  onClose: () => void
  onSuccess: (message: string) => void
  onError: (message: string) => void
}

const WordEditModal: React.FC<WordEditModalProps> = ({
  word,
  token,
  isOpen,
  onClose,
  onSuccess,
  onError,
}) => {
  const [formData, setFormData] = useState({
    word: '',
    korean_def: '',
    english_def: '',
    pronunciation: '',
    etymology: '',
    status: '',
    error_message: '',
  })
  const [loading, setLoading] = useState(false)

  // Initialize form data when word changes
  useEffect(() => {
    if (word) {
      setFormData({
        word: word.word || '',
        korean_def: word.korean_def || '',
        english_def: word.english_def || '',
        pronunciation: word.pronunciation || '',
        etymology: word.etymology || '',
        status: word.status || 'pending',
        error_message: word.error_message || '',
      })
    }
  }, [word])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.word.trim()) {
      onError('단어를 입력해주세요.')
      return
    }

    setLoading(true)
    try {
      await wordService.adminUpdateWord(token, word.id, formData)
      onSuccess('단어가 성공적으로 수정되었습니다.')
      onClose()
    } catch (err) {
      onError(err instanceof Error ? err.message : '단어 수정에 실패했습니다.')
    } finally {
      setLoading(false)
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: value
    }))
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:p-0">
        {/* Backdrop */}
        <div 
          className="fixed inset-0 transition-opacity bg-black bg-opacity-25"
          onClick={onClose}
        />

        {/* Modal */}
        <div className="relative inline-block w-full max-w-2xl p-6 my-8 overflow-hidden text-left align-middle transition-all transform bg-white shadow-xl rounded-lg">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-medium text-gray-900">
              단어 수정: {word.word}
            </h3>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600"
            >
              <span className="sr-only">닫기</span>
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Word */}
            <div>
              <label htmlFor="word" className="block text-sm font-medium text-gray-700 mb-1">
                단어 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                id="word"
                name="word"
                value={formData.word}
                onChange={handleChange}
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="English word"
              />
            </div>

            {/* Status */}
            <div>
              <label htmlFor="status" className="block text-sm font-medium text-gray-700 mb-1">
                상태
              </label>
              <select
                id="status"
                name="status"
                value={formData.status}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="pending">Pending</option>
                <option value="incomplete">Incomplete</option>
                <option value="complete">Complete</option>
                <option value="error">Error</option>
              </select>
            </div>

            {/* Korean Definition */}
            <div>
              <label htmlFor="korean_def" className="block text-sm font-medium text-gray-700 mb-1">
                한국어 정의
              </label>
              <textarea
                id="korean_def"
                name="korean_def"
                value={formData.korean_def}
                onChange={handleChange}
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="한국어 뜻과 설명"
              />
            </div>

            {/* English Definition */}
            <div>
              <label htmlFor="english_def" className="block text-sm font-medium text-gray-700 mb-1">
                영어 정의
              </label>
              <textarea
                id="english_def"
                name="english_def"
                value={formData.english_def}
                onChange={handleChange}
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="English definition"
              />
            </div>

            {/* Pronunciation */}
            <div>
              <label htmlFor="pronunciation" className="block text-sm font-medium text-gray-700 mb-1">
                발음
              </label>
              <input
                type="text"
                id="pronunciation"
                name="pronunciation"
                value={formData.pronunciation}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="/pronunciation/"
              />
            </div>

            {/* Etymology */}
            <div>
              <label htmlFor="etymology" className="block text-sm font-medium text-gray-700 mb-1">
                어원
              </label>
              <textarea
                id="etymology"
                name="etymology"
                value={formData.etymology}
                onChange={handleChange}
                rows={2}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="Etymology information"
              />
            </div>

            {/* Error Message (only show if status is error) */}
            {formData.status === 'error' && (
              <div>
                <label htmlFor="error_message" className="block text-sm font-medium text-red-700 mb-1">
                  오류 메시지
                </label>
                <textarea
                  id="error_message"
                  name="error_message"
                  value={formData.error_message}
                  onChange={handleChange}
                  rows={2}
                  className="w-full px-3 py-2 border border-red-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent"
                  placeholder="오류 상세 내용"
                />
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex justify-end space-x-3 pt-4">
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
                className="min-w-[100px]"
              >
                {loading ? <LoadingSpinner size="sm" /> : '저장'}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}

export default WordEditModal