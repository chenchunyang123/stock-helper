import { useState, useEffect } from 'react'
import { TitleBar } from './components/layout/TitleBar'
import { Sidebar, type ViewType } from './components/layout/Sidebar'
import { MainContent } from './components/layout/MainContent'
import { ChatPanel } from './components/layout/ChatPanel'
import { useWatchlistStore } from './stores/watchlist-store'

function App(): React.JSX.Element {
  const [activeView, setActiveView] = useState<ViewType>('watchlist')
  const [isChatOpen, setIsChatOpen] = useState(false)
  const [isFloatingOpen, setIsFloatingOpen] = useState(false)
  const [selectedStock, setSelectedStock] = useState<{ symbol: string; name: string } | null>(null)
  const initFromStore = useWatchlistStore((s) => s.initFromStore)

  // Initialize watchlist from persistent storage
  useEffect(() => {
    initFromStore()
  }, [initFromStore])

  // Listen for floating window closed from main process
  useEffect(() => {
    const unsubscribe = window.floatingAPI.onClosed(() => {
      setIsFloatingOpen(false)
    })
    return unsubscribe
  }, [])

  const handleViewChange = (view: ViewType): void => {
    setActiveView(view)
    if (view !== 'watchlist' && view !== 'chart') {
      setSelectedStock(null)
    }
  }

  const handleSelectStock = (stock: { symbol: string; name: string }): void => {
    setSelectedStock(stock)
  }

  const handleBackToList = (): void => {
    setSelectedStock(null)
  }

  const handleToggleFloating = async (): Promise<void> => {
    const result = await window.floatingAPI.toggle()
    if (result && typeof result === 'object' && 'open' in result) {
      setIsFloatingOpen(result.open as boolean)
    }
  }

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden">
      {/* Top title bar (drag region) */}
      <TitleBar />

      {/* Main body: sidebar + content + chat */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left sidebar */}
        <Sidebar
          activeView={activeView}
          onViewChange={handleViewChange}
          onToggleChat={() => setIsChatOpen(!isChatOpen)}
          isChatOpen={isChatOpen}
          onToggleFloating={handleToggleFloating}
          isFloatingOpen={isFloatingOpen}
        />

        {/* Center content */}
        <MainContent
          activeView={activeView}
          selectedStock={selectedStock}
          onSelectStock={handleSelectStock}
          onBackToList={handleBackToList}
        />

        {/* Right chat panel */}
        {isChatOpen && <ChatPanel onClose={() => setIsChatOpen(false)} />}
      </div>
    </div>
  )
}

export default App
