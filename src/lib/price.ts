const tidy = (n: number) => { const step = n >= 10000 ? 500 : n >= 2000 ? 100 : n >= 400 ? 50 : 10; return Math.ceil(n / step) * step; };

/** Price for a job: the hours, some room for surprises, a rush charge, then enough extra to cover what the platform keeps. */
export function jobPrice(x: { hours: number; rate: number; buffer: number; rush: boolean; fee: number }) {
  const work = x.hours * x.rate, extra = work * (x.buffer / 100), rush = x.rush ? (work + extra) * 0.25 : 0, need = work + extra + rush;
  const price = need > 0 ? tidy(need / (1 - Math.min(60, x.fee) / 100)) : 0;
  return { work, extra, rush, fee: Math.round(price * x.fee) / 100, price };
}
/** The hourly rate that actually leaves what you want to take home. */
export function neededRate(x: { takeHome: number; costs: number; tax: number; hoursWeek: number; weeksOff: number }) {
  const paidHours = Math.max(1, (x.hoursWeek * Math.max(1, 52 - x.weeksOff)) / 12);
  return Math.ceil((x.takeHome / (1 - Math.min(80, x.tax) / 100) + x.costs) / paidHours);
}
