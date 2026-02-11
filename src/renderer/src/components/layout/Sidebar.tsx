import { Star, BarChart3, Settings, MessageSquare, PanelTop } from 'lucide-react'
import { cn } from '@renderer/lib/utils'
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@renderer/components/ui/tooltip'

export type ViewType = 'watchlist' | 'chart' | 'settings'

interface SidebarProps {
  activeView: ViewType
  onViewChange: (view: ViewType) => void
  onToggleChat: () => void
  isChatOpen: boolean
  onToggleFloating: () => void
  isFloatingOpen: boolean
}

const navItems: { id: ViewType; icon: typeof Star; label: string }[] = [
  { id: 'watchlist', icon: Star, label: '自选股' },
  { id: 'chart', icon: BarChart3, label: '行情' },
  { id: 'settings', icon: Settings, label: '设置' }
]

export function Sidebar({
  activeView,
  onViewChange,
  onToggleChat,
  isChatOpen,
  onToggleFloating,
  isFloatingOpen
}: SidebarProps): React.JSX.Element {
  return (
    <TooltipProvider delayDuration={0}>
      <div className="flex h-full w-12 flex-col items-center border-r border-border bg-background py-2">
        {/* Nav icons */}
        <div className="flex flex-1 flex-col items-center gap-1">
          {navItems.map((item) => {
            const Icon = item.icon
            const isActive = activeView === item.id
            return (
              <Tooltip key={item.id}>
                <TooltipTrigger asChild>
                  <button
                    onClick={() => onViewChange(item.id)}
                    className={cn(
                      'flex h-10 w-10 items-center justify-center rounded-md transition-colors',
                      isActive
                        ? 'bg-accent text-accent-foreground'
                        : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground'
                    )}
                  >
                    <Icon className="h-5 w-5" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="right">
                  <p>{item.label}</p>
                </TooltipContent>
              </Tooltip>
            )
          })}
        </div>

        {/* Bottom section */}
        <div className="flex flex-col items-center gap-1 pb-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={onToggleFloating}
                className={cn(
                  'flex h-10 w-10 items-center justify-center rounded-md transition-colors',
                  isFloatingOpen
                    ? 'bg-accent text-accent-foreground'
                    : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground'
                )}
              >
                <PanelTop className="h-5 w-5" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">
              <p>悬浮行情</p>
            </TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={onToggleChat}
                className={cn(
                  'flex h-10 w-10 items-center justify-center rounded-md transition-colors',
                  isChatOpen
                    ? 'bg-accent text-accent-foreground'
                    : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground'
                )}
              >
                <MessageSquare className="h-5 w-5" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">
              <p>AI 助手</p>
            </TooltipContent>
          </Tooltip>
        </div>
      </div>
    </TooltipProvider>
  )
}
