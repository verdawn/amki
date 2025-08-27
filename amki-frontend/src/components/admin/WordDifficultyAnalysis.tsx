import React from 'react'
import type { Word, WordDifficultyAnalysis, WordLearningMetrics } from '../../types'
import { analyzeWordDifficulty, generateLearningMetrics, getDifficultyColor, getDifficultyLabel } from '../../utils/wordDifficultyAnalyzer'

interface WordDifficultyAnalysisProps {
  word: Word
}

const WordDifficultyAnalysisComponent: React.FC<WordDifficultyAnalysisProps> = ({ word }) => {
  const analysis = analyzeWordDifficulty(word)
  const metrics = generateLearningMetrics(word, analysis)

  return (
    <div className="space-y-6">
      {/* 난이도 개요 */}
      <div className="bg-white rounded-lg border border-gray-200 p-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900">난이도 분석</h3>
          <div className="flex items-center space-x-2">
            <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${getDifficultyColor(analysis.overallDifficulty)}`}>
              {getDifficultyLabel(analysis.overallDifficulty)}
            </span>
            <span className="text-sm text-gray-500">
              {analysis.overallDifficulty}/10
            </span>
          </div>
        </div>

        {/* 난이도 진행바 */}
        <div className="mb-4">
          <div className="flex justify-between text-xs text-gray-500 mb-1">
            <span>쉬움</span>
            <span>어려움</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div 
              className={`h-2 rounded-full transition-all duration-300 ${
                analysis.overallDifficulty <= 3 ? 'bg-green-500' :
                analysis.overallDifficulty <= 6 ? 'bg-yellow-500' :
                analysis.overallDifficulty <= 8 ? 'bg-orange-500' : 'bg-red-500'
              }`}
              style={{ width: `${(analysis.overallDifficulty / 10) * 100}%` }}
            />
          </div>
        </div>

        {/* 난이도 요인 */}
        {analysis.difficultyFactors.length > 0 && (
          <div className="mb-4">
            <h4 className="text-sm font-medium text-gray-700 mb-2">난이도 요인</h4>
            <div className="flex flex-wrap gap-2">
              {analysis.difficultyFactors.map((factor, index) => (
                <span 
                  key={index}
                  className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-gray-100 text-gray-700"
                >
                  {factor}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 상세 분석 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* 언어학적 특성 */}
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <h4 className="text-md font-semibold text-gray-900 mb-3">언어학적 특성</h4>
          <div className="space-y-3">
            <div className="flex justify-between">
              <span className="text-sm text-gray-600">글자 수</span>
              <span className="text-sm font-medium">{analysis.letterCount}자</span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-gray-600">음절 수</span>
              <span className="text-sm font-medium">{analysis.syllableCount}음절</span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-gray-600">일반성</span>
              <span className={`text-sm font-medium ${analysis.isCommonWord ? 'text-green-600' : 'text-orange-600'}`}>
                {analysis.isCommonWord ? '일반적' : '전문적'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-gray-600">발음 난이도</span>
              <span className={`text-sm font-medium ${
                analysis.pronunciationDifficulty === 'easy' ? 'text-green-600' :
                analysis.pronunciationDifficulty === 'medium' ? 'text-yellow-600' : 'text-red-600'
              }`}>
                {analysis.pronunciationDifficulty === 'easy' ? '쉬움' :
                 analysis.pronunciationDifficulty === 'medium' ? '보통' : '어려움'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-gray-600">의미 복잡성</span>
              <span className={`text-sm font-medium ${
                analysis.semanticComplexity === 'low' ? 'text-green-600' :
                analysis.semanticComplexity === 'medium' ? 'text-yellow-600' : 'text-red-600'
              }`}>
                {analysis.semanticComplexity === 'low' ? '단순' :
                 analysis.semanticComplexity === 'medium' ? '보통' : '복잡'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-gray-600">문법적 복잡성</span>
              <span className={`text-sm font-medium ${analysis.hasComplexSyntax ? 'text-orange-600' : 'text-green-600'}`}>
                {analysis.hasComplexSyntax ? '복잡' : '단순'}
              </span>
            </div>
          </div>
        </div>

        {/* 학습 메트릭 */}
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <h4 className="text-md font-semibold text-gray-900 mb-3">학습 메트릭</h4>
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">평균 성공률</span>
              <div className="flex items-center space-x-2">
                <div className="w-16 bg-gray-200 rounded-full h-2">
                  <div 
                    className="bg-blue-500 h-2 rounded-full"
                    style={{ width: `${metrics.averageSuccessRate}%` }}
                  />
                </div>
                <span className="text-sm font-medium">{metrics.averageSuccessRate}%</span>
              </div>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-gray-600">평균 학습 시간</span>
              <span className="text-sm font-medium">{metrics.averageStudyTime}초</span>
            </div>
            
            {/* 일반적인 실수 */}
            {metrics.commonMistakes.length > 0 && (
              <div>
                <span className="text-sm text-gray-600 block mb-1">일반적인 실수</span>
                <div className="flex flex-wrap gap-1">
                  {metrics.commonMistakes.map((mistake, index) => (
                    <span 
                      key={index}
                      className="inline-flex items-center px-2 py-1 rounded-md text-xs bg-red-50 text-red-700"
                    >
                      {mistake}
                    </span>
                  ))}
                </div>
              </div>
            )}
            
            {/* 추천 학습 방법 */}
            {metrics.suggestedStudyMethods.length > 0 && (
              <div>
                <span className="text-sm text-gray-600 block mb-1">추천 학습법</span>
                <div className="flex flex-wrap gap-1">
                  {metrics.suggestedStudyMethods.map((method, index) => (
                    <span 
                      key={index}
                      className="inline-flex items-center px-2 py-1 rounded-md text-xs bg-blue-50 text-blue-700"
                    >
                      {method}
                    </span>
                  ))}
                </div>
              </div>
            )}
            
            {/* 유사한 단어 */}
            {metrics.similarWords.length > 0 && (
              <div>
                <span className="text-sm text-gray-600 block mb-1">유사한 단어</span>
                <div className="flex flex-wrap gap-1">
                  {metrics.similarWords.map((similarWord, index) => (
                    <span 
                      key={index}
                      className="inline-flex items-center px-2 py-1 rounded-md text-xs bg-green-50 text-green-700"
                    >
                      {similarWord}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 학습 권장사항 */}
      <div className="bg-blue-50 rounded-lg border border-blue-200 p-4">
        <div className="flex items-start space-x-3">
          <svg className="w-5 h-5 text-blue-500 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div>
            <h4 className="text-sm font-semibold text-blue-900 mb-1">학습 권장사항</h4>
            <div className="text-sm text-blue-800">
              {analysis.overallDifficulty <= 3 ? (
                <p>이 단어는 비교적 쉬운 편입니다. 기본적인 반복 학습으로도 충분히 습득할 수 있습니다.</p>
              ) : analysis.overallDifficulty <= 6 ? (
                <p>보통 난이도의 단어입니다. 예문과 함께 학습하고 주기적으로 복습하는 것이 좋습니다.</p>
              ) : analysis.overallDifficulty <= 8 ? (
                <p>어려운 단어입니다. 발음 연습과 어원 학습을 병행하고, 자주 복습하세요.</p>
              ) : (
                <p>매우 어려운 단어입니다. 충분한 시간을 투자하여 다양한 학습 방법을 활용하세요.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default WordDifficultyAnalysisComponent