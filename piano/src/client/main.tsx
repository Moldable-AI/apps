import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  AppErrorBoundary,
  AppShell,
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

const isMobileWeb = import.meta.env.VITE_MOLDABLE_MOBILE_WEB === 'true'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary appName="Piano">
      <ThemeProvider
        platform={isMobileWeb ? 'ios' : 'macos'}
        platformVersion={isMobileWeb ? '26' : '27'}
      >
        <WorkspaceProvider>
          <QueryProvider>
            <AppShell title="Piano" nativeMaterial={{ background: true }}>
              <App />
            </AppShell>
          </QueryProvider>
        </WorkspaceProvider>
      </ThemeProvider>
    </AppErrorBoundary>
  </StrictMode>,
)
