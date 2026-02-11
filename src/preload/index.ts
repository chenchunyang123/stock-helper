import { contextBridge, ipcRenderer } from 'electron'

// Electron base API
const electronAPI = {
  ipcRenderer: {
    send: (channel: string, ...args: unknown[]) => ipcRenderer.send(channel, ...args),
    on: (channel: string, listener: (...args: unknown[]) => void) => {
      ipcRenderer.on(channel, (_event, ...args) => listener(...args))
    },
    invoke: (channel: string, ...args: unknown[]) => ipcRenderer.invoke(channel, ...args)
  },
  process: {
    platform: process.platform,
    versions: process.versions
  }
}

// Stock API bridge
const stockAPI = {
  search: (keyword: string) => ipcRenderer.invoke('stock:search', keyword),
  getKline: (symbol: string, period: string, adjust?: string) =>
    ipcRenderer.invoke('stock:kline', symbol, period, adjust || 'qfq'),
  getMinute: (symbol: string, days?: number) =>
    ipcRenderer.invoke('stock:minute', symbol, days || 1),
  getRealtime: (symbols: string[]) => ipcRenderer.invoke('stock:realtime', symbols),
  healthCheck: () => ipcRenderer.invoke('stock:health')
}

// Floating window API bridge
const floatingAPI = {
  toggle: () => ipcRenderer.invoke('floating:toggle'),
  close: () => ipcRenderer.invoke('floating:close'),
  isOpen: () => ipcRenderer.invoke('floating:is-open'),
  onClosed: (callback: () => void) => {
    ipcRenderer.on('floating-window-closed', callback)
    return () => ipcRenderer.removeListener('floating-window-closed', callback)
  }
}

// Store API bridge
const storeAPI = {
  get: (key: string) => ipcRenderer.invoke('store:get', key),
  set: (key: string, value: unknown) => ipcRenderer.invoke('store:set', key, value)
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('stockAPI', stockAPI)
    contextBridge.exposeInMainWorld('floatingAPI', floatingAPI)
    contextBridge.exposeInMainWorld('storeAPI', storeAPI)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore
  window.electron = electronAPI
  // @ts-ignore
  window.stockAPI = stockAPI
  // @ts-ignore
  window.floatingAPI = floatingAPI
  // @ts-ignore
  window.storeAPI = storeAPI
}
