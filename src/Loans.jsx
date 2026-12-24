import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { fetchLoans } from './api/loans'
import useLoanRepayments, { remainingAmount, returnedAmount } from './hooks/useLoanRepayments'

const today = () => new Date().toLocaleDateString('en-CA')
const inr = n => '₹' + Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const fmt = d => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

function LoanItem({ l, returns, onRemove }) {
  const active = returns.repayment?.loanId === l.id
  const history = [...(l.loan_repayments || [])].sort((a, b) =>
    b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at))
  const remaining = remainingAmount(l)

  return (
    <li className={l.returned ? 'done' : ''}>
      <div className="loan-row">
        <span className="loan-info">
          <b>{l.person}</b> <span className="tag">{l.kind === 'borrowed' ? 'You borrowed' : 'You lent'}</span>
          <small className="muted">{fmt(l.date)}{l.note ? ' · ' + l.note : ''}
            {l.returned && l.returned_date && ` · returned ${fmt(l.returned_date)}`}</small>
          <small className="muted">Original: {inr(l.amount)} · Returned: {inr(returnedAmount(l))}</small>
        </span>
        <span className="loan-balance">
          <small className="muted">{l.returned ? 'Settled' : 'Remaining'}</small>
          <b className={l.kind === 'borrowed' ? 'dr' : 'cr'}>{inr(remaining)}</b>
        </span>
        {!l.returned && <button className="ghost sm" disabled={returns.saving}
          onClick={() => returns.start(l)}>Mark returned</button>}
        <button className="x" disabled={returns.saving} onClick={() => onRemove(l)}
          aria-label={`Delete loan for ${l.person}`}>×</button>
      </div>
      {active && <form onSubmit={returns.save} className="panel add loan-repayment">
        <strong>{l.kind === 'borrowed' ? 'Repayment to ' : 'Return from '}{l.person}</strong>
        <p className="muted small">Return any amount up to {inr(remaining)}. The loan stays pending until fully returned.</p>
        <fieldset className="repayment-fields" disabled={returns.saving}>
          <div className="row">
            <label>Amount returned (₹)
              <input type="number" step="0.01" min="0.01" max={remaining.toFixed(2)}
                value={returns.repayment.amount} onChange={e => returns.change('amount', e.target.value)} required autoFocus />
            </label>
            <label>Return date
              <input type="date" min={l.date} value={returns.repayment.date}
                onChange={e => returns.change('date', e.target.value)} required />
            </label>
          </div>
          <label>Note (optional)
            <input value={returns.repayment.note} onChange={e => returns.change('note', e.target.value)} />
          </label>
          <small className="muted">{l.in_ledger
            ? 'This repayment amount will also be added to daily ' + (l.kind === 'borrowed' ? 'debit.' : 'credit.')
            : 'This repayment will only update the loan.'}</small>
          {returns.error && <p className="err" role="alert">{returns.error}</p>}
          <div className="row">
            <button type="submit">{returns.saving ? 'Saving…' : 'Save repayment'}</button>
            <button type="button" className="ghost" onClick={returns.cancel}>Cancel</button>
          </div>
        </fieldset>
      </form>}
      {history.length > 0 && <details className="loan-history">
        <summary>Repayment history ({history.length})</summary>
        {history.map(payment => <div key={payment.id} className="repayment-entry">
          <div className="row"><time dateTime={payment.date}>{fmt(payment.date)}</time><b>{inr(payment.amount)}</b></div>
          {payment.note && <p className="muted small">{payment.note}</p>}
        </div>)}
      </details>}
    </li>
  )
}

export default function Loans({ onLedgerChange }) {
  const [loans, setLoans] = useState([])
  const [form, setForm] = useState({ kind: 'borrowed', person: '', amount: '', date: today(), note: '', in_ledger: true })
  const [msg, setMsg] = useState('')

  async function load() {
    const { data, error } = await fetchLoans()
    if (error) setMsg('Could not load loans: ' + error.message); else { setLoans(data); setMsg('') }
  }
  useEffect(() => { load() }, [])

  const returns = useLoanRepayments({ loans, onSaved: async l => {
    await load()
    if (l.in_ledger) onLedgerChange()
  } })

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

  async function remove(l) {
    if (returns.saving) return
    if (!window.confirm(`Delete this loan record and its repayment history for ${l.person}? Ledger entries already added stay in your ledger.`)) return
    const { error } = await supabase.from('loans').delete().eq('id', l.id)
    if (error) return setMsg('Could not delete: ' + error.message)
    if (returns.repayment?.loanId === l.id) returns.cancel()
    load()
  }

  const pending = loans.filter(l => !l.returned)
  const done = loans.filter(l => l.returned)
  const youOwe = pending.filter(l => l.kind === 'borrowed').reduce((s, l) => s + Math.round(remainingAmount(l) * 100), 0) / 100
  const owedToYou = pending.filter(l => l.kind === 'lent').reduce((s, l) => s + Math.round(remainingAmount(l) * 100), 0) / 100

  return (
    <section>
      {msg && <p className="err" role="alert">{msg}</p>}
      <div className="sum two">
        <div><span>You owe others</span><b className="dr">{inr(youOwe)}</b></div>
        <div><span>Others owe you</span><b className="cr">{inr(owedToYou)}</b></div>
      </div>

      <div className="loan-layout">
      <form onSubmit={add} className="panel add">
        <h2>New loan</h2>
        <div className="seg">
          <button type="button" className={form.kind === 'borrowed' ? 'on credit' : ''}
            onClick={() => setForm({ ...form, kind: 'borrowed' })}>I borrowed</button>
          <button type="button" className={form.kind === 'lent' ? 'on debit' : ''}
            onClick={() => setForm({ ...form, kind: 'lent' })}>I lent</button>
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

      <div className="loan-records">
      <h2>Pending <span className="tag">{pending.length}</span></h2>
      {pending.length === 0 ? <p className="muted">Nothing pending. Everyone is settled.</p> :
        <ul className="list loans">{pending.map(l => <LoanItem key={l.id} l={l} returns={returns} onRemove={remove} />)}</ul>}

      {done.length > 0 && <>
        <h2>Returned <span className="tag">{done.length}</span></h2>
        <ul className="list loans">{done.map(l => <LoanItem key={l.id} l={l} returns={returns} onRemove={remove} />)}</ul>
      </>}
      </div>
      </div>
    </section>
  )
}
