import { useEffect, useMemo, useState } from 'react'
import { supabase } from './supabase'
import Loans from './Loans'

const today = () => new Date().toLocaleDateString('en-CA') // YYYY-MM-DD, local time
const inr = n => '₹' + Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const totals = rows => {
  const credit = rows.filter(r => r.type === 'credit').reduce((s, r) => s + +r.amount, 0)
  const debit = rows.filter(r => r.type === 'debit').reduce((s, r) => s + +r.amount, 0)
  return { credit, debit, balance: credit - debit }
}
const monthName = m => new Date(m + '-01').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })

function Summary({ t }) {
  return (
    <div className="sum">
      <div><span>Credit</span><b className="cr">{inr(t.credit)}</b></div>
      <div><span>Debit</span><b className="dr">{inr(t.debit)}</b></div>
      <div><span>Balance</span><b className={t.balance < 0 ? 'dr' : ''}>{inr(t.balance)}</b></div>
    </div>
  )
}

export default function Dashboard({ user, onSignOut, busy, authError }) {
  const [rows, setRows] = useState([])
  const [tab, setTab] = useState('day')
  const [date, setDate] = useState(today())
  const [month, setMonth] = useState(today().slice(0, 7))
  const [form, setForm] = useState({ type: 'debit', amount: '', note: '' })
  const [msg, setMsg] = useState('')

  async function load() {
    const { data, error } = await supabase.from('transactions').select('*')
      .order('date', { ascending: false }).order('created_at', { ascending: false })
    if (error) setMsg('Could not load transactions: ' + error.message); else setRows(data)
  }
  useEffect(() => { load() }, [])

  async function add(e) {
    e.preventDefault()
    const amount = parseFloat(form.amount)
    if (!(amount > 0)) return setMsg('Enter an amount above 0.')
    const { error } = await supabase.from('transactions').insert({ date, type: form.type, amount, note: form.note })
    if (error) return setMsg('Could not save: ' + error.message)
    setForm({ ...form, amount: '', note: '' }); setMsg(''); load()
  }
  async function remove(id) {
    if (!window.confirm('Delete this entry?')) return
    await supabase.from('transactions').delete().eq('id', id); load()
  }
  function exportCsv() {
    const lines = ['date,type,amount,note', ...rows.map(r =>
      [r.date, r.type, r.amount, '"' + (r.note || '').replace(/"/g, '""') + '"'].join(','))]
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }))
    a.download = `transactions-${today()}.csv`; a.click()
  }

  const dayRows = rows.filter(r => r.date === date)
  const monthRows = rows.filter(r => r.date.startsWith(month))
  const days = useMemo(() => {
    const g = {}; monthRows.forEach(r => (g[r.date] ||= []).push(r))
    return Object.entries(g).sort((a, b) => b[0].localeCompare(a[0]))
  }, [monthRows])
  const months = useMemo(() => {
    const g = {}; rows.forEach(r => (g[r.date.slice(0, 7)] ||= []).push(r))
    return Object.entries(g).sort((a, b) => b[0].localeCompare(a[0]))
  }, [rows])

  return (
    <div className="wrap">
      <header>
        <h1>Money Manager</h1>
        <div className="row">
          <span className="muted small">{user.email}</span>
          <button className="ghost" onClick={exportCsv}>Export CSV</button>
          <button className="ghost" disabled={busy} onClick={onSignOut}>{busy ? 'Signing out…' : 'Sign out'}</button>
        </div>
      </header>
      {authError && <p className="err" role="alert">{authError}</p>}

      <nav>
        {[['day', 'Day'], ['month', 'Month'], ['overall', 'Overall'], ['loans', 'Loans']].map(([k, l]) =>
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}
      </nav>
      {msg && <p className="err">{msg}</p>}

      {tab === 'day' && <section>
        <div className="row"><input type="date" value={date} onChange={e => setDate(e.target.value)} />
          {date !== today() && <button className="ghost" onClick={() => setDate(today())}>Today</button>}</div>
        <form onSubmit={add} className="panel add">
          <div className="seg">
            {['debit', 'credit'].map(t => <button type="button" key={t}
              className={form.type === t ? 'on ' + t : ''} onClick={() => setForm({ ...form, type: t })}>
              {t === 'debit' ? 'Debit (spent)' : 'Credit (received)'}</button>)}
          </div>
          <input type="number" step="0.01" min="0" placeholder="Amount ₹" value={form.amount}
            onChange={e => setForm({ ...form, amount: e.target.value })} required />
          <input placeholder="Note (optional)" value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} />
          <button>Add entry</button>
        </form>
        <Summary t={totals(dayRows)} />
        {dayRows.length === 0 ? <p className="muted">No entries on this day. Add one above.</p> :
          <ul className="list">{dayRows.map(r => <li key={r.id}>
            <span>{r.note || (r.type === 'credit' ? 'Received' : 'Spent')}</span>
            <b className={r.type === 'credit' ? 'cr' : 'dr'}>{r.type === 'credit' ? '+' : '−'}{inr(r.amount)}</b>
            <button className="x" onClick={() => remove(r.id)} aria-label="Delete">×</button>
          </li>)}</ul>}
      </section>}

      {tab === 'month' && <section>
        <input type="month" value={month} onChange={e => setMonth(e.target.value)} />
        <h2>{monthName(month)}</h2>
        <Summary t={totals(monthRows)} />
        {days.length === 0 ? <p className="muted">No entries this month.</p> :
          <table><thead><tr><th>Date</th><th>Credit</th><th>Debit</th><th>Net</th></tr></thead>
            <tbody>{days.map(([d, rs]) => { const t = totals(rs); return (
              <tr key={d} onClick={() => { setDate(d); setTab('day') }}>
                <td>{new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', weekday: 'short' })}</td>
                <td className="cr">{inr(t.credit)}</td><td className="dr">{inr(t.debit)}</td>
                <td className={t.balance < 0 ? 'dr' : ''}>{inr(t.balance)}</td></tr>) })}</tbody></table>}
      </section>}

      {tab === 'loans' && <Loans onLedgerChange={load} />}

      {tab === 'overall' && <section>
        <h2>All time</h2>
        <Summary t={totals(rows)} />
        <table><thead><tr><th>Month</th><th>Credit</th><th>Debit</th><th>Net</th></tr></thead>
          <tbody>{months.map(([m, rs]) => { const t = totals(rs); return (
            <tr key={m} onClick={() => { setMonth(m); setTab('month') }}>
              <td>{monthName(m)}</td><td className="cr">{inr(t.credit)}</td>
              <td className="dr">{inr(t.debit)}</td><td className={t.balance < 0 ? 'dr' : ''}>{inr(t.balance)}</td></tr>) })}</tbody></table>
      </section>}
    </div>
  )
}
