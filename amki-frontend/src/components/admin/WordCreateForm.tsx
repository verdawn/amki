import React, { useState } from 'react'
import { wordService } from '../../services'
import { Button, LoadingSpinner } from '../ui'

interface WordCreateFormProps {
  token: string
  onSuccess: () => void
  onError: (message: string) => void
}

const WordCreateForm: React.FC<WordCreateFormProps> = ({ token, onSuccess, onError }) => {
  const [word, setWord] = useState('')
  const [creating, setCreating] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!word.trim()) {
      onError('단어를 입력해주세요.')
      return
    }

    setCreating(true)
    
    try {
      await wordService.adminCreateWord(token, word.trim())
      setWord('')
      onSuccess()
    } catch (err) {
      onError(err instanceof Error ? err.message : '단어 생성 실패')
    } finally {
      setCreating(false)
    }
  }

  const handleClear = () => {
    setWord('')
  }

  return (
    <div className="bg-white shadow rounded-lg mb-6 p-4 sm:p-6">
      <h3 className="text-lg sm:text-xl font-medium text-gray-900 mb-4">Add New Word</h3>
      
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex flex-col space-y-3 sm:flex-row sm:space-y-0 sm:space-x-4">
          <div className="flex-1">
            <input
              type="text"
              value={word}
              onChange={(e) => setWord(e.target.value)}
              placeholder="Enter English word..."
              className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 text-sm px-3 py-3 sm:py-2 border"
              required
              disabled={creating}
            />
          </div>
          <div className="flex space-x-2 sm:min-w-0">
            <Button
              type="submit"
              variant="primary"
              loading={creating}
              disabled={!word.trim()}
            >
              {creating ? 'Adding...' : 'Add Word'}
            </Button>
            {word && (
              <Button
                type="button"
                variant="secondary"
                onClick={handleClear}
                disabled={creating}
              >
                Clear
              </Button>
            )}
          </div>
        </div>
      </form>
      
      {creating && (
        <div className="mt-4 text-sm text-gray-600">
          <div className="flex items-center space-x-2">
            <LoadingSpinner size="sm" text="" />
            <span>Generating definitions using AI...</span>
          </div>
        </div>
      )}
    </div>
  )
}

export default WordCreateForm