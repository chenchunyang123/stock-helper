import { create } from 'zustand'

export interface WatchlistStock {
  symbol: string
  name: string
}

interface WatchlistState {
  stocks: WatchlistStock[]
  initialized: boolean
  addStock: (stock: WatchlistStock) => void
  removeStock: (symbol: string) => void
  initFromStore: () => Promise<void>
}

const STORE_KEY = 'watchlist-stocks'

/**
 * Persist watchlist to electron-store.
 */
async function persistStocks(stocks: WatchlistStock[]): Promise<void> {
  try {
    await window.storeAPI.set(STORE_KEY, stocks)
  } catch (err) {
    console.error('Failed to persist watchlist:', err)
  }
}

export const useWatchlistStore = create<WatchlistState>((set, get) => ({
  stocks: [],
  initialized: false,

  addStock: (stock: WatchlistStock) => {
    const { stocks } = get()
    // Avoid duplicates
    if (stocks.some((s) => s.symbol === stock.symbol)) return

    const newStocks = [...stocks, stock]
    set({ stocks: newStocks })
    persistStocks(newStocks)
  },

  removeStock: (symbol: string) => {
    const { stocks } = get()
    const newStocks = stocks.filter((s) => s.symbol !== symbol)
    set({ stocks: newStocks })
    persistStocks(newStocks)
  },

  initFromStore: async () => {
    if (get().initialized) return
    try {
      const result = await window.storeAPI.get(STORE_KEY)
      if (result.success && Array.isArray(result.data)) {
        set({ stocks: result.data as WatchlistStock[], initialized: true })
      } else {
        set({ initialized: true })
      }
    } catch (err) {
      console.error('Failed to load watchlist from store:', err)
      set({ initialized: true })
    }
  }
}))
