import { useState, useCallback, useMemo } from 'react'

interface UseSelectionProps<T> {
  items?: T[]
  getItemId?: (item: T) => number | string
}

interface UseSelectionResult<T> {
  selectedIds: Set<number | string>
  selectedItems: T[]
  isSelected: (id: number | string) => boolean
  isAllSelected: boolean
  isSomeSelected: boolean
  select: (id: number | string) => void
  deselect: (id: number | string) => void
  toggle: (id: number | string) => void
  selectAll: () => void
  deselectAll: () => void
  toggleAll: () => void
  setSelected: (ids: Set<number | string>) => void
}

export function useSelection<T>({
  items = [],
  getItemId = (item: any) => item.id,
}: UseSelectionProps<T> = {}): UseSelectionResult<T> {
  const [selectedIds, setSelectedIds] = useState<Set<number | string>>(new Set())

  const selectedItems = useMemo(() => {
    return items.filter(item => selectedIds.has(getItemId(item)))
  }, [items, selectedIds, getItemId])

  const isSelected = useCallback((id: number | string) => {
    return selectedIds.has(id)
  }, [selectedIds])

  const isAllSelected = useMemo(() => {
    return items.length > 0 && items.every(item => selectedIds.has(getItemId(item)))
  }, [items, selectedIds, getItemId])

  const isSomeSelected = useMemo(() => {
    return items.some(item => selectedIds.has(getItemId(item)))
  }, [items, selectedIds, getItemId])

  const select = useCallback((id: number | string) => {
    setSelectedIds(prev => new Set([...prev, id]))
  }, [])

  const deselect = useCallback((id: number | string) => {
    setSelectedIds(prev => {
      const newSet = new Set(prev)
      newSet.delete(id)
      return newSet
    })
  }, [])

  const toggle = useCallback((id: number | string) => {
    setSelectedIds(prev => {
      const newSet = new Set(prev)
      if (newSet.has(id)) {
        newSet.delete(id)
      } else {
        newSet.add(id)
      }
      return newSet
    })
  }, [])

  const selectAll = useCallback(() => {
    const allIds = items.map(getItemId)
    setSelectedIds(new Set(allIds))
  }, [items, getItemId])

  const deselectAll = useCallback(() => {
    setSelectedIds(new Set())
  }, [])

  const toggleAll = useCallback(() => {
    if (isAllSelected) {
      deselectAll()
    } else {
      selectAll()
    }
  }, [isAllSelected, selectAll, deselectAll])

  const setSelected = useCallback((ids: Set<number | string>) => {
    setSelectedIds(ids)
  }, [])

  return {
    selectedIds,
    selectedItems,
    isSelected,
    isAllSelected,
    isSomeSelected,
    select,
    deselect,
    toggle,
    selectAll,
    deselectAll,
    toggleAll,
    setSelected,
  }
}