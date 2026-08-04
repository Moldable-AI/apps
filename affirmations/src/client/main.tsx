import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  AppErrorBoundary,
  AppFrame,
  AppFrameContent,
  ThemeProvider,
  WorkspaceProvider,
  installMoldableFrameLifecycle,
} from '@moldable-ai/ui'
import { QueryProvider } from '@/lib/query-provider'
import Home from './app'
import './globals.css'

installMoldableFrameLifecycle()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary appName="Daily Affirmations">
      <ThemeProvider>
        <WorkspaceProvider>
          <QueryProvider>
            <AppFrame>
              <AppFrameContent scrollable={false} chatSafe={false}>
                <Home />
              </AppFrameContent>
            </AppFrame>
          </QueryProvider>
        </WorkspaceProvider>
      </ThemeProvider>
    </AppErrorBoundary>
  </StrictMode>,
)
