import React, { useState, useEffect } from 'react'
import { Activity, Server, Shield, Clock, AlertTriangle, RefreshCw } from 'lucide-react'
import StatusCard from './components/StatusCard'
import MetricsGrid from './components/MetricsGrid'
import ResponseTimeChart from './components/ResponseTimeChart'
import ApiTester from './components/ApiTester'
import { ServiceHealth, ServiceMetrics } from './types'

const API_BASE = '/api'

function App() {
  const [health, setHealth] = useState<ServiceHealth | null>(null)
  const [metrics, setMetrics] = useState<ServiceMetrics | null>(null)
  const [loading, setLoading] = useState(true)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)

  const fetchData = async () => {
    try {
      setLoading(true)
      
      // Fetch health status
      const healthResponse = await fetch(`${API_BASE}/health`)
      if (healthResponse.ok) {
        const healthData = await healthResponse.json()
        setHealth(healthData)
      }

      // Fetch metrics
      const metricsResponse = await fetch(`${API_BASE}/metrics`)
      if (metricsResponse.ok) {
        const metricsText = await metricsResponse.text()
        const parsedMetrics = parsePrometheusMetrics(metricsText)
        setMetrics(parsedMetrics)
      }

      setLastUpdated(new Date())
    } catch (error) {
      console.error('Failed to fetch data:', error)
    } finally {
      setLoading(false)
    }
  }

  const parsePrometheusMetrics = (text: string): ServiceMetrics => {
    const lines = text.split('\n')
    const metrics: Record<string, number> = {}
    
    for (const line of lines) {
      if (line.startsWith('#') || !line.trim()) continue
      
      const parts = line.split(' ')
      if (parts.length >= 2) {
        const metricName = parts[0].split('{')[0]
        const value = parseFloat(parts[1])
        metrics[metricName] = value
      }
    }

    return {
      totalRequests: metrics.llm_requests_total || 0,
      successRequests: metrics.llm_requests_success_total || 0,
      errorRequests: metrics.llm_requests_error_total || 0,
      piiBlocks: metrics.llm_pii_blocks_total || 0,
      rateLimits: metrics.llm_rate_limits_total || 0,
      uptime: Math.floor(metrics.llm_uptime_seconds || 0),
      avgResponseTime: metrics.llm_response_time_avg_seconds || 0,
      tokensGenerated: metrics.llm_tokens_generated_total || 0,
    }
  }

  useEffect(() => {
    fetchData()
    
    // Auto-refresh every 30 seconds
    const interval = setInterval(fetchData, 30000)
    
    return () => clearInterval(interval)
  }, [])

  const formatUptime = (seconds: number): string => {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const secs = seconds % 60
    
    if (hours > 0) {
      return `${hours}h ${minutes}m ${secs}s`
    } else if (minutes > 0) {
      return `${minutes}m ${secs}s`
    } else {
      return `${secs}s`
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2 flex items-center justify-center gap-3">
            <Activity className="text-primary-600" size={40} />
            AMKI LLM Service Monitor
          </h1>
          <p className="text-gray-600 text-lg">
            실시간 LLM 서비스 상태 및 성능 모니터링
          </p>
        </div>

        {/* Service Status */}
        <StatusCard health={health} loading={loading} />

        {/* Metrics Grid */}
        {metrics && (
          <MetricsGrid 
            metrics={metrics}
            formatUptime={formatUptime}
          />
        )}

        {/* Response Time Chart */}
        <ResponseTimeChart metrics={metrics} />

        {/* API Tester */}
        <ApiTester onTestComplete={fetchData} />

        {/* Footer */}
        <div className="flex justify-between items-center mt-8 text-sm text-gray-500">
          <div className="flex items-center gap-2">
            <Clock size={16} />
            {lastUpdated ? (
              `마지막 업데이트: ${lastUpdated.toLocaleString('ko-KR')}`
            ) : (
              '업데이트 중...'
            )}
          </div>
          
          <button
            onClick={fetchData}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 transition-colors"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            새로고침
          </button>
        </div>
      </div>
    </div>
  )
}

export default App