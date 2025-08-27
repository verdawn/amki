import { useState, useCallback, useEffect } from 'react'

interface UseMessagesProps {
  successDuration?: number
  errorDuration?: number
}

interface UseMessagesResult {
  success: string
  error: string
  showSuccess: (message: string) => void
  showError: (message: string) => void
  clearSuccess: () => void
  clearError: () => void
  clearAll: () => void
}

export function useMessages({
  successDuration = 5000,
  errorDuration = 10000,
}: UseMessagesProps = {}): UseMessagesResult {
  const [success, setSuccess] = useState('')
  const [error, setError] = useState('')

  const showSuccess = useCallback((message: string) => {
    setSuccess(message)
    setError('') // Clear error when showing success
  }, [])

  const showError = useCallback((message: string) => {
    setError(message)
    setSuccess('') // Clear success when showing error
  }, [])

  const clearSuccess = useCallback(() => {
    setSuccess('')
  }, [])

  const clearError = useCallback(() => {
    setError('')
  }, [])

  const clearAll = useCallback(() => {
    setSuccess('')
    setError('')
  }, [])

  // Auto-clear success message
  useEffect(() => {
    if (success && successDuration > 0) {
      const timer = setTimeout(() => {
        setSuccess('')
      }, successDuration)
      return () => clearTimeout(timer)
    }
  }, [success, successDuration])

  // Auto-clear error message
  useEffect(() => {
    if (error && errorDuration > 0) {
      const timer = setTimeout(() => {
        setError('')
      }, errorDuration)
      return () => clearTimeout(timer)
    }
  }, [error, errorDuration])

  return {
    success,
    error,
    showSuccess,
    showError,
    clearSuccess,
    clearError,
    clearAll,
  }
}