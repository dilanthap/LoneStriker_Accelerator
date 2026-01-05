import 'react-native-url-polyfill/auto'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = 'https://oubpchipiwzdrrmcdmzt.supabase.co'
const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im91YnBjaGlwaXd6ZHJybWNkbXp0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjczNTAzNjUsImV4cCI6MjA4MjkyNjM2NX0.Ba8KK9yTXexJt0lhVPsWvCmEeKipyskBrfVU1WyWCcI'

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  {
    auth: {
      storage: AsyncStorage,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  }
)

