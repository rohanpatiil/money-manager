import { useEffect, useState } from 'react'
import { supabase } from './supabase'

const today = () => new Date().toLocaleDateString('en-CA')
const inr = n => '₹' + Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const fmt = d => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

export default function Loans({ onLedgerChange }) {
  const [loans, setLoans] = useState([])
  const [form, setForm] = useState({ kind: 'borrowed', person: '', amount: '', date: today(), note: '', in_ledger: true })
  const [msg, setMsg] = useState('')

  async function load() {
    const { data, error } = await supabase.from('loans').select('*').order('date', { ascending: false })
    if (error) setMsg('Could not load loans: ' + error.message); else setLoans(data)
  }
  useEffect(() => { load() }, [])

  async function add(e) {
    e.preventDefault()
    const amount = parseFloat(form.amount)
    if (!(amount > 0)) return setMsg('Enter an amount above 0.')
    const person = form.person.trim()
    const { error } = await supabase.from('loans').insert({ ...form, person, amount })
    if (error) return setMsg('Could not save: ' + error.message)
    if (form.in_ledger) {
      const borrowed = form.kind === 'borrowed'
      await supabase.from('transactions').insert({
        date: form.date, amount, type: borrowed ? 'credit' : 'debit',
        note: (borrowed ? 'Borrowed from ' : 'Lent to ') + person + (form.note ? ' – ' + form.note : '')
      })
      onLedgerChange()
    }
    setForm({ ...form, person: '', amount: '', note: '' }); setMsg(''); load()
  }

  async function markReturned(l) {
    const q = l.kind === 'borrowed' ? `Mark ${inr(l.amount)} as paid back to ${l.person}?` : `Mark ${inr(l.amount)} as received back from ${l.person}?`
    if (!window.confirm(q)) return
    const { error } = await supabase.from('loans').update({ returned: true, returned_date: today() }).eq('id', l.id)
    if (error) return setMsg('Could not update: ' + error.message)
    if (l.in_ledger) {
      const borrowed = l.kind === 'borrowed'
      await supabase.from('transactions').insert({
        date: today(), amount: l.amount, type: borrowed ? 'debit' : 'credit',
        note: (borrowed ? 'Paid back to ' : 'Received back from ') + l.person
      })
      onLedgerChange()
    }
    load()
  }

  async function remove(l) {
    if (!window.confirm(`Delete this loan record for ${l.person}? Ledger entries already added stay in your ledger.`)) return
    await supabase.from('loans').delete().eq('id', l.id); load()
  }

  const pending = loans.filter(l => !l.returned)
  const done = loans.filter(l => l.returned)
  const youOwe = pending.filter(l => l.kind === 'borrowed').reduce((s, l) => s + +l.amount, 0)
  const owedToYou = pending.filter(l => l.kind === 'lent').reduce((s, l) => s + +l.amount, 0)

  const Item = ({ l }) => (
    <li className={l.returned ? 'done' : ''}>
      <span>
        <b>{l.person}</b> <span className="tag">{l.kind === 'borrowed' ? 'You borrowed' : 'You lent'}</span>
        <small className="muted">{fmt(l.date)}{l.note ? ' · ' + l.note : ''}
          {l.returned && ` · returned ${fmt(l.returned_date)}`}</small>
      </span>
      <b className={l.kind === 'borrowed' ? 'dr' : 'cr'}>{inr(l.amount)}</b>
      {!l.returned && <button className="ghost sm" onClick={() => markReturned(l)}>Mark returned</button>}
      <button className="x" onClick={() => remove(l)} aria-label="Delete">×</button>
    </li>
  )

  return (
    <section>
      {msg && <p className="err">{msg}</p>}
      <div className="sum two">
        <div><span>You owe others</span><b className="dr">{inr(youOwe)}</b></div>
        <div><span>Others owe you</span><b className="cr">{inr(owedToYou)}</b></div>
      </div>

      <form onSubmit={add} className="panel add">
        <div className="seg">
          <button type="button" className={form.kind === 'borrowed' ? 'on credit' : ''}
            onClick={() => setForm({ ...form, kind: 'borrowed' })}>I borrowed (took)</button>
          <button type="button" className={form.kind === 'lent' ? 'on debit' : ''}
            onClick={() => setForm({ ...form, kind: 'lent' })}>I lent (gave)</button>
        </div>
        <input placeholder={form.kind === 'borrowed' ? 'Borrowed from (name)' : 'Lent to (name)'} value={form.person}
          onChange={e => setForm({ ...form, person: e.target.value })} required />
        <div className="row">
          <input type="number" step="0.01" min="0" placeholder="Amount ₹" value={form.amount} style={{ flex: 1 }}
            onChange={e => setForm({ ...form, amount: e.target.value })} required />
          <input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} />
        </div>
        <input placeholder="Note (optional)" value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} />
        <label className="check">
          <input type="checkbox" checked={form.in_ledger} onChange={e => setForm({ ...form, in_ledger: e.target.checked })} />
          Also add to daily credit/debit
        </label>
        <button>Save loan</button>
      </form>

      <h2>Pending ({pending.length})</h2>
      {pending.length === 0 ? <p className="muted">Nothing pending. Everyone is settled.</p> :
        <ul className="list loans">{pending.map(l => <Item key={l.id} l={l} />)}</ul>}

      {done.length > 0 && <>
        <h2>Returned ({done.length})</h2>
        <ul className="list loans">{done.map(l => <Item key={l.id} l={l} />)}</ul>
      </>}
    </section>
  )
}
