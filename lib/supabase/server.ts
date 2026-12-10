import { createClient, SupabaseClient } from '@supabase/supabase-js'

let serviceClientInstance: SupabaseClient | null = null

const SERVER_AUTH_OPTIONS = {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
} as const

// Yönetici işlemleri için stateless Supabase istemcisi
export function getServiceClient() {
  if (serviceClientInstance) return serviceClientInstance

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !key) {
    throw new Error('Supabase URL veya Service Role Key tanımlanmamış (.env kontrol edin).')
  }

  serviceClientInstance = createClient(url, key, SERVER_AUTH_OPTIONS)
  return serviceClientInstance
}

// Kullanıcı oturum işlemleri için istek başına izole, stateless anonim istemci
export function getAnonClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!url || !key) {
    throw new Error('Supabase URL veya Anon Key tanımlanmamış (.env kontrol edin).')
  }

  return createClient(url, key, SERVER_AUTH_OPTIONS)
}

