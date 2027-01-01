import React from 'react'
import ReactDOM from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from './App'
import { watchInstallPrompt } from './pwa/installPrompt'
import { registerServiceWorker, reloadWhenOutdated } from './pwa/serviceWorker'
import { shouldRetry } from './utils/describeFetchError'
import { preloadCurrentPage } from './utils/pageChunks'
import './fonts.css'
import './index.css'

watchInstallPrompt()
registerServiceWorker()
reloadWhenOutdated()
preloadCurrentPage()

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: shouldRetry,
      // Coming back to the app fixes what failed while it was away (a phone
      // drops its connections when it locks), and leaves the rest alone.
      refetchOnWindowFocus: (query) => query.state.status === 'error',
    },
  },
})

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </React.StrictMode>,
)
