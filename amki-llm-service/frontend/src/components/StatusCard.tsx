import React from 'react'
import { CheckCircle, XCircle, Loader, Server, Database } from 'lucide-react'
import { ServiceHealth } from '../types'

interface StatusCardProps {
  health: ServiceHealth | null
  loading: boolean
}

const StatusCard: React.FC<StatusCardProps> = ({ health, loading }) => {
  const getStatusColor = () => {
    if (loading) return 'border-gray-300'
    if (!health || health.status !== 'healthy') return 'border-red-300'
    return 'border-green-300'
  }

  const getStatusIcon = () => {
    if (loading) {
      return <Loader className="animate-spin text-gray-500" size={24} />
    }
    if (!health || health.status !== 'healthy') {
      return <XCircle className="text-red-500" size={24} />
    }
    return <CheckCircle className="text-green-500" size={24} />
  }

  const getStatusText = () => {
    if (loading) return '상태 확인 중...'
    if (!health) return '연결 실패'
    if (health.status === 'healthy') return '온라인'
    return '오프라인'
  }

  const getStatusDescription = () => {
    if (loading) return '서비스 상태를 확인하고 있습니다.'
    if (!health) return '서비스에 연결할 수 없습니다.'
    if (health.status === 'healthy') {
      return `서비스가 정상적으로 동작중입니다. 모델: ${health.model}`
    }
    return '서비스에 문제가 발생했습니다.'
  }

  return (
    <div className={`card p-6 mb-8 border-l-4 ${getStatusColor()}`}>
      <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center gap-2">
        <Server className="text-primary-600" size={24} />
        서비스 상태
      </h2>
      
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          {getStatusIcon()}
          <div>
            <div className="font-semibold text-lg text-gray-900">
              {getStatusText()}
            </div>
            <div className="text-gray-600">
              {getStatusDescription()}
            </div>
          </div>
        </div>
        
        {health && health.status === 'healthy' && (
          <div className="flex items-center gap-6 text-sm text-gray-500">
            <div className="flex items-center gap-2">
              <Database size={16} />
              <span>
                Ollama: {health.ollama_status ? (
                  <span className="text-green-600 font-medium">연결됨</span>
                ) : (
                  <span className="text-red-600 font-medium">연결 안됨</span>
                )}
              </span>
            </div>
            {health.version && (
              <div>
                버전: <span className="font-medium">{health.version}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default StatusCard