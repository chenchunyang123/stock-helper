import type { ViewType } from './Sidebar'
import { WatchList } from '@renderer/components/watchlist/WatchList'
import { KLineChartView } from '@renderer/components/chart/KLineChartView'

interface MainContentProps {
  activeView: ViewType
  selectedStock: { symbol: string; name: string } | null
  onSelectStock: (stock: { symbol: string; name: string }) => void
  onBackToList: () => void
}

export function MainContent({
  activeView,
  selectedStock,
  onSelectStock,
  onBackToList
}: MainContentProps): React.JSX.Element {
  const renderContent = (): React.JSX.Element => {
    switch (activeView) {
      case 'watchlist':
        if (selectedStock) {
          return (
            <KLineChartView
              symbol={selectedStock.symbol}
              name={selectedStock.name}
              onBack={onBackToList}
            />
          )
        }
        return <WatchList onSelectStock={onSelectStock} />
      case 'chart':
        if (selectedStock) {
          return (
            <KLineChartView
              symbol={selectedStock.symbol}
              name={selectedStock.name}
              onBack={onBackToList}
            />
          )
        }
        return (
          <div className="flex h-full items-center justify-center text-muted-foreground">
            <p>请从自选股列表中选择一只股票查看 K 线图</p>
          </div>
        )
      case 'settings':
        return (
          <div className="flex h-full items-center justify-center text-muted-foreground">
            <p>设置页面（开发中...）</p>
          </div>
        )
      default:
        return <WatchList onSelectStock={onSelectStock} />
    }
  }

  return <div className="flex h-full flex-1 flex-col overflow-hidden">{renderContent()}</div>
}
