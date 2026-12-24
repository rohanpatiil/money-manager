import { useState } from 'react'
import { Brand } from './Icon'

export default function Login({ onSignIn, busy, error }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  function signIn(e) {
    e.preventDefault()
    onSignIn(email, password)
  }
  return (
    <div className="login">
      <form onSubmit={signIn} className="panel">
        <Brand />
        <h1>Welcome back</h1>
        <p className="muted">Sign in to see your ledger.</p>
        <label>Email<input type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} required /></label>
        <label>Password<input type="password" autoComplete="current-password" placeholder="Enter your password" value={password} onChange={e => setPassword(e.target.value)} required /></label>
        {error && <p className="err">{error}</p>}
        <button disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </div>
  )
}
