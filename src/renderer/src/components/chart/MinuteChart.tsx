import { useEffect, useRef, useState, useCallback } from 'react'
import { stockApi, type MinutePoint } from '@renderer/services/stock-api'

interface MinuteChartProps {
  symbol: string
  days: number // 1 = 分时, 5 = 五日
}

export function MinuteChart({ symbol, days }: MinuteChartProps): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const [data, setData] = useState<MinutePoint[]>([])
  const [prevClose, setPrevClose] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [hoverIndex, setHoverIndex] = useState<number | null>(null)

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const result = await stockApi.getMinute(symbol, days)
      setData(result.data)
      setPrevClose(result.prevClose)
    } catch (err) {
      console.error('Failed to fetch minute data:', err)
    } finally {
      setLoading(false)
    }
  }, [symbol, days])

  useEffect(() => {
    fetchData()
    // Refresh every 5 seconds for live data
    const timer = setInterval(fetchData, 5000)
    return () => clearInterval(timer)
  }, [fetchData])

  // Draw the chart
  useEffect(() => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container || data.length === 0) return

    const rect = container.getBoundingClientRect()
    const dpr = window.devicePixelRatio || 1
    const W = rect.width
    const H = rect.height

    canvas.width = W * dpr
    canvas.height = H * dpr
    canvas.style.width = `${W}px`
    canvas.style.height = `${H}px`

    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.scale(dpr, dpr)

    // Layout
    const PADDING_LEFT = 60
    const PADDING_RIGHT = 68
    const PADDING_TOP = 20
    const PADDING_BOTTOM = 40
    const VOL_HEIGHT = 50

    const chartW = W - PADDING_LEFT - PADDING_RIGHT
    const chartH = H - PADDING_TOP - PADDING_BOTTOM - VOL_HEIGHT - 10

    // Data
    const prices = data.map((d) => d.price).filter((p): p is number => p !== null)
    if (prices.length === 0) return

    const pc = prevClose ?? prices[0]
    const maxDiff = Math.max(
      ...prices.map((p) => Math.abs(p - pc)),
      pc * 0.001 // min range
    )
    const priceMax = pc + maxDiff
    const priceMin = pc - maxDiff
    const priceRange = priceMax - priceMin || 1

    const volumes = data.map((d) => d.volume ?? 0)
    const maxVol = Math.max(...volumes, 1)

    // Clear
    ctx.clearRect(0, 0, W, H)

    // Background
    ctx.fillStyle = 'hsl(224, 15%, 8%)'
    ctx.fillRect(0, 0, W, H)

    // Grid lines - price area
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)'
    ctx.lineWidth = 1
    const gridLines = 4
    for (let i = 0; i <= gridLines; i++) {
      const y = PADDING_TOP + (chartH / gridLines) * i
      ctx.beginPath()
      ctx.moveTo(PADDING_LEFT, y)
      ctx.lineTo(W - PADDING_RIGHT, y)
      ctx.stroke()
    }

    // Center line (prev close)
    const pcY = PADDING_TOP + ((priceMax - pc) / priceRange) * chartH
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)'
    ctx.setLineDash([4, 4])
    ctx.beginPath()
    ctx.moveTo(PADDING_LEFT, pcY)
    ctx.lineTo(W - PADDING_RIGHT, pcY)
    ctx.stroke()
    ctx.setLineDash([])

    // Price labels on Y axis (left) + Change % (right)
    ctx.font = '10px monospace'
    for (let i = 0; i <= gridLines; i++) {
      const price = priceMax - (priceRange / gridLines) * i
      const y = PADDING_TOP + (chartH / gridLines) * i
      const pct = ((price - pc) / pc) * 100

      // Left: price
      ctx.fillStyle = 'rgba(255, 255, 255, 0.4)'
      ctx.textAlign = 'right'
      ctx.fillText(price.toFixed(2), PADDING_LEFT - 8, y + 3)

      // Right: change %
      ctx.textAlign = 'left'
      ctx.fillStyle =
        pct > 0.001 ? '#ef4444' : pct < -0.001 ? '#22c55e' : 'rgba(255, 255, 255, 0.4)'
      ctx.fillText(`${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`, W - PADDING_RIGHT + 8, y + 3)
    }

    // Price line x step (needed by markers and line drawing)
    const xStep = chartW / Math.max(data.length - 1, 1)

    // Mark highest & lowest price on right side
    const highPrice = Math.max(...prices)
    const lowPrice = Math.min(...prices)
    const highY = PADDING_TOP + ((priceMax - highPrice) / priceRange) * chartH
    const lowY = PADDING_TOP + ((priceMax - lowPrice) / priceRange) * chartH
    const highPct = ((highPrice - pc) / pc) * 100
    const lowPct = ((lowPrice - pc) / pc) * 100

    ctx.font = '9px monospace'

    // Highest marker
    const highLabel = `▲ ${highPrice.toFixed(2)} ${highPct >= 0 ? '+' : ''}${highPct.toFixed(2)}%`
    // Find x position of highest price point
    let highIdx = 0
    for (let i = 0; i < data.length; i++) {
      if (data[i].price === highPrice) { highIdx = i; break }
    }
    const highX = PADDING_LEFT + highIdx * xStep

    // Draw small marker at highest point
    ctx.fillStyle = '#ef4444'
    ctx.textAlign = 'center'
    // Place label above the point, or below if too close to top
    const highLabelY = highY - 8 < PADDING_TOP + 4 ? highY + 14 : highY - 6
    ctx.fillText(highLabel, Math.max(PADDING_LEFT + 50, Math.min(highX, W - PADDING_RIGHT - 50)), highLabelY)

    // Lowest marker
    const lowLabel = `▼ ${lowPrice.toFixed(2)} ${lowPct >= 0 ? '+' : ''}${lowPct.toFixed(2)}%`
    let lowIdx = 0
    for (let i = 0; i < data.length; i++) {
      if (data[i].price === lowPrice) { lowIdx = i; break }
    }
    const lowX = PADDING_LEFT + lowIdx * xStep

    ctx.fillStyle = '#22c55e'
    // Place label below the point, or above if too close to bottom
    const lowLabelY = lowY + 14 > PADDING_TOP + chartH - 4 ? lowY - 6 : lowY + 14
    ctx.fillText(lowLabel, Math.max(PADDING_LEFT + 50, Math.min(lowX, W - PADDING_RIGHT - 50)), lowLabelY)

    // Area fill
    ctx.beginPath()
    let firstValidX = PADDING_LEFT
    let hasFirst = false
    for (let i = 0; i < data.length; i++) {
      const p = data[i].price
      if (p === null) continue
      const x = PADDING_LEFT + i * xStep
      const y = PADDING_TOP + ((priceMax - p) / priceRange) * chartH
      if (!hasFirst) {
        ctx.moveTo(x, y)
        firstValidX = x
        hasFirst = true
      } else {
        ctx.lineTo(x, y)
      }
    }
    // Close area
    const lastX = PADDING_LEFT + (data.length - 1) * xStep
    ctx.lineTo(lastX, PADDING_TOP + chartH)
    ctx.lineTo(firstValidX, PADDING_TOP + chartH)
    ctx.closePath()

    const gradient = ctx.createLinearGradient(0, PADDING_TOP, 0, PADDING_TOP + chartH)
    gradient.addColorStop(0, 'rgba(59, 130, 246, 0.20)')
    gradient.addColorStop(1, 'rgba(59, 130, 246, 0.02)')
    ctx.fillStyle = gradient
    ctx.fill()

    // Price line stroke
    ctx.beginPath()
    hasFirst = false
    for (let i = 0; i < data.length; i++) {
      const p = data[i].price
      if (p === null) continue
      const x = PADDING_LEFT + i * xStep
      const y = PADDING_TOP + ((priceMax - p) / priceRange) * chartH
      if (!hasFirst) {
        ctx.moveTo(x, y)
        hasFirst = true
      } else {
        ctx.lineTo(x, y)
      }
    }
    ctx.strokeStyle = '#3b82f6'
    ctx.lineWidth = 1.5
    ctx.stroke()

    // ─── Volume area ───────────────────────────────────────────────────
    const volTop = H - PADDING_BOTTOM - VOL_HEIGHT

    // Separator line between price chart and volume
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)'
    ctx.lineWidth = 1
    ctx.setLineDash([])
    ctx.beginPath()
    ctx.moveTo(PADDING_LEFT, volTop - 5)
    ctx.lineTo(W - PADDING_RIGHT, volTop - 5)
    ctx.stroke()

    // Volume Y-axis labels (left side)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)'
    ctx.font = '9px monospace'
    ctx.textAlign = 'right'
    const formatVol = (v: number): string => {
      if (v >= 1e8) return (v / 1e8).toFixed(1) + '亿'
      if (v >= 1e4) return (v / 1e4).toFixed(0) + '万'
      return v.toFixed(0)
    }
    ctx.fillText(formatVol(maxVol), PADDING_LEFT - 8, volTop + 8)
    ctx.fillText(formatVol(maxVol / 2), PADDING_LEFT - 8, volTop + VOL_HEIGHT / 2 + 3)

    // Volume bars - standard coloring:
    //   Red if current price >= previous bar's price (or >= prevClose for the first bar)
    //   Green if current price < previous bar's price
    const barWidth = Math.max(xStep * 0.6, 1)
    for (let i = 0; i < data.length; i++) {
      const vol = data[i].volume ?? 0
      if (vol <= 0) continue
      const x = PADDING_LEFT + i * xStep
      const barH = (vol / maxVol) * VOL_HEIGHT

      const curPrice = data[i].price ?? pc
      const prevPrice = i > 0 ? (data[i - 1].price ?? pc) : pc
      const isUp = curPrice >= prevPrice

      ctx.fillStyle = isUp ? 'rgba(239, 68, 68, 0.65)' : 'rgba(34, 197, 94, 0.65)'
      ctx.fillRect(x - barWidth / 2, volTop + VOL_HEIGHT - barH, barWidth, barH)
    }

    // Time labels
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)'
    ctx.font = '10px monospace'
    ctx.textAlign = 'center'
    if (days <= 1) {
      // Show market open/mid/close
      const labels = ['09:30', '11:30/13:00', '15:00']
      const positions = [0, 0.5, 1]
      labels.forEach((label, idx) => {
        const x = PADDING_LEFT + positions[idx] * chartW
        ctx.fillText(label, x, H - PADDING_BOTTOM + 16)
      })
    } else {
      // Show day boundaries with vertical separator lines
      const pointsPerDay = Math.floor(data.length / days)
      for (let d = 0; d < days; d++) {
        // Draw vertical separator line at each day boundary (except the first)
        if (d > 0) {
          const boundaryIdx = d * pointsPerDay
          const bx = PADDING_LEFT + boundaryIdx * xStep
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)'
          ctx.lineWidth = 1
          ctx.setLineDash([])
          ctx.beginPath()
          ctx.moveTo(bx, PADDING_TOP)
          ctx.lineTo(bx, H - PADDING_BOTTOM)
          ctx.stroke()
        }

        // Date label centered within each day
        const idx = d * pointsPerDay + Math.floor(pointsPerDay / 2)
        if (idx < data.length && data[idx].time) {
          const dateStr = data[idx].time.split(' ')[0]
          const x = PADDING_LEFT + idx * xStep
          ctx.fillStyle = 'rgba(255, 255, 255, 0.35)'
          ctx.fillText(dateStr.slice(5), x, H - PADDING_BOTTOM + 16) // MM-DD
        }
      }
    }

    // Hover crosshair
    if (hoverIndex !== null && hoverIndex >= 0 && hoverIndex < data.length) {
      const hi = hoverIndex
      const hp = data[hi].price
      if (hp !== null) {
        const hx = PADDING_LEFT + hi * xStep
        const hy = PADDING_TOP + ((priceMax - hp) / priceRange) * chartH

        // Vertical line
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)'
        ctx.lineWidth = 1
        ctx.setLineDash([2, 2])
        ctx.beginPath()
        ctx.moveTo(hx, PADDING_TOP)
        ctx.lineTo(hx, H - PADDING_BOTTOM)
        ctx.stroke()

        // Horizontal line
        ctx.beginPath()
        ctx.moveTo(PADDING_LEFT, hy)
        ctx.lineTo(W - PADDING_RIGHT, hy)
        ctx.stroke()
        ctx.setLineDash([])

        // Dot
        ctx.beginPath()
        ctx.arc(hx, hy, 3, 0, Math.PI * 2)
        ctx.fillStyle = '#3b82f6'
        ctx.fill()

        // Tooltip
        const change = hp - pc
        const changePct = (change / pc) * 100
        const tooltipText = `${data[hi].time?.split(' ')[1] || ''} ${hp.toFixed(2)} ${changePct >= 0 ? '+' : ''}${changePct.toFixed(2)}%`
        ctx.fillStyle = 'rgba(30, 30, 40, 0.9)'
        const tw = ctx.measureText(tooltipText).width + 16
        const tx = Math.min(hx - tw / 2, W - tw - 4)
        ctx.fillRect(Math.max(tx, 4), PADDING_TOP - 18, tw, 18)
        ctx.fillStyle = '#fff'
        ctx.font = '11px monospace'
        ctx.textAlign = 'left'
        ctx.fillText(tooltipText, Math.max(tx, 4) + 8, PADDING_TOP - 4)
      }
    }
  }, [data, prevClose, hoverIndex, days])

  // Handle resize
  useEffect(() => {
    const handleResize = (): void => {
      // Trigger re-render by changing a dep
      setHoverIndex(null)
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>): void => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container || data.length === 0) return

    const rect = container.getBoundingClientRect()
    const PADDING_LEFT = 60
    const PADDING_RIGHT = 68
    const chartW = rect.width - PADDING_LEFT - PADDING_RIGHT
    const mouseX = e.clientX - rect.left - PADDING_LEFT

    if (mouseX < 0 || mouseX > chartW) {
      setHoverIndex(null)
      return
    }

    const idx = Math.round((mouseX / chartW) * (data.length - 1))
    setHoverIndex(Math.max(0, Math.min(idx, data.length - 1)))
  }

  const handleMouseLeave = (): void => {
    setHoverIndex(null)
  }

  if (loading && data.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
        加载分时数据中...
      </div>
    )
  }

  return (
    <div ref={containerRef} className="relative flex-1">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full"
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      />
    </div>
  )
}
