/**
 * Stock data service - replaces the Python backend.
 * Fetches data directly from Tencent Finance & East Money HTTP APIs.
 * Uses Electron's net module (Chromium network stack) to avoid TLS fingerprinting blocks.
 */

import { net } from 'electron'

// ─── Types ───────────────────────────────────────────────────────────────────

interface StockListItem {
  symbol: string
  name: string
}

interface KlineBar {
  date: string
  open: number | null
  close: number | null
  high: number | null
  low: number | null
  volume: number | null
}

interface MinutePoint {
  time: string
  price: number | null
  volume: number | null
  amount: number | null
}

interface MinuteResult {
  prevClose: number | null
  data: MinutePoint[]
}

interface RealtimeQuote {
  symbol: string
  name: string
  price: number | null
  changePercent: number | null
  change: number | null
  volume: number | null
  amount: number | null
  amplitude: number | null
  turnover: number | null
  pe: number | null
  volumeRatio: number | null
  high: number | null
  low: number | null
  open: number | null
  prevClose: number | null
}

// ─── Constants ───────────────────────────────────────────────────────────────

const INDICES: StockListItem[] = [
  { symbol: 'sh000001', name: '上证指数' },
  { symbol: 'sz399001', name: '深证成指' },
  { symbol: 'sz399006', name: '创业板指' },
  { symbol: 'sh000016', name: '上证50' },
  { symbol: 'sh000300', name: '沪深300' },
  { symbol: 'sh000905', name: '中证500' },
  { symbol: 'sh000852', name: '中证1000' },
  { symbol: 'sz399673', name: '创业板50' },
  { symbol: 'sh000688', name: '科创50' },
  { symbol: 'sz399303', name: '国证2000' },
  { symbol: 'sh516120', name: '化工50ETF' }
]

const HTTP_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  Referer: 'https://web.sqt.gtimg.cn/'
}

// ─── Cache ───────────────────────────────────────────────────────────────────

interface CacheEntry<T> {
  data: T
  timestamp: number
}

const klineCache = new Map<string, CacheEntry<KlineBar[]>>()
const KLINE_TTL = 60_000 // 1 min

// ─── Helpers ─────────────────────────────────────────────────────────────────

function safeFloat(val: unknown): number | null {
  if (val === null || val === undefined || val === '-' || val === '') return null
  const n = Number(val)
  return isNaN(n) ? null : n
}

function parseSymbol(symbol: string): { market: string; code: string } {
  const s = symbol.trim().toLowerCase()
  if (s.startsWith('sh')) return { market: 'sh', code: s.slice(2) }
  if (s.startsWith('sz')) return { market: 'sz', code: s.slice(2) }
  if (s.startsWith('6') || s.startsWith('9') || s.startsWith('5'))
    return { market: 'sh', code: s }
  return { market: 'sz', code: s }
}

function getEmSecid(symbol: string): string {
  const { market, code } = parseSymbol(symbol)
  return `${market === 'sh' ? '1' : '0'}.${code}`
}

function getTcKey(symbol: string): string {
  const { market, code } = parseSymbol(symbol)
  return `${market}${code}`
}

/**
 * Make an HTTPS GET request using Electron's net module (Chromium network stack).
 * This avoids TLS fingerprinting blocks from Chinese financial APIs.
 */
async function fetchJson(
  url: string,
  headers: Record<string, string> = HTTP_HEADERS,
  timeout = 15000
): Promise<unknown> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)

  try {
    const resp = await net.fetch(url, {
      method: 'GET',
      headers,
      signal: controller.signal as AbortSignal
    })

    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}: ${resp.statusText}`)
    }

    const text = await resp.text()
    try {
      return JSON.parse(text)
    } catch {
      throw new Error(`JSON parse error: ${text.slice(0, 200)}`)
    }
  } finally {
    clearTimeout(timer)
  }
}

function buildUrl(base: string, params: Record<string, string>): string {
  const qs = Object.entries(params)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&')
  return `${base}?${qs}`
}

// ─── Stock Search (uses East Money suggest API) ─────────────────────────────

/**
 * Search stocks using East Money's search suggest API.
 * This is lightweight and doesn't require fetching the full stock list.
 */
async function searchFromEastMoney(keyword: string): Promise<StockListItem[]> {
  const url = buildUrl('https://searchapi.eastmoney.com/api/suggest/get', {
    input: keyword,
    type: '14',
    token: 'D43BF722C8E33BDC906FB84D85E326E8',
    count: '20'
  })

  try {
    const raw = (await fetchJson(url, {
      ...HTTP_HEADERS,
      Referer: 'https://quote.eastmoney.com/'
    })) as {
      QuotationCodeTable?: {
        Data?: {
          Code: string
          Name: string
          MktNum: string
          SecurityTypeName: string
        }[]
      }
    }

    const items = raw?.QuotationCodeTable?.Data ?? []
    const results: StockListItem[] = []

    for (const item of items) {
      // MktNum: "0" = SZ, "1" = SH
      // Only include A-share stocks and indices
      const secType = item.SecurityTypeName ?? ''
      if (
        secType.includes('沪A') ||
        secType.includes('深A') ||
        secType.includes('指数') ||
        secType.includes('基金') ||
        secType.includes('ETF')
      ) {
        const market = item.MktNum === '1' ? 'sh' : 'sz'
        const code = item.Code

        // Check if this is a known index - use prefixed symbol
        const prefixed = `${market}${code}`
        const isIndex = INDICES.some((idx) => idx.symbol === prefixed)

        results.push({
          symbol: isIndex ? prefixed : code,
          name: item.Name
        })
      }
    }

    return results
  } catch (err) {
    console.error('[StockService] East Money suggest search failed:', err)
    return []
  }
}

// ─── Public API ──────────────────────────────────────────────────────────────

export async function searchStock(keyword: string): Promise<StockListItem[]> {
  const results: StockListItem[] = []
  const kw = keyword.toLowerCase()

  // 1. Search built-in indices first
  for (const idx of INDICES) {
    if (idx.symbol.includes(kw) || idx.name.includes(kw)) {
      results.push(idx)
    }
  }

  // 2. Search via East Money suggest API
  const apiResults = await searchFromEastMoney(keyword)

  // Merge, avoiding duplicates
  const existing = new Set(results.map((r) => r.symbol))
  for (const r of apiResults) {
    if (!existing.has(r.symbol) && results.length < 20) {
      results.push(r)
      existing.add(r.symbol)
    }
  }

  return results
}

export async function getKline(
  symbol: string,
  period: string = 'daily',
  adjust: string = 'qfq'
): Promise<KlineBar[]> {
  const cacheKey = `${symbol}_${period}_${adjust}`
  const now = Date.now()
  const cached = klineCache.get(cacheKey)
  if (cached && now - cached.timestamp < KLINE_TTL) {
    return cached.data
  }

  const periodMap: Record<string, string> = { daily: 'day', weekly: 'week', monthly: 'month' }
  const tcPeriod = periodMap[period] || 'day'
  const tcAdjust = adjust === 'qfq' || adjust === 'hfq' ? adjust : ''
  const stockKey = getTcKey(symbol)

  const url = buildUrl('https://web.ifzq.gtimg.cn/appstock/app/fqkline/get', {
    param: `${stockKey},${tcPeriod},,,800,${tcAdjust}`
  })

  const raw = (await fetchJson(url)) as { data?: Record<string, Record<string, unknown[][]>> }
  const stockData = raw?.data?.[stockKey] ?? {}

  const klines = (stockData[tcPeriod] ??
    stockData[`qfq${tcPeriod}`] ??
    stockData[`hfq${tcPeriod}`] ??
    []) as unknown[][]

  const results: KlineBar[] = []
  for (const bar of klines) {
    if (!Array.isArray(bar) || bar.length < 6) continue
    results.push({
      date: String(bar[0]),
      open: safeFloat(bar[1]),
      close: safeFloat(bar[2]),
      high: safeFloat(bar[3]),
      low: safeFloat(bar[4]),
      volume: safeFloat(bar[5])
    })
  }

  klineCache.set(cacheKey, { data: results, timestamp: now })
  return results
}

export async function getMinute(symbol: string, days: number = 1): Promise<MinuteResult> {
  const stockKey = getTcKey(symbol)

  /**
   * Helper: parse raw minute strings into points with per-minute delta volume.
   * The API returns cumulative volume; we compute the increment per bar.
   */
  const parseMinutes = (
    mins: string[],
    dateStr: string
  ): MinutePoint[] => {
    const points: MinutePoint[] = []
    let prevCumVol = 0
    for (const m of mins) {
      const parts = m.split(' ')
      if (parts.length < 4) continue
      const timeStr = parts[0]
      const ts = `${dateStr.slice(0, 4)}-${dateStr.slice(4, 6)}-${dateStr.slice(6, 8)} ${timeStr.slice(0, 2)}:${timeStr.slice(2)}`
      const cumVol = safeFloat(parts[2]) ?? 0
      const deltaVol = Math.max(cumVol - prevCumVol, 0)
      prevCumVol = cumVol
      points.push({
        time: ts,
        price: safeFloat(parts[1]),
        volume: deltaVol,
        amount: safeFloat(parts[3])
      })
    }
    return points
  }

  if (days <= 1) {
    // Today's minute data
    const url = buildUrl('https://web.ifzq.gtimg.cn/appstock/app/minute/query', {
      code: stockKey
    })
    const raw = (await fetchJson(url)) as {
      data?: Record<string, { data?: { date?: string; data?: string[] }; qt?: Record<string, unknown[]> }>
    }

    const stockInfo = raw?.data?.[stockKey] ?? {}
    const minuteInfo = stockInfo.data ?? {}
    const dateStr = (minuteInfo as { date?: string }).date ?? ''
    const mins = (minuteInfo as { data?: string[] }).data ?? []
    const qt = (stockInfo.qt?.[stockKey] ?? []) as unknown[]
    const prevClose = qt.length > 4 ? safeFloat(qt[4]) : null

    return { prevClose, data: parseMinutes(mins, dateStr) }
  } else {
    // 5-day minute data
    const url = buildUrl('https://web.ifzq.gtimg.cn/appstock/app/day/query', {
      code: stockKey
    })
    const raw = (await fetchJson(url)) as {
      data?: Record<string, { data?: { date?: string; data?: string[] }[]; qt?: Record<string, unknown[]> }>
    }

    const stockInfo = raw?.data?.[stockKey] ?? {}
    const dayList = (stockInfo.data ?? []) as { date?: string; data?: string[] }[]
    const qt = (stockInfo.qt?.[stockKey] ?? []) as unknown[]
    const prevClose = qt.length > 4 ? safeFloat(qt[4]) : null

    const results: MinutePoint[] = []
    // Reverse to get oldest first; each day resets cumulative volume
    for (const day of [...dayList].reverse()) {
      const dateStr = day.date ?? ''
      const mins = day.data ?? []
      results.push(...parseMinutes(mins, dateStr))
    }

    return { prevClose, data: results }
  }
}

export async function getRealtime(symbols: string[]): Promise<RealtimeQuote[]> {
  if (symbols.length === 0) return []

  const secids = symbols.map(getEmSecid).join(',')

  const url = buildUrl('https://push2.eastmoney.com/api/qt/ulist.np/get', {
    fltt: '2',
    fields: 'f2,f3,f4,f5,f6,f7,f8,f9,f10,f12,f13,f14,f15,f16,f17,f18',
    secids
  })

  const raw = (await fetchJson(url, {
    ...HTTP_HEADERS,
    Referer: 'https://quote.eastmoney.com/'
  })) as {
    data?: { diff?: Record<string, unknown>[] }
  }

  const items = raw?.data?.diff ?? []
  const results: RealtimeQuote[] = []

  for (const item of items) {
    const code = String(item.f12 ?? '')
    const market = item.f13 as number // 0=SZ, 1=SH
    const marketTag = market === 1 ? 'sh' : 'sz'
    const prefixed = `${marketTag}${code}`

    // Use prefixed symbol if it's a known index or if caller used prefix
    let fullSymbol = code
    if (INDICES.some((idx) => idx.symbol === prefixed)) {
      fullSymbol = prefixed
    }
    for (const orig of symbols) {
      if (orig.toLowerCase() === prefixed) {
        fullSymbol = orig.toLowerCase()
        break
      }
    }

    results.push({
      symbol: fullSymbol,
      name: String(item.f14 ?? ''),
      price: safeFloat(item.f2),
      changePercent: safeFloat(item.f3),
      change: safeFloat(item.f4),
      volume: safeFloat(item.f5),
      amount: safeFloat(item.f6),
      amplitude: safeFloat(item.f7),
      turnover: safeFloat(item.f8),
      pe: safeFloat(item.f9),
      volumeRatio: safeFloat(item.f10),
      high: safeFloat(item.f15),
      low: safeFloat(item.f16),
      open: safeFloat(item.f17),
      prevClose: safeFloat(item.f18)
    })
  }

  return results
}
