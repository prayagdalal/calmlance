import type { Currency } from './types';

export const DAY = 86400000;
export const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);

const cache = new Map<string, Intl.NumberFormat>();
export function money(n: number, currency: Currency, exact = false) {
  const cents = exact || (Math.abs(n) < 100 && Math.round(n * 100) % 100 !== 0);
  const key = currency + cents;
  let f = cache.get(key);
  if (!f) {
    f = new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency', currency, currencyDisplay: 'narrowSymbol',
      minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0,
    });
    cache.set(key, f);
  }
  return f.format(n);
}

/** Rounded everyday rates to US dollars. Used only for totals across currencies. */
export const RATES: Record<Currency, number> = { USD: 1, EUR: 1.15, GBP: 1.32, INR: 0.0112, AUD: 0.66, CAD: 0.72, AED: 0.272 };
export const convert = (n: number, from: Currency, to: Currency) => (from === to ? n : (n * RATES[from]) / RATES[to]);

export const startOfDay = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const startOfMonth = (t: number, back = 0) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth() - back, 1).getTime(); };
export const daysBetween = (a: number, b: number) => Math.round((startOfDay(b) - startOfDay(a)) / DAY);

export const date = (t: number, now = Date.now()) => {
  const d = new Date(t);
  const sameYear = d.getFullYear() === new Date(now).getFullYear();
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) });
};
export const monthName = (t: number, style: 'long' | 'short' = 'long') => new Date(t).toLocaleDateString('en-US', { month: style });

/** "today", "in 3 days", "2 days ago" */
export function near(t: number, now = Date.now()) {
  const n = daysBetween(now, t);
  if (n === 0) return 'today';
  if (n === 1) return 'tomorrow';
  if (n === -1) return 'yesterday';
  if (Math.abs(n) > 21) return (n < 0 ? '' : 'on ') + date(t, now);
  return n > 0 ? `in ${n} days` : `${-n} days ago`;
}
export function hours(minutes: number) {
  const h = Math.floor(minutes / 60), m = Math.round(minutes % 60);
  return h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
}
export const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const first = (name: string) => name.trim().split(/\s+/)[0] || name;
