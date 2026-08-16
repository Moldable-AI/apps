import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AppErrorBoundary } from '@moldable-ai/ui'
import {
  AppFrameContent,
  AppShell,
  ThemeProvider,
  WorkspaceProvider,
  installMoldableFrameLifecycle,
} from './lib/moldable-ui'
import { App } from './app'
import './globals.css'
import { QueryProvider } from './query-provider'

installMoldableFrameLifecycle()

const isMobileWeb = import.meta.env.VITE_MOLDABLE_MOBILE_WEB === 'true'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary appName="Artifacts">
      <ThemeProvider
        sidebarStyle={isMobileWeb ? 'platform' : 'floating'}
        platform={isMobileWeb ? 'ios' : 'macos'}
        platformVersion={isMobileWeb ? '26' : '27'}
      >
        <WorkspaceProvider>
          <QueryProvider>
            <AppShell title="Artifacts" nativeMaterial={{ background: true }}>
              <AppFrameContent scrollable={false} chatSafe={false}>
                <App />
              </AppFrameContent>
            </AppShell>
          </QueryProvider>
        </WorkspaceProvider>
      </ThemeProvider>
    </AppErrorBoundary>
  </StrictMode>,
)
