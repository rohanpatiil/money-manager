import { supabase } from '../supabase'

export function watchSession(onChange) {
  const { data } = supabase.auth.onAuthStateChange(onChange)
  return () => data.subscription.unsubscribe()
}

export function signIn(email, password) {
  return supabase.auth.signInWithPassword({ email: email.trim(), password })
}

export function signOut() {
  return supabase.auth.signOut({ scope: 'local' })
}

export function verifyUser(token) {
  return supabase.auth.getUser(token)
}
