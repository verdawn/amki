import React from 'react'
import { Button } from '../ui'
import type { Word } from '../../types'

interface WordDetailModalProps {
  word: Word
  isOpen: boolean
  onClose: () => void
  onEdit: () => void
}

const WordDetailModal: React.FC<WordDetailModalProps> = ({
  word,
  isOpen,
  onClose,
  onEdit,
}) => {
  if (!isOpen) return null

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('ko-KR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      complete: 'bg-green-100 text-green-800',
      incomplete: 'bg-yellow-100 text-yellow-800',
      pending: 'bg-blue-100 text-blue-800',
      error: 'bg-red-100 text-red-800',
    }
    return colors[status] || 'bg-gray-100 text-gray-800'
  }

  const getStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      complete: '완료',
      incomplete: '불완전',
      pending: '대기',
      error: '오류',
    }
    return labels[status] || '알 수 없음'
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-25 overflow-y-auto h-full w-full z-50">
      <div className="relative top-10 mx-auto p-5 border w-11/12 max-w-4xl shadow-lg rounded-lg bg-white">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-gray-200">
          <div className="flex items-center space-x-4">
            <div className="h-12 w-12 rounded-lg bg-indigo-100 flex items-center justify-center">
              <span className="text-indigo-600 font-bold text-lg">
                {word.word.charAt(0).toUpperCase()}
              </span>
            </div>
            <div>
              <h3 className="text-xl font-semibold text-gray-900">
                {word.word}
                {word.pronunciation && (
                  <span className="ml-3 text-base text-gray-500 italic">
                    /{word.pronunciation}/
                  </span>
                )}
              </h3>
              <div className="flex items-center space-x-3 mt-1">
                <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(word.status)}`}>
                  {getStatusLabel(word.status)}
                </span>
                <span className="text-sm text-gray-500">
                  생성: {formatDate(word.created_at)}
                </span>
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="mt-6 space-y-6">
          {/* Word Definitions */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Korean Definition */}
            {word.korean_def && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h5 className="font-medium text-blue-900 mb-2">🇰🇷 한국어 정의</h5>
                <p className="text-blue-800">{word.korean_def}</p>
              </div>
            )}

            {/* English Definition */}
            {word.english_def && (
              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <h5 className="font-medium text-green-900 mb-2">🇺🇸 영어 정의</h5>
                <p className="text-green-800">{word.english_def}</p>
              </div>
            )}
          </div>

          {/* Etymology */}
          {word.etymology && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
              <h5 className="font-medium text-amber-900 mb-2">📚 어원</h5>
              <p className="text-amber-800">{word.etymology}</p>
            </div>
          )}

          {/* Synonyms */}
          {word.synonyms && word.synonyms.length > 0 && (
            <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
              <h5 className="font-medium text-purple-900 mb-3">🔗 유의어</h5>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                {word.synonyms.map((s, index) => (
                  <span key={index} className="bg-purple-100 text-purple-800 px-3 py-1 rounded-lg text-sm">
                    {s.synonym}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Antonyms */}
          {word.antonyms && word.antonyms.length > 0 && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <h5 className="font-medium text-red-900 mb-3">↔️ 반의어</h5>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                {word.antonyms.map((a, index) => (
                  <span key={index} className="bg-red-100 text-red-800 px-3 py-1 rounded-lg text-sm">
                    {a.antonym}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Derivatives */}
          {word.derivatives && word.derivatives.length > 0 && (
            <div className="bg-violet-50 border border-violet-200 rounded-lg p-4">
              <h5 className="font-medium text-violet-900 mb-3">🌿 파생어</h5>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {word.derivatives.map((d, index) => (
                  <div key={index} className="flex items-center justify-between bg-violet-100 px-3 py-2 rounded-lg">
                    <span className="text-violet-800 font-medium">{d.derivative}</span>
                    <span className="text-xs text-violet-600 bg-violet-200 px-2 py-1 rounded">
                      {d.type}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Error Message */}
          {word.error_message && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <h5 className="font-medium text-red-900 mb-2">⚠️ 오류 정보</h5>
              <p className="text-red-800">{word.error_message}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="mt-8 flex justify-end space-x-3 pt-4 border-t border-gray-200">
          <Button variant="ghost" onClick={onClose}>
            닫기
          </Button>
          <Button variant="primary" onClick={onEdit}>
            단어 수정
          </Button>
        </div>
      </div>
    </div>
  )
}

export default WordDetailModal