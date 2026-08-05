import { createClient } from '@supabase/supabase-js'
import type { H3Event } from 'h3'
import type { Database } from '~~/types/supabase'

export function useServerSupabase(event: H3Event) {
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
    }
  )
}

// Get authenticated user from request
export async function getServerUser(event: H3Event) {
  const authHeader = getHeader(event, 'authorization')
  
  if (!authHeader?.startsWith('Bearer ')) {
    return null
  }
  
  const token = authHeader.replace('Bearer ', '')
  const config = useRuntimeConfig()
  
  const client = createClient<Database>(
    config.public.supabaseUrl,
    config.public.supabaseKey
  )
  
  const { data: { user }, error } = await client.auth.getUser(token)
  
  if (error || !user) {
    return null
  }
  
  return user
}