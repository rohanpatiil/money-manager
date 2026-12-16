import { supabase } from '../supabase'

export function fetchLoans() {
  return supabase.from('loans').select('*, loan_repayments(*)').order('date', { ascending: false })
}

export function recordLoanRepayment(repayment) {
  return supabase.rpc('record_loan_repayment', {
    p_loan_id: repayment.loanId,
    p_repayment_id: repayment.id,
    p_amount: Number(repayment.amount),
    p_date: repayment.date,
    p_note: repayment.note.trim() || null
  })
}
