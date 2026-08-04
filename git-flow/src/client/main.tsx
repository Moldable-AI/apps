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
import GitFlowPage from './app'
import './globals.css'
import { QueryProvider } from './query-provider'

installMoldableFrameLifecycle()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary appName="Git">
      <ThemeProvider>
        <WorkspaceProvider>
          <QueryProvider>
            <AppFrame>
              <AppFrameContent scrollable={false} chatSafe={false}>
                <GitFlowPage />
              </AppFrameContent>
            </AppFrame>
          </QueryProvider>
        </WorkspaceProvider>
      </ThemeProvider>
    </AppErrorBoundary>
  </StrictMode>,
)
