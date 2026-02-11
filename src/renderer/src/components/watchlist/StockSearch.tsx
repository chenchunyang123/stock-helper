import { useState, useCallback } from 'react'
import { Search, Plus, Check } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription
} from '@renderer/components/ui/dialog'
import { Input } from '@renderer/components/ui/input'
import { Button } from '@renderer/components/ui/button'
import { ScrollArea } from '@renderer/components/ui/scroll-area'
import { useWatchlistStore } from '@renderer/stores/watchlist-store'
import { stockApi, type StockSearchResult } from '@renderer/services/stock-api'

interface StockSearchProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function StockSearch({ open, onOpenChange }: StockSearchProps): React.JSX.Element {
  const [keyword, setKeyword] = useState('')
  const [results, setResults] = useState<StockSearchResult[]>([])
  const [searching, setSearching] = useState(false)
  const { stocks, addStock } = useWatchlistStore()

  const existingSymbols = new Set(stocks.map((s) => s.symbol))

  const handleSearch = useCallback(async () => {
    if (!keyword.trim()) return
    setSearching(true)
    try {
      const data = await stockApi.search(keyword.trim())
      setResults(data)
    } catch (err) {
      console.error('Search failed:', err)
    } finally {
      setSearching(false)
    }
  }, [keyword])

  const handleKeyDown = (e: React.KeyboardEvent): void => {
    if (e.key === 'Enter') {
      handleSearch()
    }
  }

  const handleAdd = (result: StockSearchResult): void => {
    addStock({ symbol: result.symbol, name: result.name })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>添加自选股</DialogTitle>
          <DialogDescription>输入股票代码或名称搜索</DialogDescription>
        </DialogHeader>

        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="输入代码或名称，如 000001 或 平安"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              onKeyDown={handleKeyDown}
              className="pl-9"
              autoFocus
            />
          </div>
          <Button onClick={handleSearch} disabled={searching || !keyword.trim()}>
            {searching ? '搜索中...' : '搜索'}
          </Button>
        </div>

        <ScrollArea className="max-h-[300px]">
          {results.length > 0 ? (
            <div className="space-y-1">
              {results.map((result) => {
                const isAdded = existingSymbols.has(result.symbol)
                return (
                  <div
                    key={result.symbol}
                    className="flex items-center justify-between rounded-md px-3 py-2 hover:bg-accent"
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xs text-muted-foreground">
                        {result.symbol}
                      </span>
                      <span className="text-sm font-medium">{result.name}</span>
                    </div>
                    <Button
                      variant={isAdded ? 'ghost' : 'outline'}
                      size="sm"
                      className="h-7"
                      disabled={isAdded}
                      onClick={() => handleAdd(result)}
                    >
                      {isAdded ? (
                        <>
                          <Check className="mr-1 h-3 w-3" />
                          已添加
                        </>
                      ) : (
                        <>
                          <Plus className="mr-1 h-3 w-3" />
                          添加
                        </>
                      )}
                    </Button>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="py-8 text-center text-sm text-muted-foreground">
              {keyword ? '请点击搜索按钮或按回车' : '输入关键词开始搜索'}
            </div>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  )
}
