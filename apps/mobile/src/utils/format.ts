export function formatCurrency(amount: number, currency = 'USD'): string {
  const sym = currency === 'USD' ? '$' : `${currency} `;
  const sign = amount < 0 ? '-' : '';
  return `${sign}${sym}${Math.abs(amount).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatShortDate(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function toIsoDateInput(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}
