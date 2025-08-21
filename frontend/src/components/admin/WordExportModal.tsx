import React, { useState, useEffect } from 'react'
import { Button } from '../ui'

interface ExportStats {
  totalWords: number
  exportedWords: number
  fileName: string
  fileSize: string
}

interface WordExportModalProps {
  isOpen: boolean
  onClose: () => void
  token: string
}

const WordExportModal: React.FC<WordExportModalProps> = ({
  isOpen,
  onClose,
  token
}) => {
  const [exportFormat, setExportFormat] = useState<'csv' | 'json' | 'txt'>('csv')
  const [exportOptions, setExportOptions] = useState({
    includeDefinitions: true,
    includeEtymology: true,
    includeSynonyms: true,
    includeAntonyms: true,
    includeDerivatives: true,
    includePronunciation: true,
    statusFilter: 'all' as 'all' | 'complete' | 'incomplete' | 'error' | 'pending',
    searchQuery: '',
    dateRange: {
      start: '',
      end: ''
    }
  })
  const [exporting, setExporting] = useState(false)
  const [exportStats, setExportStats] = useState<ExportStats | null>(null)
  const [error, setError] = useState('')
  const [previewCount, setPreviewCount] = useState<number | null>(null)

  if (!isOpen) return null

  useEffect(() => {
    if (isOpen) {
      fetchPreviewCount()
    }
  }, [isOpen, exportOptions.statusFilter, exportOptions.searchQuery, exportOptions.dateRange])

  const fetchPreviewCount = async () => {
    try {
      const params = new URLSearchParams()
      if (exportOptions.statusFilter !== 'all') {
        params.append('status', exportOptions.statusFilter)
      }
      if (exportOptions.searchQuery) {
        params.append('search', exportOptions.searchQuery)
      }
      if (exportOptions.dateRange.start) {
        params.append('start_date', exportOptions.dateRange.start)
      }
      if (exportOptions.dateRange.end) {
        params.append('end_date', exportOptions.dateRange.end)
      }

      const response = await fetch(`http://192.168.0.202:8081/admin/api/words/count?${params}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      if (response.ok) {
        const data = await response.json()
        setPreviewCount(data.count || 0)
      }
    } catch (err) {
      console.error('Failed to fetch preview count:', err)
    }
  }

  const handleExport = async () => {
    setExporting(true)
    setError('')
    setExportStats(null)

    try {
      const params = new URLSearchParams({
        format: exportFormat,
        include_definitions: exportOptions.includeDefinitions.toString(),
        include_etymology: exportOptions.includeEtymology.toString(),
        include_synonyms: exportOptions.includeSynonyms.toString(),
        include_antonyms: exportOptions.includeAntonyms.toString(),
        include_derivatives: exportOptions.includeDerivatives.toString(),
        include_pronunciation: exportOptions.includePronunciation.toString()
      })

      if (exportOptions.statusFilter !== 'all') {
        params.append('status', exportOptions.statusFilter)
      }
      if (exportOptions.searchQuery) {
        params.append('search', exportOptions.searchQuery)
      }
      if (exportOptions.dateRange.start) {
        params.append('start_date', exportOptions.dateRange.start)
      }
      if (exportOptions.dateRange.end) {
        params.append('end_date', exportOptions.dateRange.end)
      }

      const response = await fetch(`http://192.168.0.202:8081/admin/api/words/export?${params}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      if (response.ok) {
        const blob = await response.blob()
        const fileName = `amki_words_export_${new Date().toISOString().split('T')[0]}.${exportFormat}`
        const url = URL.createObjectURL(blob)
        
        const a = document.createElement('a')
        a.href = url
        a.download = fileName
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        URL.revokeObjectURL(url)

        setExportStats({
          totalWords: previewCount || 0,
          exportedWords: previewCount || 0,
          fileName,
          fileSize: formatFileSize(blob.size)
        })
      } else {
        const errorData = await response.json()
        setError(errorData.error || '내보내기에 실패했습니다.')
      }
    } catch (err) {
      setError('네트워크 오류가 발생했습니다.')
    } finally {
      setExporting(false)
    }
  }

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  const handleClose = () => {
    setExportStats(null)
    setError('')
    setPreviewCount(null)
    onClose()
  }

  const getFormatDescription = (format: string) => {
    switch (format) {
      case 'csv':
        return 'Excel 및 Google Sheets와 호환되는 쉼표로 구분된 값'
      case 'json':
        return '구조화된 데이터 형식, 개발자 및 프로그래밍 친화적'
      case 'txt':
        return '단순 텍스트 형식, 단어만 포함 (한 줄에 하나씩)'
      default:
        return ''
    }
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-25 overflow-y-auto h-full w-full z-50">
      <div className="relative top-10 mx-auto p-6 border w-11/12 max-w-4xl shadow-lg rounded-lg bg-white">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-gray-200">
          <div className="flex items-center space-x-3">
            <div className="h-10 w-10 rounded-lg bg-green-100 flex items-center justify-center">
              <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <div>
              <h3 className="text-xl font-semibold text-gray-900">단어 내보내기</h3>
              <p className="text-sm text-gray-500">단어 데이터를 다양한 형식으로 내보냅니다</p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="mt-6 space-y-6">
          {/* Preview Count */}
          {previewCount !== null && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <div className="flex items-center space-x-2">
                <svg className="w-5 h-5 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <span className="text-sm text-blue-900">
                  현재 필터 조건에서 <strong>{previewCount.toLocaleString()}개</strong>의 단어가 내보내집니다.
                </span>
              </div>
            </div>
          )}

          {/* Export Format Selection */}
          <div className="space-y-4">
            <h4 className="text-sm font-medium text-gray-700">내보내기 형식</h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {['csv', 'json', 'txt'].map((format) => (
                <label
                  key={format}
                  className={`relative flex flex-col p-4 border rounded-lg cursor-pointer hover:bg-gray-50 ${
                    exportFormat === format
                      ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-500'
                      : 'border-gray-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="format"
                    value={format}
                    checked={exportFormat === format}
                    onChange={(e) => setExportFormat(e.target.value as any)}
                    className="sr-only"
                    disabled={exporting}
                  />
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <span className="text-lg">
                        {format === 'csv' ? '📊' : format === 'json' ? '📄' : '📝'}
                      </span>
                      <span className="font-medium text-gray-900">{format.toUpperCase()}</span>
                    </div>
                    {exportFormat === format && (
                      <svg className="w-5 h-5 text-blue-500" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                      </svg>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 mt-1">{getFormatDescription(format)}</p>
                </label>
              ))}
            </div>
          </div>

          {/* Export Options */}
          <div className="space-y-4">
            <h4 className="text-sm font-medium text-gray-700">포함할 데이터</h4>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <label className="flex items-center space-x-3">
                <input
                  type="checkbox"
                  checked={exportOptions.includeDefinitions}
                  onChange={(e) => setExportOptions(prev => ({
                    ...prev,
                    includeDefinitions: e.target.checked
                  }))}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  disabled={exporting || exportFormat === 'txt'}
                />
                <span className="text-sm text-gray-700">정의</span>
              </label>

              <label className="flex items-center space-x-3">
                <input
                  type="checkbox"
                  checked={exportOptions.includePronunciation}
                  onChange={(e) => setExportOptions(prev => ({
                    ...prev,
                    includePronunciation: e.target.checked
                  }))}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  disabled={exporting || exportFormat === 'txt'}
                />
                <span className="text-sm text-gray-700">발음</span>
              </label>

              <label className="flex items-center space-x-3">
                <input
                  type="checkbox"
                  checked={exportOptions.includeEtymology}
                  onChange={(e) => setExportOptions(prev => ({
                    ...prev,
                    includeEtymology: e.target.checked
                  }))}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  disabled={exporting || exportFormat === 'txt'}
                />
                <span className="text-sm text-gray-700">어원</span>
              </label>

              <label className="flex items-center space-x-3">
                <input
                  type="checkbox"
                  checked={exportOptions.includeSynonyms}
                  onChange={(e) => setExportOptions(prev => ({
                    ...prev,
                    includeSynonyms: e.target.checked
                  }))}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  disabled={exporting || exportFormat === 'txt'}
                />
                <span className="text-sm text-gray-700">유의어</span>
              </label>

              <label className="flex items-center space-x-3">
                <input
                  type="checkbox"
                  checked={exportOptions.includeAntonyms}
                  onChange={(e) => setExportOptions(prev => ({
                    ...prev,
                    includeAntonyms: e.target.checked
                  }))}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  disabled={exporting || exportFormat === 'txt'}
                />
                <span className="text-sm text-gray-700">반의어</span>
              </label>

              <label className="flex items-center space-x-3">
                <input
                  type="checkbox"
                  checked={exportOptions.includeDerivatives}
                  onChange={(e) => setExportOptions(prev => ({
                    ...prev,
                    includeDerivatives: e.target.checked
                  }))}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  disabled={exporting || exportFormat === 'txt'}
                />
                <span className="text-sm text-gray-700">파생어</span>
              </label>
            </div>
          </div>

          {/* Filter Options */}
          <div className="space-y-4">
            <h4 className="text-sm font-medium text-gray-700">필터 옵션</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">상태</label>
                <select
                  value={exportOptions.statusFilter}
                  onChange={(e) => setExportOptions(prev => ({
                    ...prev,
                    statusFilter: e.target.value as any
                  }))}
                  className="w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                  disabled={exporting}
                >
                  <option value="all">모든 상태</option>
                  <option value="complete">완료</option>
                  <option value="incomplete">불완전</option>
                  <option value="error">오류</option>
                  <option value="pending">대기</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">검색</label>
                <input
                  type="text"
                  value={exportOptions.searchQuery}
                  onChange={(e) => setExportOptions(prev => ({
                    ...prev,
                    searchQuery: e.target.value
                  }))}
                  placeholder="단어 검색..."
                  className="w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                  disabled={exporting}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">시작 날짜</label>
                <input
                  type="date"
                  value={exportOptions.dateRange.start}
                  onChange={(e) => setExportOptions(prev => ({
                    ...prev,
                    dateRange: { ...prev.dateRange, start: e.target.value }
                  }))}
                  className="w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                  disabled={exporting}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">종료 날짜</label>
                <input
                  type="date"
                  value={exportOptions.dateRange.end}
                  onChange={(e) => setExportOptions(prev => ({
                    ...prev,
                    dateRange: { ...prev.dateRange, end: e.target.value }
                  }))}
                  className="w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                  disabled={exporting}
                />
              </div>
            </div>
          </div>

          {/* Error Display */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <div className="flex items-start space-x-2">
                <svg className="w-5 h-5 text-red-500 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <p className="text-sm text-red-700">{error}</p>
              </div>
            </div>
          )}

          {/* Export Results */}
          {exportStats && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4">
              <h4 className="text-sm font-medium text-green-900 mb-3">내보내기 완료</h4>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="text-center">
                  <div className="text-lg font-semibold text-green-700">{exportStats.exportedWords}</div>
                  <div className="text-xs text-green-600">내보낸 단어</div>
                </div>
                <div className="text-center">
                  <div className="text-lg font-semibold text-blue-700">{exportStats.fileName.split('.')[1]?.toUpperCase()}</div>
                  <div className="text-xs text-blue-600">형식</div>
                </div>
                <div className="text-center">
                  <div className="text-lg font-semibold text-purple-700">{exportStats.fileSize}</div>
                  <div className="text-xs text-purple-600">파일 크기</div>
                </div>
                <div className="text-center">
                  <div className="text-lg font-semibold text-indigo-700">✓</div>
                  <div className="text-xs text-indigo-600">다운로드됨</div>
                </div>
              </div>
            </div>
          )}

          {/* Progress Indicator */}
          {exporting && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <div className="flex items-center space-x-3">
                <svg className="animate-spin h-5 w-5 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                <div>
                  <p className="text-sm font-medium text-blue-900">데이터를 내보내는 중...</p>
                  <p className="text-xs text-blue-700">잠시만 기다려주세요.</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="mt-8 flex justify-end space-x-3 pt-4 border-t border-gray-200">
          <Button variant="ghost" onClick={handleClose} disabled={exporting}>
            {exportStats ? '완료' : '취소'}
          </Button>
          {!exportStats && (
            <Button
              variant="primary"
              onClick={handleExport}
              disabled={exporting || previewCount === 0}
            >
              {exporting ? '내보내는 중...' : '내보내기 시작'}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

export default WordExportModal