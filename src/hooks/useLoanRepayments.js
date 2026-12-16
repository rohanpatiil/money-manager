import { useRef, useState } from 'react'
import { recordLoanRepayment } from '../api/loans'

const cents = amount => Math.round(Number(amount) * 100)
const today = () => new Date().toLocaleDateString('en-CA')

export function returnedAmount(loan) {
  if (loan.returned) return Number(loan.amount)
  return (loan.loan_repayments || []).reduce((sum, payment) => sum + cents(payment.amount), 0) / 100
}

export function remainingAmount(loan) {
  return Math.max(0, cents(loan.amount) - cents(returnedAmount(loan))) / 100
}

export default function useLoanRepayments({ loans, onSaved }) {
  const [repayment, setRepayment] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const savingRef = useRef(false)

  function start(loan) {
    if (savingRef.current) return
    setError('')
    setRepayment({
      id: crypto.randomUUID(), loanId: loan.id,
      amount: remainingAmount(loan).toFixed(2),
      date: loan.date > today() ? loan.date : today(), note: ''
    })
  }

  function change(field, value) {
    if (savingRef.current) return
    setRepayment(current => ({ ...current, [field]: value }))
    setError('')
  }

  function cancel() {
    if (savingRef.current) return
    setRepayment(null)
    setError('')
  }

  async function save(e) {
    e.preventDefault()
    if (savingRef.current || !repayment) return
    const loan = loans.find(item => item.id === repayment.loanId)
    if (!loan || loan.returned) return setError('This loan is already settled or no longer available.')
    const amount = repayment.amount.trim()
    if (!/^\d+(\.\d{1,2})?$/.test(amount) || !Number.isFinite(Number(amount)) || cents(amount) <= 0) {
      return setError('Enter an amount above 0 with no more than two decimal places.')
    }
    if (cents(amount) > cents(remainingAmount(loan))) {
      return setError('The repayment cannot exceed the remaining balance.')
    }
    if (!repayment.date || repayment.date < loan.date) {
      return setError('Choose a repayment date on or after the loan date.')
    }
    savingRef.current = true
    setSaving(true)
    setError('')
    try {
      const { error: saveError } = await recordLoanRepayment({ ...repayment, amount })
      if (saveError) throw saveError
    } catch (saveError) {
      setError('Could not save repayment: ' + saveError.message)
      savingRef.current = false
      setSaving(false)
      return
    }
    setRepayment(null)
    try {
      await onSaved(loan)
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  return { repayment, saving, error, start, change, cancel, save }
}
