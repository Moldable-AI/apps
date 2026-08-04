import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  AppErrorBoundary,
  AppFrame,
  ThemeProvider,
  WorkspaceProvider,
  installMoldableFrameLifecycle,
} from '@moldable-ai/ui'
import { App } from './app'
import './globals.css'
import { installMoldableDeliveryLifecycle } from './moldable-delivery-lifecycle'
import { QueryProvider } from './query-provider'

installMoldableFrameLifecycle()
installMoldableDeliveryLifecycle()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary appName="Piano">
      <ThemeProvider>
        <WorkspaceProvider>
          <QueryProvider>
            <AppFrame nativeMaterial={{ background: true }}>
              <App />
            </AppFrame>
          </QueryProvider>
        </WorkspaceProvider>
      </ThemeProvider>
    </AppErrorBoundary>
  </StrictMode>,
)
