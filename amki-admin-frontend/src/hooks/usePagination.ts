import { useState, useCallback, useMemo } from 'react'

interface UsePaginationProps {
  initialPage?: number
  initialLimit?: number
  totalItems?: number
}

interface UsePaginationResult {
  currentPage: number
  itemsPerPage: number
  totalPages: number
  offset: number
  hasNextPage: boolean
  hasPrevPage: boolean
  goToPage: (page: number) => void
  nextPage: () => void
  prevPage: () => void
  setItemsPerPage: (limit: number) => void
  setTotalItems: (total: number) => void
  reset: () => void
}

export function usePagination({
  initialPage = 1,
  initialLimit = 20,
  totalItems = 0,
}: UsePaginationProps = {}): UsePaginationResult {
  const [currentPage, setCurrentPage] = useState(initialPage)
  const [itemsPerPage, setItemsPerPageState] = useState(initialLimit)
  const [total, setTotal] = useState(totalItems)

  const totalPages = useMemo(() => {
    return Math.ceil(total / itemsPerPage)
  }, [total, itemsPerPage])

  const offset = useMemo(() => {
    return (currentPage - 1) * itemsPerPage
  }, [currentPage, itemsPerPage])

  const hasNextPage = currentPage < totalPages
  const hasPrevPage = currentPage > 1

  const goToPage = useCallback((page: number) => {
    const validPage = Math.max(1, Math.min(page, totalPages || 1))
    setCurrentPage(validPage)
  }, [totalPages])

  const nextPage = useCallback(() => {
    if (hasNextPage) {
      setCurrentPage(prev => prev + 1)
    }
  }, [hasNextPage])

  const prevPage = useCallback(() => {
    if (hasPrevPage) {
      setCurrentPage(prev => prev - 1)
    }
  }, [hasPrevPage])

  const setItemsPerPage = useCallback((limit: number) => {
    setItemsPerPageState(limit)
    setCurrentPage(1) // Reset to first page when changing limit
  }, [])

  const setTotalItems = useCallback((newTotal: number) => {
    setTotal(newTotal)
  }, [])

  const reset = useCallback(() => {
    setCurrentPage(initialPage)
    setItemsPerPageState(initialLimit)
    setTotal(totalItems)
  }, [initialPage, initialLimit, totalItems])

  return {
    currentPage,
    itemsPerPage,
    totalPages,
    offset,
    hasNextPage,
    hasPrevPage,
    goToPage,
    nextPage,
    prevPage,
    setItemsPerPage,
    setTotalItems,
    reset,
  }
}