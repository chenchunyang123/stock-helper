interface ElectronAPI {
  ipcRenderer: {
    send: (channel: string, ...args: unknown[]) => void
    on: (channel: string, listener: (...args: unknown[]) => void) => void
    invoke: (channel: string, ...args: unknown[]) => Promise<unknown>
  }
  process: {
    platform: NodeJS.Platform
    versions: NodeJS.ProcessVersions
  }
}

interface IpcResult<T = unknown> {
  success: boolean
  data?: T
  error?: string
}

interface StockAPI {
  search: (keyword: string) => Promise<IpcResult>
  getKline: (symbol: string, period: string, adjust?: string) => Promise<IpcResult>
  getMinute: (symbol: string, days?: number) => Promise<IpcResult>
  getRealtime: (symbols: string[]) => Promise<IpcResult>
  healthCheck: () => Promise<IpcResult>
}

interface FloatingAPI {
  toggle: () => Promise<IpcResult<{ open: boolean }>>
  close: () => Promise<IpcResult<{ open: boolean }>>
  isOpen: () => Promise<IpcResult<{ open: boolean }>>
  onClosed: (callback: () => void) => () => void
}

interface StoreAPI {
  get: (key: string) => Promise<IpcResult>
  set: (key: string, value: unknown) => Promise<IpcResult>
}

declare global {
  interface Window {
    electron: ElectronAPI
    stockAPI: StockAPI
    floatingAPI: FloatingAPI
    storeAPI: StoreAPI
  }
}
