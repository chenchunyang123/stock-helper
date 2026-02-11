import { useState, useEffect, useCallback } from 'react'
import { Plus, Trash2, RefreshCw } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import { StockSearch } from './StockSearch'
import { useWatchlistStore } from '@renderer/stores/watchlist-store'
import { stockApi, type StockQuote } from '@renderer/services/stock-api'

interface WatchListProps {
  onSelectStock: (stock: { symbol: string; name: string }) => void
}

export function WatchList({ onSelectStock }: WatchListProps): React.JSX.Element {
  const { stocks, removeStock } = useWatchlistStore()
  const [searchOpen, setSearchOpen] = useState(false)
  const [quotes, setQuotes] = useState<Record<string, StockQuote>>({})
  const [loading, setLoading] = useState(false)

  const fetchQuotes = useCallback(async () => {
    if (stocks.length === 0) return
    setLoading(true)
    try {
      const symbols = stocks.map((s) => s.symbol)
      const data = await stockApi.getRealtime(symbols)
      const map: Record<string, StockQuote> = {}
      data.forEach((q) => {
        map[q.symbol] = q
      })
      setQuotes(map)
    } catch (err) {
      console.error('Failed to fetch quotes:', err)
    } finally {
      setLoading(false)
    }
  }, [stocks])

  useEffect(() => {
    fetchQuotes()
    // Auto refresh every 10 seconds
    const timer = setInterval(fetchQuotes, 2000)
    return () => clearInterval(timer)
  }, [fetchQuotes])

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex h-12 items-center justify-between border-b border-border px-4">
        <h2 className="text-sm font-semibold">自选股</h2>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={fetchQuotes}
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={() => setSearchOpen(true)}
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Stock Table */}
      {stocks.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-muted-foreground">
          <p className="text-sm">暂无自选股</p>
          <Button variant="outline" size="sm" onClick={() => setSearchOpen(true)}>
            <Plus className="mr-1 h-4 w-4" />
            添加股票
          </Button>
        </div>
      ) : (
        <div className="flex-1 overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-background">
              <tr className="border-b border-border text-muted-foreground">
                <th className="px-4 py-2 text-left font-medium">代码</th>
                <th className="px-2 py-2 text-left font-medium">名称</th>
                <th className="px-2 py-2 text-right font-medium">最新价</th>
                <th className="px-2 py-2 text-right font-medium">涨跌幅</th>
                <th className="px-2 py-2 text-right font-medium">涨跌额</th>
                <th className="w-10 px-2 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {stocks.map((stock) => {
                const quote = quotes[stock.symbol]
                const changePercent = quote?.changePercent ?? 0
                const colorClass =
                  changePercent > 0
                    ? 'text-stock-up'
                    : changePercent < 0
                      ? 'text-stock-down'
                      : 'text-foreground'

                return (
                  <tr
                    key={stock.symbol}
                    className="cursor-pointer border-b border-border/50 transition-colors hover:bg-accent/50"
                    onClick={() => onSelectStock({ symbol: stock.symbol, name: stock.name })}
                  >
                    <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">
                      {stock.symbol}
                    </td>
                    <td className="px-2 py-2.5 font-medium">{stock.name}</td>
                    <td className={`px-2 py-2.5 text-right font-mono ${colorClass}`}>
                      {quote?.price?.toFixed(2) ?? '--'}
                    </td>
                    <td className={`px-2 py-2.5 text-right font-mono ${colorClass}`}>
                      {quote
                        ? `${changePercent > 0 ? '+' : ''}${changePercent.toFixed(2)}%`
                        : '--'}
                    </td>
                    <td className={`px-2 py-2.5 text-right font-mono ${colorClass}`}>
                      {quote
                        ? `${(quote.change ?? 0) > 0 ? '+' : ''}${(quote.change ?? 0).toFixed(2)}`
                        : '--'}
                    </td>
                    <td className="px-2 py-2.5">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 text-muted-foreground hover:text-destructive"
                        onClick={(e) => {
                          e.stopPropagation()
                          removeStock(stock.symbol)
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Search Dialog */}
      <StockSearch open={searchOpen} onOpenChange={setSearchOpen} />
    </div>
  )
}

