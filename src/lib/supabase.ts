// src/lib/supabase.ts
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { getSupabaseSingleton } from '@/lib/supabase-browser'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

let serverClient: SupabaseClient | null = null

export const supabase: SupabaseClient =
  typeof window === 'undefined'
    ? (serverClient ??= createClient(supabaseUrl, supabaseAnonKey))
    : getSupabaseSingleton()