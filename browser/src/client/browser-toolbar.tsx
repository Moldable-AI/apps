import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ExternalLink,
  LoaderCircle,
  PanelLeft,
  RefreshCw,
  Search,
  Star,
} from 'lucide-react'
import { type FormEvent, type ReactNode, type RefObject, useState } from 'react'
import { IconButton, Toolbar } from '@moldable-ai/ui'

type BrowserToolbarProps = {
  addressInputRef: RefObject<HTMLInputElement | null>
  addressValue: string
  canGoBack?: boolean
  canGoForward?: boolean
  displayValue: string
  favicon?: ReactNode
  loading?: boolean
  onAddressChange: (value: string) => void
  onAddressReset: () => void
  onAddressSubmit: (event: FormEvent) => void
  onBack?: () => void
  onForward?: () => void
  onOpenExternal?: () => void
  onRefresh?: () => void
  onToggleBookmark?: () => void
  onToggleReader?: () => void
  onToggleSidebar: () => void
  reader?: boolean
  saved?: boolean
  sidebarVisible: boolean
}

export function BrowserToolbar({
  addressInputRef,
  addressValue,
  canGoBack,
  canGoForward,
  displayValue,
  favicon,
  loading,
  onAddressChange,
  onAddressReset,
  onAddressSubmit,
  onBack,
  onForward,
  onOpenExternal,
  onRefresh,
  onToggleBookmark,
  onToggleReader,
  onToggleSidebar,
  reader,
  saved,
  sidebarVisible,
}: BrowserToolbarProps) {
  const [addressFocused, setAddressFocused] = useState(false)
  const hasPage = Boolean(onRefresh)

  return (
    <Toolbar
      position="top"
      variant="plain"
      material="none"
      inset={sidebarVisible ? 'none' : 'auto'}
      className="border-border/60 bg-background/95 grid min-h-[3.25rem] shrink-0 grid-cols-[auto_minmax(8rem,1fr)_auto] items-center gap-2 border-b px-2 backdrop-blur-xl"
    >
      <div className="flex min-w-[5.25rem] items-center gap-0.5">
        <IconButton
          label="Back (⌘[)"
          tooltip
          variant="ghost"
          size="sm"
          disabled={!canGoBack}
          onClick={onBack}
        >
          <ArrowLeft />
        </IconButton>
        <IconButton
          label="Forward (⌘])"
          tooltip
          variant="ghost"
          size="sm"
          disabled={!canGoForward}
          onClick={onForward}
        >
          <ArrowRight />
        </IconButton>
        <IconButton
          label="Reload (⌘R)"
          tooltip
          variant="ghost"
          size="sm"
          disabled={!hasPage}
          onClick={onRefresh}
        >
          {loading ? <LoaderCircle className="animate-spin" /> : <RefreshCw />}
        </IconButton>
      </div>

      <form
        data-moldable-no-window-drag
        className="mx-auto w-full min-w-0 max-w-2xl"
        onSubmit={onAddressSubmit}
      >
        <div className="focus-within:border-border focus-within:bg-background focus-within:shadow-xs bg-muted/35 group relative flex h-8 items-center rounded-lg border border-transparent transition-[background-color,border-color,box-shadow]">
          <span className="text-muted-foreground pointer-events-none absolute left-2.5">
            {favicon ?? <Search className="size-3.5" />}
          </span>
          <input
            ref={addressInputRef}
            aria-label="Search or enter URL"
            value={addressFocused ? addressValue : displayValue}
            placeholder="Search or enter URL…"
            className="placeholder:text-muted-foreground h-full min-w-0 flex-1 bg-transparent px-8 text-center text-[13px] font-medium outline-none focus:text-left focus:font-normal"
            onChange={(event) => onAddressChange(event.target.value)}
            onFocus={(event) => {
              const input = event.currentTarget
              setAddressFocused(true)
              requestAnimationFrame(() => {
                if (document.activeElement === input) input.select()
              })
            }}
            onBlur={() => {
              setAddressFocused(false)
              onAddressReset()
            }}
          />
        </div>
      </form>

      <div className="flex min-w-[5.25rem] items-center justify-end gap-0.5">
        {hasPage ? (
          <>
            <IconButton
              label={saved ? 'Unpin favorite' : 'Pin favorite'}
              tooltip
              variant="ghost"
              size="sm"
              onClick={onToggleBookmark}
            >
              <Star className={saved ? 'fill-current' : undefined} />
            </IconButton>
            <IconButton
              label={reader ? 'Show live page' : 'Open reader view'}
              tooltip
              variant={reader ? 'secondary' : 'ghost'}
              size="sm"
              onClick={onToggleReader}
            >
              <BookOpen />
            </IconButton>
            <IconButton
              label="Open externally"
              tooltip
              variant="ghost"
              size="sm"
              onClick={onOpenExternal}
            >
              <ExternalLink />
            </IconButton>
          </>
        ) : null}
        <IconButton
          label={`${sidebarVisible ? 'Hide' : 'Show'} sidebar (⌘S)`}
          tooltip
          variant="ghost"
          size="sm"
          onClick={onToggleSidebar}
        >
          <PanelLeft />
        </IconButton>
      </div>
    </Toolbar>
  )
}
