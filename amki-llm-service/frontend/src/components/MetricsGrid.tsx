import React from 'react'
import { BarChart3, CheckCircle, XCircle, Shield, Zap, Clock, Cpu } from 'lucide-react'
import { ServiceMetrics } from '../types'

interface MetricsGridProps {
  metrics: ServiceMetrics
  formatUptime: (seconds: number) => string
}

const MetricsGrid: React.FC<MetricsGridProps> = ({ metrics, formatUptime }) => {
  const metricCards = [
    {
      title: '총 요청 수',
      value: metrics.totalRequests.toLocaleString(),
      icon: BarChart3,
      color: 'text-blue-600',
      bgColor: 'bg-blue-50'
    },
    {
      title: '성공 요청',
      value: metrics.successRequests.toLocaleString(),
      icon: CheckCircle,
      color: 'text-green-600',
      bgColor: 'bg-green-50'
    },
    {
      title: '실패 요청',
      value: metrics.errorRequests.toLocaleString(),
      icon: XCircle,
      color: 'text-red-600',
      bgColor: 'bg-red-50'
    },
    {
      title: 'PII 차단',
      value: metrics.piiBlocks.toLocaleString(),
      icon: Shield,
      color: 'text-orange-600',
      bgColor: 'bg-orange-50'
    },
    {
      title: 'Rate 제한',
      value: metrics.rateLimits.toLocaleString(),
      icon: Zap,
      color: 'text-yellow-600',
      bgColor: 'bg-yellow-50'
    },
    {
      title: '가동 시간',
      value: formatUptime(metrics.uptime),
      icon: Clock,
      color: 'text-purple-600',
      bgColor: 'bg-purple-50'
    },
    {
      title: '평균 응답시간',
      value: `${(metrics.avgResponseTime * 1000).toFixed(0)}ms`,
      icon: Zap,
      color: 'text-indigo-600',
      bgColor: 'bg-indigo-50'
    },
    {
      title: '생성 토큰',
      value: metrics.tokensGenerated.toLocaleString(),
      icon: Cpu,
      color: 'text-pink-600',
      bgColor: 'bg-pink-50'
    }
  ]

  const getSuccessRate = () => {
    if (metrics.totalRequests === 0) return 0
    return ((metrics.successRequests / metrics.totalRequests) * 100).toFixed(1)
  }

  return (
    <div className="mb-8">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
        {metricCards.map((metric, index) => {
          const Icon = metric.icon
          return (
            <div key={index} className="metric-card">
              <div className="flex items-center justify-between mb-4">
                <div className={`p-2 rounded-lg ${metric.bgColor}`}>
                  <Icon className={metric.color} size={24} />
                </div>
              </div>
              
              <div className="text-3xl font-bold text-gray-900 mb-1">
                {metric.value}
              </div>
              
              <div className="text-sm text-gray-600">
                {metric.title}
              </div>
            </div>
          )
        })}
      </div>

      {/* Success Rate Card */}
      {metrics.totalRequests > 0 && (
        <div className="card p-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                서비스 성공률
              </h3>
              <div className="text-3xl font-bold text-green-600">
                {getSuccessRate()}%
              </div>
            </div>
            
            <div className="text-right text-sm text-gray-500">
              <div>성공: {metrics.successRequests.toLocaleString()}</div>
              <div>실패: {metrics.errorRequests.toLocaleString()}</div>
              <div>전체: {metrics.totalRequests.toLocaleString()}</div>
            </div>
          </div>
          
          <div className="mt-4">
            <div className="bg-gray-200 rounded-full h-2">
              <div 
                className="bg-green-500 h-2 rounded-full transition-all duration-300"
                style={{ width: `${getSuccessRate()}%` }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default MetricsGrid