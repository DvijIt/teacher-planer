import type { H3Event } from 'h3'
import type { Database } from '~~/types/supabase'
import { createClient } from '@supabase/supabase-js'

export function useServerSupabase(_: H3Event) {
  const config = useRuntimeConfig()

  // Service role client (bypasses RLS)
  return createClient<Database>(
    config.public.supabaseUrl,
    config.supabaseServiceKey,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    },
  )
}
