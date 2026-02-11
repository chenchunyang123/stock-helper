import { useState, useEffect, useCallback, useRef } from 'react'
import { X, GripHorizontal } from 'lucide-react'
import { cn } from './lib/utils'
import { useWatchlistStore } from './stores/watchlist-store'
import { stockApi, type StockQuote } from './services/stock-api'

export function FloatingTickerApp(): React.JSX.Element {
  const { stocks, initFromStore } = useWatchlistStore()
  const [quotes, setQuotes] = useState<Record<string, StockQuote>>({})
  const [isDragging, setIsDragging] = useState(false)
  const dragStart = useRef({ x: 0, y: 0 })

  // Init watchlist from store
  useEffect(() => {
    initFromStore()
  }, [initFromStore])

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

  // Window drag - use Electron's built-in drag for frameless windows
  const handleMouseDown = (e: React.MouseEvent): void => {
    setIsDragging(true)
    dragStart.current = { x: e.screenX, y: e.screenY }
    e.preventDefault()
  }

  useEffect(() => {
    if (!isDragging) return

    const handleMouseMove = (e: MouseEvent): void => {
      const dx = e.screenX - dragStart.current.x
      const dy = e.screenY - dragStart.current.y
      dragStart.current = { x: e.screenX, y: e.screenY }
      // Move the actual OS window
      window.moveBy(dx, dy)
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

  const handleClose = (): void => {
    window.floatingAPI.close()
  }

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden rounded-lg border border-border bg-card">
      {/* Title bar - draggable */}
      <div
        className="flex shrink-0 cursor-grab items-center justify-between border-b border-border bg-muted/50 px-3 py-1.5 select-none active:cursor-grabbing"
        onMouseDown={handleMouseDown}
      >
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <GripHorizontal className="h-3.5 w-3.5" />
          <span className="font-medium">自选行情</span>
        </div>
        <button
          onClick={handleClose}
          className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-destructive/80 hover:text-white"
        >
          <X className="h-3 w-3" />
        </button>
      </div>

      {/* Stock list */}
      <div className="flex-1 overflow-auto p-1.5">
        {stocks.length === 0 ? (
          <div className="flex h-full items-center justify-center px-3 text-xs text-muted-foreground">
            暂无自选股
          </div>
        ) : (
          <div className="space-y-0.5">
            {stocks.map((stock) => {
              const quote = quotes[stock.symbol]
              const pct = quote?.changePercent ?? 0
              const price = quote?.price

              return (
                <div
                  key={stock.symbol}
                  className="flex items-center justify-between rounded-md px-2.5 py-1.5 transition-colors hover:bg-accent/40"
                >
                  <div className="flex flex-col">
                    <span className="text-xs font-medium leading-tight">{stock.name}</span>
                    <span className="font-mono text-[10px] leading-tight text-muted-foreground">
                      {stock.symbol}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        'font-mono text-xs',
                        pct > 0 ? 'text-stock-up' : pct < 0 ? 'text-stock-down' : 'text-foreground'
                      )}
                    >
                      {price != null ? price.toFixed(2) : '--'}
                    </span>
                    <div
                      className={cn(
                        'min-w-[56px] rounded px-1.5 py-0.5 text-right font-mono text-[11px] font-semibold',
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
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
