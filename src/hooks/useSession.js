import { useEffect, useRef, useState } from 'react'
import { signIn, signOut, verifyUser, watchSession } from '../api/auth'

const idleSeconds = 30 * 60
const events = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']

function saveDeadline(key, seconds) {
  const secure = location.protocol === 'https:' ? '; Secure' : ''
  document.cookie = key + '=' + (Date.now() + seconds * 1000)
    + '; Max-Age=' + seconds + '; Path=/; SameSite=Strict' + secure
}

function remaining(key) {
  const cookie = document.cookie.split('; ').find(item => item.startsWith(key + '='))
  return Number(cookie?.split('=')[1] || 0) - Date.now()
}

export default function useSession() {
  const [user, setUser] = useState(undefined)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const signingIn = useRef(false)

  useEffect(() => {
    let timer
    let validation
    let current
    let lastActivity = 0

    function reset() {
      clearTimeout(timer)
      clearTimeout(validation)
      current = null
      setUser(null)
    }

    function check() {
      if (!current) return
      clearTimeout(timer)
      const timeLeft = remaining(current.key)
      if (!(timeLeft > 0)) {
        reset()
        setError('Session expired. Sign in again.')
        validation = setTimeout(async () => {
          try {
            const { error } = await signOut()
            if (error) throw error
          } catch {
            setError('Session expired. Could not reach Supabase to finish signing out.')
          }
        }, 0)
        return
      }
      timer = setTimeout(check, timeLeft)
    }

    function record(event) {
      if (!current || !event.isTrusted || Date.now() - lastActivity < 1000) return
      lastActivity = Date.now()
      if (remaining(current.key) > 0) saveDeadline(current.key, idleSeconds)
      check()
    }

    const unsubscribe = watchSession((event, session) => {
      if (!session) {
        reset()
        return
      }
      if (session.access_token === current?.access_token) {
        check()
        return
      }
      clearTimeout(validation)
      const key = 'money-idle-' + session.user.id
      if (event === 'SIGNED_IN' && signingIn.current) {
        saveDeadline(key, idleSeconds)
        signingIn.current = false
      }
      if (current?.key !== key) setUser(undefined)
      const candidate = { key, access_token: session.access_token }
      current = candidate
      check()
      if (!current) return

      validation = setTimeout(async () => {
        try {
          const { data, error } = await verifyUser(session.access_token)
          if (current !== candidate) return
          check()
          if (!current) return
          if (error || !data.user) {
            reset()
            setError('Could not verify your session. Sign in again.')
            return
          }
          setUser(data.user)
          setError('')
        } catch {
          if (current !== candidate) return
          reset()
          setError('Could not verify your session. Check your connection and reload.')
        }
      }, 0)
    })

    window.addEventListener('pageshow', check)
    document.addEventListener('visibilitychange', check)
    events.forEach(event => window.addEventListener(event, record, { passive: true }))
    return () => {
      current = null
      clearTimeout(timer)
      clearTimeout(validation)
      unsubscribe()
      window.removeEventListener('pageshow', check)
      document.removeEventListener('visibilitychange', check)
      events.forEach(event => window.removeEventListener(event, record))
    }
  }, [])

  async function authenticate(email, password) {
    if (busy) return
    setBusy(true)
    setError('')
    signingIn.current = !user
    try {
      const result = user ? await signOut() : await signIn(email, password)
      if (result.error) setError(result.error.message)
      else if (user) saveDeadline('money-idle-' + user.id, 0)
    } catch {
      setError('Could not reach the login service. Please try again.')
    } finally {
      signingIn.current = false
      setBusy(false)
    }
  }

  return { user, busy, error, authenticate }
}
