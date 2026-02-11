import { useEffect, useRef, useState } from 'react'
import { init, dispose, type Chart } from 'klinecharts'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import { cn } from '@renderer/lib/utils'
import { stockApi } from '@renderer/services/stock-api'
import { MinuteChart } from './MinuteChart'

interface KLineChartViewProps {
  symbol: string
  name: string
  onBack: () => void
}

type PeriodType = 'minute' | 'fiveday' | 'daily' | 'weekly' | 'monthly'

const periodOptions: { label: string; value: PeriodType }[] = [
  { label: '分时', value: 'minute' },
  { label: '五日', value: 'fiveday' },
  { label: '日K', value: 'daily' },
  { label: '周K', value: 'weekly' },
  { label: '月K', value: 'monthly' }
]

// Map for klinecharts setPeriod
const chartPeriodMap: Record<string, { span: number; type: string }> = {
  daily: { span: 1, type: 'day' },
  weekly: { span: 1, type: 'week' },
  monthly: { span: 1, type: 'month' }
}

// Map chart period type back to API period
const periodTypeToApi: Record<string, string> = {
  day: 'daily',
  week: 'weekly',
  month: 'monthly'
}

export function KLineChartView({ symbol, name, onBack }: KLineChartViewProps): React.JSX.Element {
  const chartRef = useRef<HTMLDivElement>(null)
  const chartInstance = useRef<Chart | null>(null)
  const [period, setPeriod] = useState<PeriodType>('minute')
  const [loading, setLoading] = useState(false)

  const isMinuteView = period === 'minute' || period === 'fiveday'

  // Initialize klinecharts for K-line modes
  useEffect(() => {
    if (isMinuteView) {
      // Dispose K-line chart when switching to minute view
      if (chartRef.current && chartInstance.current) {
        dispose(chartRef.current)
        chartInstance.current = null
      }
      return
    }

    if (!chartRef.current) return

    // Dispose previous if exists
    if (chartInstance.current) {
      dispose(chartRef.current)
      chartInstance.current = null
    }

    const chart = init(chartRef.current, {
      styles: {
        grid: {
          show: true,
          horizontal: { color: 'rgba(255, 255, 255, 0.04)' },
          vertical: { color: 'rgba(255, 255, 255, 0.04)' }
        },
        candle: {
          type: 'candle_solid',
          priceMark: {
            show: true,
            high: { show: true, color: '#ef4444' },
            low: { show: true, color: '#22c55e' },
            last: { show: true }
          },
          bar: {
            upColor: '#ef4444',
            downColor: '#22c55e',
            upBorderColor: '#ef4444',
            downBorderColor: '#22c55e',
            upWickColor: '#ef4444',
            downWickColor: '#22c55e'
          }
        },
        indicator: { lastValueMark: { show: false } },
        xAxis: { tickText: { color: 'rgba(255, 255, 255, 0.4)' } },
        yAxis: { tickText: { color: 'rgba(255, 255, 255, 0.4)' } },
        crosshair: {
          horizontal: { line: { color: 'rgba(255, 255, 255, 0.2)' } },
          vertical: { line: { color: 'rgba(255, 255, 255, 0.2)' } }
        }
      }
    })

    chartInstance.current = chart
    chart.createIndicator('MA', false, { id: 'candle_pane' })
    chart.createIndicator('VOL')

    chart.setDataLoader({
      getBars: async ({ callback, symbol: tickerInfo, period: periodInfo }) => {
        setLoading(true)
        try {
          const apiPeriod = periodInfo?.type ? (periodTypeToApi[periodInfo.type] || 'daily') : 'daily'
          const tickerSymbol = tickerInfo?.ticker || symbol
          const data = await stockApi.getKline(tickerSymbol, apiPeriod)
          const bars = data.map((item) => ({
            timestamp: new Date(item.date).getTime(),
            open: item.open,
            high: item.high,
            low: item.low,
            close: item.close,
            volume: item.volume
          }))
          callback(bars)
        } catch (err) {
          console.error('Failed to load kline data:', err)
          callback([])
        } finally {
          setLoading(false)
        }
      }
    })

    chart.setSymbol({ ticker: symbol })
    const cp = chartPeriodMap[period] || chartPeriodMap.daily
    chart.setPeriod(cp as { span: number; type: 'day' | 'week' | 'month' })

    return () => {
      if (chartRef.current && chartInstance.current) {
        dispose(chartRef.current)
        chartInstance.current = null
      }
    }
  }, [symbol, isMinuteView])

  const handlePeriodChange = (p: PeriodType): void => {
    setPeriod(p)
    // For K-line periods, update the chart
    if (p !== 'minute' && p !== 'fiveday' && chartInstance.current) {
      const cp = chartPeriodMap[p]
      if (cp) {
        chartInstance.current.setPeriod(cp as { span: number; type: 'day' | 'week' | 'month' })
      }
    }
  }

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex h-12 items-center gap-3 border-b border-border px-4">
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex items-center gap-2">
          <span className="font-semibold">{name}</span>
          <span className="font-mono text-xs text-muted-foreground">{symbol}</span>
        </div>
        <div className="ml-4 flex items-center gap-1">
          {periodOptions.map((opt) => (
            <button
              key={opt.value}
              onClick={() => handlePeriodChange(opt.value)}
              className={cn(
                'rounded-md px-3 py-1 text-xs font-medium transition-colors',
                period === opt.value
                  ? 'bg-accent text-accent-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
        {loading && <span className="ml-2 text-xs text-muted-foreground">加载中...</span>}
      </div>

      {/* Chart area */}
      {isMinuteView ? (
        <MinuteChart symbol={symbol} days={period === 'fiveday' ? 5 : 1} />
      ) : (
        <div className="flex-1" ref={chartRef} />
      )}
    </div>
  )
}
