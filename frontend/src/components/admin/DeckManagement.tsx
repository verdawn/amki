import React, { useState, useEffect } from 'react'
import { useAdmin } from '../../contexts'
import { deckService } from '../../services'
import { useApi, useMessages } from '../../hooks'
import { Button, LoadingSpinner, Message } from '../ui'
import type { Deck } from '../../types'

const DeckManagement: React.FC = () => {
  const { token } = useAdmin()
  const [selectedDeck, setSelectedDeck] = useState<Deck | null>(null)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [showFileUpload, setShowFileUpload] = useState(false)
  const [newDeck, setNewDeck] = useState({
    name: '',
    description: '',
    is_public: false
  })
  const [fileUpload, setFileUpload] = useState({
    file: null as File | null,
    name: '',
    description: '',
    word_count: 100
  })
  const [loading, setLoading] = useState(false)
  const { error, success, showError, showSuccess } = useMessages()

  const { data: deckData, loading: fetchLoading, execute: fetchDecks } = useApi(
    () => deckService.getAllDecks(token!)
  )

  useEffect(() => {
    fetchDecks()
  }, [])

  const handleDeleteDeck = async (deckId: number) => {
    if (!confirm('정말로 이 덱을 삭제하시겠습니까?')) return

    try {
      await deckService.adminDeleteDeck(token!, deckId)
      showSuccess('덱이 삭제되었습니다.')
      fetchDecks()
    } catch (err) {
      showError(err instanceof Error ? err.message : '덱 삭제 실패')
    }
  }

  const fetchDeckDetails = async (deckId: number) => {
    try {
      const deckDetails = await deckService.getDeckById(token!, deckId)
      setSelectedDeck(deckDetails)
    } catch (err) {
      showError(err instanceof Error ? err.message : '덱 상세 조회 실패')
    }
  }

  const handleCreateDeck = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      await deckService.createPublicDeck(token!, newDeck)
      showSuccess('덱이 성공적으로 생성되었습니다.')
      setNewDeck({ name: '', description: '', is_public: false })
      setShowCreateForm(false)
      fetchDecks()
    } catch (err) {
      showError(err instanceof Error ? err.message : '덱 생성 실패')
    } finally {
      setLoading(false)
    }
  }

  const handleFileUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!fileUpload.file) {
      showError('파일을 선택해주세요.')
      return
    }

    setLoading(true)
    try {
      const result = await deckService.createDeckFromFile(
        token!,
        fileUpload.file,
        fileUpload.name,
        fileUpload.description,
        fileUpload.word_count
      )
      
      showSuccess(`덱이 생성되었습니다. ${result.words_created}개의 새 단어가 추가되었습니다.`)
      setFileUpload({ file: null, name: '', description: '', word_count: 100 })
      setShowFileUpload(false)
      fetchDecks()
    } catch (err) {
      showError(err instanceof Error ? err.message : '파일 업로드 실패')
    } finally {
      setLoading(false)
    }
  }

  if (fetchLoading) {
    return <LoadingSpinner text="덱 목록을 불러오는 중..." />
  }

  if (selectedDeck) {
    return (
      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <div className="flex items-center space-x-3">
            <Button
              variant="ghost"
              onClick={() => setSelectedDeck(null)}
            >
              ← 덱 목록으로
            </Button>
            <h2 className="text-xl font-bold text-gray-900">{selectedDeck.name}</h2>
          </div>
        </div>

        {selectedDeck.description && (
          <div className="bg-blue-50 rounded-lg p-4">
            <p className="text-gray-700">{selectedDeck.description}</p>
          </div>
        )}

        <div className="bg-white shadow rounded-lg">
          <div className="px-6 py-4 border-b">
            <h3 className="text-lg font-medium">덱 내 단어 ({selectedDeck.deck_words?.length || 0}개)</h3>
          </div>
          <div className="divide-y">
            {selectedDeck.deck_words?.map(deckWord => (
              <div key={deckWord.word.id} className="p-6">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <h4 className="text-lg font-semibold text-gray-900">{deckWord.word.word}</h4>
                    {deckWord.word.korean_def && (
                      <p className="text-sm text-gray-700 mt-1">
                        <strong>한국어:</strong> {deckWord.word.korean_def}
                      </p>
                    )}
                    {deckWord.word.english_def && (
                      <p className="text-sm text-gray-700 mt-1">
                        <strong>English:</strong> {deckWord.word.english_def}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )) || (
              <div className="p-6 text-center text-gray-500">
                이 덱에는 아직 단어가 없습니다.
              </div>
            )}
          </div>
        </div>

        {error && <Message type="error" message={error} />}
        {success && <Message type="success" message={success} />}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Header with action buttons */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center space-y-3 sm:space-y-0">
        <h2 className="text-lg font-medium">덱 관리</h2>
        <div className="flex space-x-2">
          <Button
            onClick={() => setShowCreateForm(!showCreateForm)}
            variant={showCreateForm ? "secondary" : "primary"}
          >
            {showCreateForm ? '취소' : '+ 새 덱'}
          </Button>
          <Button
            onClick={() => setShowFileUpload(!showFileUpload)}
            variant={showFileUpload ? "secondary" : "primary"}
          >
            {showFileUpload ? '취소' : '📁 파일 업로드'}
          </Button>
        </div>
      </div>
      
      {error && <Message type="error" message={error} />}
      {success && <Message type="success" message={success} />}

      {/* Deck Creation Form */}
      {showCreateForm && (
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">새 덱 만들기</h3>
          <form onSubmit={handleCreateDeck} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">이름</label>
              <input
                type="text"
                value={newDeck.name}
                onChange={(e) => setNewDeck({ ...newDeck, name: e.target.value })}
                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 px-3 py-2 border"
                required
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700">설명</label>
              <textarea
                value={newDeck.description}
                onChange={(e) => setNewDeck({ ...newDeck, description: e.target.value })}
                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 px-3 py-2 border"
                rows={3}
              />
            </div>
            
            <div className="flex items-center">
              <input
                id="is_public"
                type="checkbox"
                checked={newDeck.is_public}
                onChange={(e) => setNewDeck({ ...newDeck, is_public: e.target.checked })}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <label htmlFor="is_public" className="ml-2 block text-sm text-gray-900">
                공개 덱으로 만들기
              </label>
            </div>
            
            <div className="flex space-x-3">
              <Button type="submit" disabled={loading}>
                {loading ? '생성 중...' : '덱 생성'}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setShowCreateForm(false)}>
                취소
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* File Upload Form */}
      {showFileUpload && (
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">파일에서 덱 생성</h3>
          <form onSubmit={handleFileUpload} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">단어 파일</label>
              <input
                type="file"
                accept=".txt,.csv"
                onChange={(e) => setFileUpload({ ...fileUpload, file: e.target.files?.[0] || null })}
                className="mt-1 block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                required
              />
              <p className="mt-1 text-xs text-gray-500">
                .txt 또는 .csv 파일을 업로드하세요. 한 줄에 하나씩 영어 단어가 나열된 형식이어야 합니다.
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">덱 이름</label>
              <input
                type="text"
                value={fileUpload.name}
                onChange={(e) => setFileUpload({ ...fileUpload, name: e.target.value })}
                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 px-3 py-2 border"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">설명</label>
              <textarea
                value={fileUpload.description}
                onChange={(e) => setFileUpload({ ...fileUpload, description: e.target.value })}
                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 px-3 py-2 border"
                rows={2}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">가져올 단어 수</label>
              <input
                type="number"
                min="10"
                max="1000"
                value={fileUpload.word_count}
                onChange={(e) => setFileUpload({ ...fileUpload, word_count: parseInt(e.target.value) || 100 })}
                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 px-3 py-2 border"
              />
              <p className="mt-1 text-xs text-gray-500">
                파일에서 무작위로 선택할 단어의 개수입니다.
              </p>
            </div>
            
            <div className="flex space-x-3">
              <Button type="submit" disabled={loading}>
                {loading ? '업로드 중...' : '덱 생성'}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setShowFileUpload(false)}>
                취소
              </Button>
            </div>
          </form>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {deckData?.decks?.map((deck: Deck) => (
          <div key={deck.id} className="bg-white shadow rounded-lg p-6">
            <div className="flex justify-between items-start mb-2">
              <h3 
                className="text-lg font-semibold text-gray-900 cursor-pointer hover:text-blue-600"
                onClick={() => fetchDeckDetails(deck.id)}
              >
                {deck.name}
              </h3>
              <div className="flex space-x-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => fetchDeckDetails(deck.id)}
                >
                  보기
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => handleDeleteDeck(deck.id)}
                >
                  삭제
                </Button>
              </div>
            </div>
            
            {deck.description && (
              <p className="text-gray-600 text-sm mb-3">{deck.description}</p>
            )}
            
            <div className="flex items-center justify-between text-sm text-gray-500">
              <span>{deck.deck_words?.length || 0}개 단어</span>
              <span>{deck.is_public ? '공개' : '비공개'}</span>
            </div>
          </div>
        ))}
        
        {(!deckData?.decks || deckData.decks.length === 0) && (
          <div className="col-span-full text-center py-8">
            <p className="text-gray-500">생성된 덱이 없습니다.</p>
          </div>
        )}
      </div>
    </div>
  )
}

export default DeckManagement