/**
 * Custom title bar for macOS-style window dragging.
 * Similar to Cursor IDE: a thin top bar that spans the full width,
 * with traffic lights on the left and app title in the center.
 */
export function TitleBar(): React.JSX.Element {
  return (
    <div
      className="flex h-9 w-full shrink-0 items-center border-b border-border bg-background select-none"
      style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
    >
      {/* Traffic light spacing (macOS) */}
      <div className="w-[72px] shrink-0" />

      {/* Center title */}
      <div className="flex-1 text-center text-xs text-muted-foreground font-medium tracking-wide">
        Stock Tool
      </div>

      {/* Right spacer to balance */}
      <div className="w-[72px] shrink-0" />
    </div>
  )
}
