import React, { useEffect, useRef } from 'react'
import { Chart, ChartConfiguration, registerables } from 'chart.js'
import { TrendingUp } from 'lucide-react'
import { ServiceMetrics } from '../types'

Chart.register(...registerables)

interface ResponseTimeChartProps {
  metrics: ServiceMetrics | null
}

const ResponseTimeChart: React.FC<ResponseTimeChartProps> = ({ metrics }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const chartRef = useRef<Chart | null>(null)

  useEffect(() => {
    if (!canvasRef.current || !metrics) return

    // Destroy existing chart
    if (chartRef.current) {
      chartRef.current.destroy()
    }

    const ctx = canvasRef.current.getContext('2d')
    if (!ctx) return

    // Sample data - in a real implementation, this would come from actual metrics
    const responseTimeData = {
      '0-100ms': 0,
      '100-500ms': 0,
      '500ms-1s': metrics.successRequests > 0 ? metrics.successRequests : 0,
      '1-2s': 0,
      '2-5s': 0,
      '5s+': 0
    }

    const config: ChartConfiguration = {
      type: 'bar',
      data: {
        labels: Object.keys(responseTimeData),
        datasets: [{
          label: '요청 수',
          data: Object.values(responseTimeData),
          backgroundColor: [
            'rgba(34, 197, 94, 0.8)',
            'rgba(139, 195, 74, 0.8)',
            'rgba(255, 193, 7, 0.8)',
            'rgba(255, 152, 0, 0.8)',
            'rgba(255, 87, 34, 0.8)',
            'rgba(244, 67, 54, 0.8)'
          ],
          borderColor: [
            'rgb(34, 197, 94)',
            'rgb(139, 195, 74)',
            'rgb(255, 193, 7)',
            'rgb(255, 152, 0)',
            'rgb(255, 87, 34)',
            'rgb(244, 67, 54)'
          ],
          borderWidth: 1,
          borderRadius: 6,
          borderSkipped: false,
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: false
          },
          tooltip: {
            callbacks: {
              title: (context) => {
                return `응답 시간: ${context[0].label}`
              },
              label: (context) => {
                return `요청 수: ${context.parsed.y}건`
              }
            }
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              stepSize: 1,
              callback: function(value) {
                return value + '건'
              }
            },
            grid: {
              color: 'rgba(0, 0, 0, 0.05)'
            }
          },
          x: {
            grid: {
              display: false
            }
          }
        },
        elements: {
          bar: {
            borderRadius: 6
          }
        }
      }
    }

    chartRef.current = new Chart(ctx, config)

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy()
      }
    }
  }, [metrics])

  if (!metrics) {
    return null
  }

  return (
    <div className="card p-6 mb-8">
      <h3 className="text-xl font-semibold text-gray-900 mb-6 flex items-center gap-2">
        <TrendingUp className="text-primary-600" size={24} />
        응답 시간 분포
      </h3>
      
      <div className="relative h-64">
        <canvas ref={canvasRef} />
      </div>
      
      <div className="mt-4 text-sm text-gray-500">
        <div className="flex items-center justify-between">
          <span>현재 평균 응답시간: {(metrics.avgResponseTime * 1000).toFixed(0)}ms</span>
          <span>총 요청: {metrics.totalRequests.toLocaleString()}건</span>
        </div>
      </div>
    </div>
  )
}

export default ResponseTimeChart