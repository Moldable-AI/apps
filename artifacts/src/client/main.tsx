import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  AppErrorBoundary,
  AppFrame,
  AppFrameContent,
  ThemeProvider,
  WorkspaceProvider,
  installMoldableFrameLifecycle,
} from './lib/moldable-ui'
import { App } from './app'
import './globals.css'
import { QueryProvider } from './query-provider'

installMoldableFrameLifecycle()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary appName="Artifacts">
      <ThemeProvider sidebarStyle="floating">
        <WorkspaceProvider>
          <QueryProvider>
            <AppFrame nativeMaterial={{ background: true }}>
              <AppFrameContent scrollable={false} chatSafe={false}>
                <App />
              </AppFrameContent>
            </AppFrame>
          </QueryProvider>
        </WorkspaceProvider>
      </ThemeProvider>
    </AppErrorBoundary>
  </StrictMode>,
)
