import { app, shell, BrowserWindow, ipcMain, screen } from 'electron'
import { join } from 'path'
import icon from '../../resources/icon.png?asset'
import { registerIpcHandlers } from './ipc-handlers'

let floatingWindow: BrowserWindow | null = null

function createWindow(): void {
  const isDev = !app.isPackaged

  const mainWindow = new BrowserWindow({
    width: 900,
    height: 600,
    minWidth: 700,
    minHeight: 450,
    show: false,
    autoHideMenuBar: true,
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 12, y: 10 },
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (isDev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  if (isDev) {
    mainWindow.webContents.openDevTools()
  }
}

function createFloatingWindow(): void {
  if (floatingWindow && !floatingWindow.isDestroyed()) {
    floatingWindow.focus()
    return
  }

  const isDev = !app.isPackaged
  const { width: screenWidth } = screen.getPrimaryDisplay().workAreaSize

  floatingWindow = new BrowserWindow({
    width: 300,
    height: 400,
    x: screenWidth - 320,
    y: 20,
    minWidth: 200,
    minHeight: 150,
    frame: false,
    transparent: false,
    alwaysOnTop: true,
    resizable: true,
    skipTaskbar: true,
    show: false,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  // Load with ?mode=floating query
  if (isDev && process.env['ELECTRON_RENDERER_URL']) {
    floatingWindow.loadURL(`${process.env['ELECTRON_RENDERER_URL']}?mode=floating`)
  } else {
    floatingWindow.loadFile(join(__dirname, '../renderer/index.html'), {
      query: { mode: 'floating' }
    })
  }

  floatingWindow.on('ready-to-show', () => {
    floatingWindow?.show()
  })

  floatingWindow.on('closed', () => {
    floatingWindow = null
    // Notify main window that floating window is closed
    BrowserWindow.getAllWindows().forEach((win) => {
      if (!win.isDestroyed()) {
        win.webContents.send('floating-window-closed')
      }
    })
  })
}

function closeFloatingWindow(): void {
  if (floatingWindow && !floatingWindow.isDestroyed()) {
    floatingWindow.close()
    floatingWindow = null
  }
}

app.whenReady().then(async () => {
  app.setAppUserModelId('com.stock-tool')

  // Register IPC handlers
  registerIpcHandlers()

  // IPC test
  ipcMain.on('ping', () => console.log('pong'))

  // Floating window toggle
  ipcMain.handle('floating:toggle', () => {
    if (floatingWindow && !floatingWindow.isDestroyed()) {
      closeFloatingWindow()
      return { open: false }
    } else {
      createFloatingWindow()
      return { open: true }
    }
  })

  ipcMain.handle('floating:close', () => {
    closeFloatingWindow()
    return { open: false }
  })

  ipcMain.handle('floating:is-open', () => {
    return { open: !!(floatingWindow && !floatingWindow.isDestroyed()) }
  })

  createWindow()

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('before-quit', () => {
  // cleanup if needed
})
