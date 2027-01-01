import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Missing Supabase environment variables. Check your .env file.',
  )
}

const AUTH_TIMEOUT_MS = 8_000

/** Every request to our API first waits for a valid sign-in. Opening the app
 *  after an hour away means refreshing it, and with no time limit one stalled
 *  refresh on a phone left the whole app loading forever. Supabase tries again
 *  by itself when a refresh fails. */
const fetchWithTimeout: typeof fetch = async (input, init) => {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), AUTH_TIMEOUT_MS)
  init?.signal?.addEventListener('abort', () => controller.abort(), { once: true })
  try {
    return await fetch(input, { ...init, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, { global: { fetch: fetchWithTimeout } })
