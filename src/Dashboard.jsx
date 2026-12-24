import { useEffect, useMemo, useState } from 'react'
import { supabase } from './supabase'
import Loans from './Loans'
import { Brand, Icon } from './Icon'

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
      <div className="balance"><span><Icon name="balance" />Net balance</span><b>{inr(t.balance)}</b></div>
      <div><span><Icon name="credit" />Credit</span><b className="cr">{inr(t.credit)}</b></div>
      <div><span><Icon name="debit" />Debit</span><b className="dr">{inr(t.debit)}</b></div>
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
        <Brand />
        <nav aria-label="Ledger views">
          {[['day', 'Day'], ['month', 'Month'], ['overall', 'Overall'], ['loans', 'Loans']].map(([k, l]) =>
            <button key={k} aria-pressed={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
              <Icon name={k} />{l}</button>)}
        </nav>
        <div className="row">
          <span className="avatar" title={user.email} aria-label={user.email}>{user.email?.[0].toUpperCase()}</span>
          <button className="ghost" disabled={busy} onClick={onSignOut}><Icon name="exit" />{busy ? 'Signing out…' : 'Sign out'}</button>
        </div>
      </header>
      {authError && <p className="err" role="alert">{authError}</p>}

      <div className="toolbar">
        <h1>{{ day: 'Daily overview', month: 'Monthly overview', overall: 'All time', loans: 'Loans' }[tab]}</h1>
        <div className="row">
          {tab === 'day' && <>
            {date !== today() && <button className="ghost" onClick={() => setDate(today())}>Today</button>}
            <input aria-label="Entry date" type="date" value={date} onChange={e => setDate(e.target.value)} />
          </>}
          {tab === 'month' && <input aria-label="Month" type="month" value={month} onChange={e => setMonth(e.target.value)} />}
          <button className="ghost" onClick={exportCsv}><Icon name="export" />Export CSV</button>
        </div>
      </div>
      {msg && <p className="err">{msg}</p>}

      {tab === 'day' && <section>
        <Summary t={totals(dayRows)} />
        <div className="workspace">
        <form onSubmit={add} className="panel add">
          <h2>New entry</h2>
          <div className="seg">
            {['debit', 'credit'].map(t => <button type="button" key={t}
              className={form.type === t ? 'on ' + t : ''} onClick={() => setForm({ ...form, type: t })}>
              <Icon name={t} />{t === 'debit' ? 'Debit' : 'Credit'}</button>)}
          </div>
          <label>Amount (₹)<input type="number" step="0.01" min="0" placeholder="0.00" value={form.amount}
            onChange={e => setForm({ ...form, amount: e.target.value })} required /></label>
          <label>Note (optional)<input placeholder="What was this for?" value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} /></label>
          <button><Icon name="plus" />Add entry</button>
        </form>
        <div className="panel activity">
        <h2>Transactions <span className="tag">{dayRows.length}</span></h2>
        {dayRows.length === 0 ? <div className="empty"><Icon name="receipt" /><b>No transactions yet</b>
          <span>Add an entry to see it here.</span></div> :
          <ul className="list">{dayRows.map(r => <li key={r.id}>
            <i className={r.type}><Icon name={r.type} /></i>
            <span>{r.note || (r.type === 'credit' ? 'Received' : 'Spent')}</span>
            <b className={r.type === 'credit' ? 'cr' : 'dr'}>{r.type === 'credit' ? '+' : '−'}{inr(r.amount)}</b>
            <button className="x" onClick={() => remove(r.id)} aria-label="Delete">×</button>
          </li>)}</ul>}
        </div>
        </div>
      </section>}

      {tab === 'month' && <section>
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
