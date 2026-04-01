export function money(value) {
  const amount = Number(value || 0);
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: 2,
  }).format(amount);
}

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export function monthLabel(year, monthIndex) {
  const date = new Date(year, monthIndex, 1);
  return new Intl.DateTimeFormat('es-MX', {
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function formatIsoDate(isoDate) {
  const [year, month, day] = String(isoDate || '').split('-').map(Number);
  if (!year || !month || !day) return 'Fecha no definida';
  return new Intl.DateTimeFormat('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(year, month - 1, day));
}

export function isSameMonth(isoDate, year, monthIndex) {
  const [yy, mm] = String(isoDate || '').split('-').map(Number);
  return yy === year && mm === monthIndex + 1;
}

export function monthKey(year, monthIndex) {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
}

export function percent(value, total) {
  if (!total) return 0;
  return Math.round((value / total) * 100);
}

export function groupTransactionsByCategory(transactions, categoryNameById) {
  const totals = new Map();
  for (const item of transactions) {
    if (item.type !== 'expense') continue;
    const name = categoryNameById(item.categoryId);
    totals.set(name, (totals.get(name) || 0) + Number(item.amount || 0));
  }
  return Array.from(totals.entries())
    .map(([name, total]) => ({ name, total }))
    .sort((a, b) => b.total - a.total);
}
