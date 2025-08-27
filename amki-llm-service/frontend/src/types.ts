export interface ServiceHealth {
  status: string
  timestamp: string
  ollama_status: boolean
  model: string
  version: string
  uptime_seconds?: number
}

export interface ServiceMetrics {
  totalRequests: number
  successRequests: number
  errorRequests: number
  piiBlocks: number
  rateLimits: number
  uptime: number
  avgResponseTime: number
  tokensGenerated: number
}

export interface WordDefinitionRequest {
  word: string
  language_mode: 'korean' | 'english' | 'both'
  include_etymology?: boolean
  include_examples?: boolean
}

export interface WordDefinitionResponse {
  word: string
  korean_def?: string
  english_def?: string
  pronunciation?: string
  etymology?: string
  synonyms: string[]
  antonyms: string[]
  derivatives: Array<{
    word: string
    type: string
  }>
  examples: Array<{
    example: string
    translation?: string
  }>
  generated_at: string
  language_mode: string
  model_used: string
}