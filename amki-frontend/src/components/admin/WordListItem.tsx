import React from 'react'
import type { Word } from '../../types'
import { Button } from '../ui'
import { analyzeWordDifficulty, getDifficultyColor, getDifficultyLabel } from '../../utils/wordDifficultyAnalyzer'

interface WordListItemProps {
  word: Word
  isSelected: boolean
  isExpanded: boolean
  onToggleSelect: () => void
  onToggleExpand: () => void
  onViewDetails: () => void
  onEdit: () => void
  onDelete: () => void
  onStatusUpdate: (status: string, errorMessage?: string) => void
}

const WordListItem: React.FC<WordListItemProps> = ({
  word,
  isSelected,
  isExpanded,
  onToggleSelect,
  onToggleExpand,
  onViewDetails,
  onEdit,
  onDelete,
  onStatusUpdate,
}) => {
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('ko-KR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    })
  }

  const getStatusBadge = (status: string) => {
    const statusConfig: Record<string, { label: string; color: string }> = {
      complete: { label: '완료', color: 'bg-green-100 text-green-800' },
      incomplete: { label: '불완전', color: 'bg-yellow-100 text-yellow-800' },
      pending: { label: '대기', color: 'bg-blue-100 text-blue-800' },
      error: { label: '오류', color: 'bg-red-100 text-red-800' },
    }
    
    const config = statusConfig[status] || { label: '알 수 없음', color: 'bg-gray-100 text-gray-800' }
    
    return (
      <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${config.color}`}>
        {config.label}
      </span>
    )
  }



  const hasExtendedInfo = word.pronunciation || word.etymology || 
    (word.synonyms && word.synonyms.length > 0) ||
    (word.antonyms && word.antonyms.length > 0) ||
    (word.derivatives && word.derivatives.length > 0)

  // Get primary word type from real data
  const getPrimaryWordType = () => {
    if (!word.word_types || word.word_types.length === 0) {
      return null
    }
    
    // Find primary type first
    const primaryType = word.word_types.find(wt => wt.is_primary)
    if (primaryType) {
      return primaryType.type
    }
    
    // If no primary type, return the first one
    return word.word_types[0].type
  }

  // Convert English POS to Korean
  const getKoreanPOS = (englishType: string) => {
    const posMap: Record<string, string> = {
      'noun': '명사',
      'verb': '동사', 
      'adjective': '형용사',
      'adverb': '부사',
      'pronoun': '대명사',
      'preposition': '전치사',
      'conjunction': '접속사',
      'interjection': '감탄사',
      'determiner': '한정사'
    }
    return posMap[englishType.toLowerCase()] || englishType
  }

  // No real monitoring data available
  const monitoringData = {
    totalUsers: 0,
    studyCount: 0,
    successRate: 0,
    avgDifficulty: '0.0',
    lastStudied: 0,
  }
  const primaryWordType = getPrimaryWordType()
  const wordTypeDisplay = primaryWordType ? getKoreanPOS(primaryWordType) : null
  
  // 난이도 분석
  const difficultyAnalysis = analyzeWordDifficulty(word)

  const completenessScore = () => {
    let score = 0
    let total = 5
    
    if (word.korean_def) score++
    if (word.english_def) score++
    if (word.pronunciation) score++
    if (word.etymology) score++
    if ((word.synonyms && word.synonyms.length > 0) || 
        (word.antonyms && word.antonyms.length > 0) || 
        (word.derivatives && word.derivatives.length > 0)) score++
    
    return { score, total, percentage: Math.round((score / total) * 100) }
  }

  const completeness = completenessScore()

  return (
    <li 
      className={`
        transition-all duration-150 hover:bg-gray-50 cursor-pointer
        ${isSelected ? 'bg-indigo-50 border-l-4 border-indigo-500' : 'border-l-4 border-transparent'}
      `}
      onClick={onToggleExpand}
    >
      <div className="px-4 lg:px-6 py-4">
        <div className="flex items-center justify-between">
          {/* Left side - Selection + Word info */}
          <div className="flex items-center space-x-4 min-w-0 flex-1">
            {/* Checkbox */}
            <label className="flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={isSelected}
                onChange={onToggleSelect}
                onClick={(e) => e.stopPropagation()}
                className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
              />
            </label>

            {/* Word Details */}
            <div className="min-w-0 flex-1">
              <div className="flex items-center space-x-3">
                <p className="text-sm font-medium text-gray-900 truncate">
                  {word.word}
                </p>
                {getStatusBadge(word.status)}
                
                {/* Word Type Badge */}
                {wordTypeDisplay && (
                  <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                    {wordTypeDisplay}
                  </span>
                )}
                
                {/* Difficulty Badge */}
                <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${getDifficultyColor(difficultyAnalysis.overallDifficulty)}`}>
                  {getDifficultyLabel(difficultyAnalysis.overallDifficulty)} {difficultyAnalysis.overallDifficulty}/10
                </span>
                
                {word.pronunciation && (
                  <span className="text-xs text-gray-500 italic">
                    /{word.pronunciation}/
                  </span>
                )}
              </div>
              
              {/* Monitoring Data Row */}
              <div className="mt-1 grid grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-1">
                <div className="flex items-center text-xs text-gray-600">
                  <svg className="w-3 h-3 mr-1 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                  <span className="font-medium">{monitoringData.totalUsers > 0 ? monitoringData.totalUsers : '정보 없음'}</span>
                  {monitoringData.totalUsers > 0 && <span className="ml-1 text-gray-500">명 학습</span>}
                </div>
                
                <div className="flex items-center text-xs text-gray-600">
                  <svg className="w-3 h-3 mr-1 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span className="font-medium">{monitoringData.successRate > 0 ? `${monitoringData.successRate}%` : '정보 없음'}</span>
                  {monitoringData.successRate > 0 && <span className="ml-1 text-gray-500">성공률</span>}
                </div>
                
                <div className="flex items-center text-xs text-gray-600">
                  <svg className="w-3 h-3 mr-1 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                  <span className="font-medium">{monitoringData.avgDifficulty !== '0.0' ? monitoringData.avgDifficulty : '정보 없음'}</span>
                  {monitoringData.avgDifficulty !== '0.0' && <span className="ml-1 text-gray-500">난이도</span>}
                </div>
                
                <div className="flex items-center text-xs text-gray-600">
                  <svg className="w-3 h-3 mr-1 text-purple-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span className="font-medium">{monitoringData.lastStudied > 0 ? `${monitoringData.lastStudied}일 전` : '정보 없음'}</span>
                  {monitoringData.lastStudied > 0 && <span className="ml-1 text-gray-500">마지막</span>}
                </div>
              </div>
              
              {/* Word Meta Stats Row */}
              <div className="flex items-center space-x-4 text-xs text-gray-500 mt-2">
                <span className="flex items-center">
                  <svg className="w-3 h-3 mr-1 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  생성 {formatDate(word.created_at)}
                </span>
                <span>•</span>
                <span className="flex items-center">
                  <svg className="w-3 h-3 mr-1 text-indigo-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                  완성도 {completeness.percentage}%
                </span>
                <span>•</span>
                <span className="flex items-center">
                  <svg className="w-3 h-3 mr-1 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z" />
                  </svg>
                  {monitoringData.studyCount > 0 ? `${monitoringData.studyCount}회 학습` : '학습 기록 없음'}
                </span>
                {hasExtendedInfo && (
                  <>
                    <span>•</span>
                    <span className="flex items-center">
                      <svg className={`w-3 h-3 mr-1 transition-transform ${isExpanded ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                      </svg>
                      {isExpanded ? '접기' : '펼치기'}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right side - Actions */}
          <div className="flex items-center space-x-2 ml-4" onClick={(e) => e.stopPropagation()}>
            <Button
              variant="ghost"
              size="sm"
              onClick={onViewDetails}
              className="text-gray-500 hover:text-indigo-600"
            >
              상세
            </Button>
            
            <Button
              variant="ghost"
              size="sm"
              onClick={onEdit}
              className="text-gray-500 hover:text-blue-600"
            >
              수정
            </Button>

            {word.status !== 'complete' && (
              <Button
                variant="success"
                size="sm"
                onClick={() => onStatusUpdate('complete')}
              >
                완료 처리
              </Button>
            )}

            {word.status !== 'error' && (
              <Button
                variant="danger"
                size="sm"
                onClick={() => onStatusUpdate('error', '관리자에 의해 오류 처리됨')}
              >
                오류 처리
              </Button>
            )}

            <Button
              variant="danger"
              size="sm"
              onClick={onDelete}
              className="text-red-500 hover:text-red-700"
            >
              삭제
            </Button>
          </div>
        </div>
        
        {/* Expanded Content */}
        {isExpanded && (
          <div className="mt-4 pl-8 border-l-2 border-gray-100">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Extended Definitions */}
              <div className="space-y-3">
                {word.etymology && (
                  <div className="bg-amber-50 rounded-lg p-3">
                    <h4 className="text-sm font-medium text-amber-800 mb-1">어원</h4>
                    <p className="text-sm text-amber-700">{word.etymology}</p>
                  </div>
                )}
                
                {word.synonyms && word.synonyms.length > 0 && (
                  <div className="bg-green-50 rounded-lg p-3">
                    <h4 className="text-sm font-medium text-green-800 mb-1">유의어</h4>
                    <div className="flex flex-wrap gap-1">
                      {word.synonyms.map((s, index) => (
                        <span key={index} className="inline-block bg-green-100 text-green-800 px-2 py-1 rounded text-xs">
                          {s.synonym}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                
                {word.antonyms && word.antonyms.length > 0 && (
                  <div className="bg-red-50 rounded-lg p-3">
                    <h4 className="text-sm font-medium text-red-800 mb-1">반의어</h4>
                    <div className="flex flex-wrap gap-1">
                      {word.antonyms.map((a, index) => (
                        <span key={index} className="inline-block bg-red-100 text-red-800 px-2 py-1 rounded text-xs">
                          {a.antonym}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Derivatives and Error Info */}
              <div className="space-y-3">
                {word.derivatives && word.derivatives.length > 0 && (
                  <div className="bg-purple-50 rounded-lg p-3">
                    <h4 className="text-sm font-medium text-purple-800 mb-1">파생어</h4>
                    <div className="space-y-1">
                      {word.derivatives.map((d, index) => (
                        <div key={index} className="flex items-center space-x-2">
                          <span className="text-sm text-purple-700">{d.derivative}</span>
                          <span className="text-xs text-purple-600 bg-purple-100 px-1 rounded">
                            {d.type}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {word.error_message && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                    <h4 className="text-sm font-medium text-red-800 mb-1">오류 메시지</h4>
                    <p className="text-sm text-red-700">{word.error_message}</p>
                  </div>
                )}

                {/* Completeness Progress */}
                <div className="bg-gray-50 rounded-lg p-3">
                  <h4 className="text-sm font-medium text-gray-800 mb-2">완성도</h4>
                  <div className="space-y-2">
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div 
                        className="bg-indigo-600 h-2 rounded-full transition-all duration-300"
                        style={{ width: `${completeness.percentage}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-xs text-gray-600">
                      <span>{completeness.score}/{completeness.total} 항목 완료</span>
                      <span>{completeness.percentage}%</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </li>
  )
}

export default WordListItem