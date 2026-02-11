import { useState, useEffect, useRef, useCallback } from 'react'
import { X, GripHorizontal } from 'lucide-react'
import { cn } from '@renderer/lib/utils'
import { useWatchlistStore } from '@renderer/stores/watchlist-store'
import { stockApi, type StockQuote } from '@renderer/services/stock-api'

interface FloatingTickerProps {
  onClose: () => void
}

export function FloatingTicker({ onClose }: FloatingTickerProps): React.JSX.Element {
  const { stocks } = useWatchlistStore()
  const [quotes, setQuotes] = useState<Record<string, StockQuote>>({})
  const [position, setPosition] = useState({ x: 200, y: 12 })
  const [isDragging, setIsDragging] = useState(false)
  const dragOffset = useRef({ x: 0, y: 0 })
  const containerRef = useRef<HTMLDivElement>(null)

  // Fetch realtime data
  const fetchQuotes = useCallback(async () => {
    if (stocks.length === 0) return
    try {
      const symbols = stocks.map((s) => s.symbol)
      const data = await stockApi.getRealtime(symbols)
      const map: Record<string, StockQuote> = {}
      data.forEach((q) => {
        map[q.symbol] = q
      })
      setQuotes(map)
    } catch (err) {
      console.error('FloatingTicker fetch error:', err)
    }
  }, [stocks])

  useEffect(() => {
    fetchQuotes()
    const timer = setInterval(fetchQuotes, 2000)
    return () => clearInterval(timer)
  }, [fetchQuotes])

  // Drag handlers
  const handleMouseDown = (e: React.MouseEvent): void => {
    setIsDragging(true)
    dragOffset.current = {
      x: e.clientX - position.x,
      y: e.clientY - position.y
    }
    e.preventDefault()
  }

  useEffect(() => {
    if (!isDragging) return

    const handleMouseMove = (e: MouseEvent): void => {
      setPosition({
        x: e.clientX - dragOffset.current.x,
        y: e.clientY - dragOffset.current.y
      })
    }

    const handleMouseUp = (): void => {
      setIsDragging(false)
    }

    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('mouseup', handleMouseUp)
    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseup', handleMouseUp)
    }
  }, [isDragging])

  return (
    <div
      ref={containerRef}
      className="fixed z-[9999] rounded-lg border border-border bg-card shadow-2xl"
      style={{
        left: position.x,
        top: position.y,
        minWidth: 280
      }}
    >
      {/* Title bar - draggable */}
      <div
        className="flex cursor-grab items-center justify-between rounded-t-lg border-b border-border bg-muted/50 px-3 py-1.5 active:cursor-grabbing"
        onMouseDown={handleMouseDown}
      >
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <GripHorizontal className="h-3.5 w-3.5" />
          <span className="font-medium">自选行情</span>
        </div>
        <button
          onClick={onClose}
          className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <X className="h-3 w-3" />
        </button>
      </div>

      {/* Stock list */}
      <div className="max-h-[320px] overflow-auto p-1.5">
        {stocks.length === 0 ? (
          <div className="px-3 py-4 text-center text-xs text-muted-foreground">暂无自选股</div>
        ) : (
          <div className="space-y-0.5">
            {stocks.map((stock) => {
              const quote = quotes[stock.symbol]
              const pct = quote?.changePercent ?? 0

              return (
                <div
                  key={stock.symbol}
                  className="flex items-center justify-between rounded-md px-2.5 py-1.5 transition-colors hover:bg-accent/40"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium">{stock.name}</span>
                  </div>
                  <div
                    className={cn(
                      'min-w-[64px] rounded px-2 py-0.5 text-right font-mono text-xs font-semibold',
                      pct > 0
                        ? 'bg-stock-up/15 text-stock-up'
                        : pct < 0
                          ? 'bg-stock-down/15 text-stock-down'
                          : 'bg-muted text-muted-foreground'
                    )}
                  >
                    {quote ? `${pct > 0 ? '+' : ''}${pct.toFixed(2)}%` : '--'}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
