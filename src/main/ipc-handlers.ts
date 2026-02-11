import { ipcMain } from 'electron'
import Store from 'electron-store'
import { searchStock, getKline, getRealtime, getMinute } from './stock-service'

const store = new Store()

/**
 * Register all IPC handlers for renderer <-> main process communication.
 */
export function registerIpcHandlers(): void {
  // Stock API handlers - now call Node.js service directly
  ipcMain.handle('stock:search', async (_event, keyword: string) => {
    try {
      const data = await searchStock(keyword)
      return { success: true, data }
    } catch (err) {
      return { success: false, error: String(err) }
    }
  })

  ipcMain.handle(
    'stock:kline',
    async (_event, symbol: string, period: string, adjust: string = 'qfq') => {
      try {
        const data = await getKline(symbol, period, adjust)
        return { success: true, data }
      } catch (err) {
        return { success: false, error: String(err) }
      }
    }
  )

  ipcMain.handle('stock:realtime', async (_event, symbols: string[]) => {
    try {
      const data = await getRealtime(symbols)
      return { success: true, data }
    } catch (err) {
      return { success: false, error: String(err) }
    }
  })

  ipcMain.handle('stock:minute', async (_event, symbol: string, days: number = 1) => {
    try {
      const data = await getMinute(symbol, days)
      return { success: true, data }
    } catch (err) {
      return { success: false, error: String(err) }
    }
  })

  ipcMain.handle('stock:health', async () => {
    // No longer need Python health check, just return ok
    return { success: true, data: { status: 'ok', backend: 'node' } }
  })

  // Watchlist persistence via electron-store
  ipcMain.handle('store:get', async (_event, key: string) => {
    try {
      const data = store.get(key)
      return { success: true, data }
    } catch (err) {
      return { success: false, error: String(err) }
    }
  })

  ipcMain.handle('store:set', async (_event, key: string, value: unknown) => {
    try {
      store.set(key, value)
      return { success: true }
    } catch (err) {
      return { success: false, error: String(err) }
    }
  })
}
