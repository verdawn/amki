import React, { useState } from 'react'
import { Play, Loader, CheckCircle, XCircle, TestTube } from 'lucide-react'
import { WordDefinitionRequest, WordDefinitionResponse } from '../types'

interface ApiTesterProps {
  onTestComplete: () => void
}

const ApiTester: React.FC<ApiTesterProps> = ({ onTestComplete }) => {
  const [word, setWord] = useState('example')
  const [languageMode, setLanguageMode] = useState<'korean' | 'english' | 'both'>('korean')
  const [loading, setLoading] = useState(false)
  const [response, setResponse] = useState<{
    success: boolean
    data: any
    responseTime: number
  } | null>(null)

  const testDefinition = async () => {
    if (!word.trim()) {
      alert('단어를 입력해주세요.')
      return
    }

    setLoading(true)
    setResponse(null)

    const requestData: WordDefinitionRequest = {
      word: word.trim(),
      language_mode: languageMode,
      include_etymology: true,
      include_examples: true
    }

    const startTime = Date.now()

    try {
      const response = await fetch('/api/v1/generate-definition', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(requestData)
      })

      const endTime = Date.now()
      const responseTime = endTime - startTime

      if (response.ok) {
        const data: WordDefinitionResponse = await response.json()
        setResponse({
          success: true,
          data,
          responseTime
        })
      } else {
        const errorData = await response.text()
        setResponse({
          success: false,
          data: errorData,
          responseTime
        })
      }
    } catch (error) {
      const endTime = Date.now()
      setResponse({
        success: false,
        data: `연결 오류: ${error instanceof Error ? error.message : '알 수 없는 오류'}`,
        responseTime: endTime - startTime
      })
    } finally {
      setLoading(false)
      // Refresh metrics after test
      setTimeout(onTestComplete, 1000)
    }
  }

  const formatResponse = (data: any, success: boolean) => {
    if (success && typeof data === 'object') {
      return JSON.stringify(data, null, 2)
    }
    return typeof data === 'string' ? data : JSON.stringify(data, null, 2)
  }

  const getResponseIcon = () => {
    if (!response) return null
    return response.success ? (
      <CheckCircle className="text-green-500" size={20} />
    ) : (
      <XCircle className="text-red-500" size={20} />
    )
  }

  return (
    <div className="card p-6">
      <h3 className="text-xl font-semibold text-gray-900 mb-6 flex items-center gap-2">
        <TestTube className="text-primary-600" size={24} />
        API 테스트
      </h3>

      {/* Test Form */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            테스트할 단어
          </label>
          <input
            type="text"
            value={word}
            onChange={(e) => setWord(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            placeholder="예: example, hello, world"
            disabled={loading}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            언어 모드
          </label>
          <select
            value={languageMode}
            onChange={(e) => setLanguageMode(e.target.value as 'korean' | 'english' | 'both')}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            disabled={loading}
          >
            <option value="korean">한국어 모드</option>
            <option value="english">영어 모드</option>
            <option value="both">이중 모드</option>
          </select>
        </div>

        <div className="flex items-end">
          <button
            onClick={testDefinition}
            disabled={loading || !word.trim()}
            className="w-full btn-primary flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <>
                <Loader className="animate-spin" size={16} />
                테스트 중...
              </>
            ) : (
              <>
                <Play size={16} />
                정의 생성
              </>
            )}
          </button>
        </div>
      </div>

      {/* Response Display */}
      {response && (
        <div className="space-y-4">
          {/* Response Header */}
          <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
            <div className="flex items-center gap-2">
              {getResponseIcon()}
              <span className="font-medium">
                {response.success ? '성공' : '실패'} 
                ({response.responseTime}ms)
              </span>
            </div>
            
            <div className="text-sm text-gray-500">
              {new Date().toLocaleTimeString('ko-KR')}
            </div>
          </div>

          {/* Response Body */}
          <div className="bg-gray-900 text-gray-100 rounded-lg p-4 overflow-x-auto">
            <pre className="text-sm whitespace-pre-wrap">
              {response.success ? '✅ ' : '❌ '}
              {formatResponse(response.data, response.success)}
            </pre>
          </div>

          {/* Response Summary for Success */}
          {response.success && response.data && typeof response.data === 'object' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-green-50 rounded-lg">
              <div>
                <h4 className="font-medium text-green-800 mb-2">응답 정보</h4>
                <div className="text-sm text-green-700 space-y-1">
                  <div>단어: {response.data.word}</div>
                  <div>언어 모드: {response.data.language_mode}</div>
                  <div>모델: {response.data.model_used}</div>
                  <div>생성 시간: {new Date(response.data.generated_at).toLocaleString('ko-KR')}</div>
                </div>
              </div>
              
              <div>
                <h4 className="font-medium text-green-800 mb-2">내용 통계</h4>
                <div className="text-sm text-green-700 space-y-1">
                  {response.data.synonyms && (
                    <div>동의어: {response.data.synonyms.length}개</div>
                  )}
                  {response.data.antonyms && (
                    <div>반의어: {response.data.antonyms.length}개</div>
                  )}
                  {response.data.derivatives && (
                    <div>파생어: {response.data.derivatives.length}개</div>
                  )}
                  {response.data.examples && (
                    <div>예문: {response.data.examples.length}개</div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default ApiTester