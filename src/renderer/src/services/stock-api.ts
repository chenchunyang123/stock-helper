/**
 * Stock API service - communicates with Python backend via Electron IPC.
 */

export interface StockSearchResult {
  symbol: string
  name: string
  price?: number
  changePercent?: number
}

export interface StockQuote {
  symbol: string
  name: string
  price: number | null
  change: number | null
  changePercent: number | null
  volume: number | null
  amount: number | null
  high: number | null
  low: number | null
  open: number | null
  prevClose: number | null
  turnover: number | null
}

export interface KlineData {
  date: string
  open: number
  high: number
  low: number
  close: number
  volume: number
  amount?: number
  turnover?: number
}

export interface MinutePoint {
  time: string
  price: number | null
  volume: number | null
  amount: number | null
}

export interface MinuteData {
  prevClose: number | null
  data: MinutePoint[]
}

class StockApiService {
  async search(keyword: string): Promise<StockSearchResult[]> {
    const result = await window.stockAPI.search(keyword)
    if (result.success && Array.isArray(result.data)) {
      return result.data as StockSearchResult[]
    }
    throw new Error(result.error || '搜索失败')
  }

  async getKline(
    symbol: string,
    period: string = 'daily',
    adjust: string = 'qfq'
  ): Promise<KlineData[]> {
    const result = await window.stockAPI.getKline(symbol, period, adjust)
    if (result.success && Array.isArray(result.data)) {
      return result.data as KlineData[]
    }
    throw new Error(result.error || '获取K线数据失败')
  }

  async getMinute(symbol: string, days: number = 1): Promise<MinuteData> {
    const result = await window.stockAPI.getMinute(symbol, days)
    if (result.success && result.data) {
      return result.data as MinuteData
    }
    throw new Error(result.error || '获取分时数据失败')
  }

  async getRealtime(symbols: string[]): Promise<StockQuote[]> {
    if (symbols.length === 0) return []
    const result = await window.stockAPI.getRealtime(symbols)
    if (result.success && Array.isArray(result.data)) {
      return result.data as StockQuote[]
    }
    throw new Error(result.error || '获取实时行情失败')
  }

  async healthCheck(): Promise<boolean> {
    try {
      const result = await window.stockAPI.healthCheck()
      return result.success
    } catch {
      return false
    }
  }
}

export const stockApi = new StockApiService()
