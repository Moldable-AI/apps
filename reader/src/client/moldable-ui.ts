import type { ComponentType, HTMLAttributes, ReactNode } from 'react'
import { ScrollArea as SharedScrollArea } from '../../node_modules/@moldable-ai/ui/dist/components/ui/scroll-area.js'
import { Toolbar as SharedToolbar } from '../../node_modules/@moldable-ai/ui/dist/components/ui/toolbar.js'

export { cn } from '../../node_modules/@moldable-ai/ui/dist/lib/utils.js'
export {
  ThemeProvider,
  useTheme,
} from '../../node_modules/@moldable-ai/ui/dist/lib/theme.js'
export {
  WORKSPACE_HEADER,
  WorkspaceProvider,
  useWorkspace,
} from '../../node_modules/@moldable-ai/ui/dist/lib/workspace.js'
export { installMoldableFrameLifecycle } from '../../node_modules/@moldable-ai/ui/dist/lib/frame-lifecycle.js'
export {
  AppErrorBoundary,
  type AppErrorSource,
} from '../../node_modules/@moldable-ai/ui/dist/components/app-error-boundary.js'
export {
  AppFrame,
  AppFrameContent,
} from '../../node_modules/@moldable-ai/ui/dist/components/ui/app-frame.js'
export {
  AppHeader,
  AppShell,
  DesktopOnly,
  MobileOnly,
  ResponsiveLayout,
} from '../../node_modules/@moldable-ai/ui/dist/components/ui/app-shell.js'
export {
  isInMoldable,
  popMoldableNavigation,
  pushMoldableNavigation,
  sendToMoldable,
  useMoldableCommands,
  useMoldableNavigationPop,
} from '../../node_modules/@moldable-ai/ui/dist/lib/commands.js'
export {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../../node_modules/@moldable-ai/ui/dist/components/ui/alert-dialog.js'
export { Button } from '../../node_modules/@moldable-ai/ui/dist/components/ui/button.js'
export {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../node_modules/@moldable-ai/ui/dist/components/ui/dialog.js'
export {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../node_modules/@moldable-ai/ui/dist/components/ui/dropdown-menu.js'
export { Input } from '../../node_modules/@moldable-ai/ui/dist/components/ui/input.js'
export { Label } from '../../node_modules/@moldable-ai/ui/dist/components/ui/label.js'
export { Progress } from '../../node_modules/@moldable-ai/ui/dist/components/ui/progress.js'
export const ScrollArea = SharedScrollArea as ComponentType<
  HTMLAttributes<HTMLDivElement> & {
    children?: ReactNode
    safeBottom?: boolean
    scrollbars?: 'vertical' | 'horizontal' | 'both' | 'none'
    viewportClassName?: string
  }
>
export {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '../../node_modules/@moldable-ai/ui/dist/components/ui/sheet.js'
export { Skeleton } from '../../node_modules/@moldable-ai/ui/dist/components/ui/skeleton.js'
export { Slider } from '../../node_modules/@moldable-ai/ui/dist/components/ui/slider.js'
export { Spinner } from '../../node_modules/@moldable-ai/ui/dist/components/ui/spinner.js'
export { Switch } from '../../node_modules/@moldable-ai/ui/dist/components/ui/switch.js'
export const Toolbar = SharedToolbar as ComponentType<
  HTMLAttributes<HTMLElement> & {
    children?: ReactNode
    density?: 'compact' | 'default' | 'comfortable'
    draggable?: boolean
    inset?: 'auto' | 'none' | 'windowControls' | 'windowControlsAndButton'
    material?: 'regular' | 'clear' | 'none'
    position?: 'static' | 'top' | 'bottom'
    variant?: 'default' | 'plain' | 'panel'
  }
>
export {
  ToolbarActions,
  ToolbarContent,
  ToolbarDescription,
  ToolbarGroup,
  ToolbarSeparator,
  ToolbarTitle,
} from '../../node_modules/@moldable-ai/ui/dist/components/ui/toolbar.js'
export {
  ToggleGroup,
  ToggleGroupItem,
} from '../../node_modules/@moldable-ai/ui/dist/components/ui/toggle-group.js'
export {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '../../node_modules/@moldable-ai/ui/dist/components/ui/tooltip.js'
