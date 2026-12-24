import useSession from './hooks/useSession'
import Login from './Login'
import Dashboard from './Dashboard'

export default function App() {
  const { user, busy, error, authenticate } = useSession()
  if (user === undefined) return <p className="center">Loading…</p>
  return user
    ? <Dashboard key={user.id} user={user} onSignOut={() => authenticate()} busy={busy} authError={error} />
    : <Login onSignIn={authenticate} busy={busy} error={error} />
}
