const paths = {
  day: 'M4 5h16v16H4z M8 3v4m8-4v4M4 10h16M8 15h3',
  month: 'M4 20V10h4v10zm6 0V4h4v16zm6 0V8h4v12z',
  overall: 'M10 3a9 9 0 1 0 11 11H10z M14 3v7h7a9 9 0 0 0-7-7z',
  loans: 'M3 8h18l-5-5m5 13H3l5 5',
  export: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  exit: 'M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5',
  credit: 'M18 6 6 18M6 7v11h11',
  debit: 'M6 18 18 6M7 6h11v11',
  balance: 'M3 7h17v13H3V6l14-3v4m4 5h-6v4h6z',
  plus: 'M5 12h14M12 5v14',
  receipt: 'M5 3l3 2 4-2 4 2 3-2v18l-3-2-4 2-4-2-3 2zM9 9h6m-6 4h4',
}

export function Icon({ name }) {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d={paths[name]} />
  </svg>
}

export function Brand() {
  return <div className="brand"><i aria-hidden="true" />Money Manager</div>
}
