import { date, money } from './format';
import type { PaperData } from './share';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`).replace(/\n/g, '<br>');
/** The same invoice as on screen, as a page that prints cleanly on A4 or Letter. */
export function invoiceHtml(p: PaperData): string {
  const m = (n: number) => esc(money(n, p.currency, true));
  const small = (s: string) => (s ? `<div class="s">${esc(s)}</div>` : '');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(p.number)}</title><style>
@page{margin:18mm}*{box-sizing:border-box}body{margin:0;font:15px/1.5 -apple-system,"Helvetica Neue",Roboto,Arial,sans-serif;color:#09262E;-webkit-print-color-adjust:exact}
.row{display:flex;justify-content:space-between;gap:28px}.s{font-size:13px;color:#4B666E}.n{font-size:19px;font-weight:600}.big{font-size:46px;letter-spacing:-1.6px;font-weight:500;line-height:1.1;margin:38px 0 2px}
.facts{display:flex;gap:44px;margin:32px 0 30px}table{width:100%;border-collapse:collapse}td{padding:12px 0;border-top:1px solid #DBE7E6;vertical-align:top}td:last-child{text-align:right;white-space:nowrap;padding-left:24px}tr.t td{border-top:2px solid #09262E;font-weight:600}tr{page-break-inside:avoid}.pay{margin-top:34px;page-break-inside:avoid}
</style></head><body>
<div class="row"><div><div class="n">${esc(p.from.business || p.from.name)}</div>${small(p.from.address)}${small(p.from.email)}${small(p.from.gstin ? `GSTIN ${p.from.gstin}` : '')}</div><div style="text-align:right"><div class="s">${p.kind === 'export' ? 'Export invoice' : 'Invoice'}</div><b>${esc(p.number)}</b></div></div>
<div class="big">${m(p.total)}</div><div class="s">${p.paidAt ? `Paid on ${date(p.paidAt)}` : `Please pay by ${date(p.dueAt)}`}</div>
<div class="facts"><div><div class="s">For</div>${esc([p.to.company || p.to.name, p.to.company ? p.to.name : ''].filter(Boolean).join('\n'))}</div><div><div class="s">Date</div>${date(p.issuedAt)}</div><div><div class="s">Due</div>${date(p.dueAt)}</div></div>
<table>${p.items.map((x) => `<tr><td>${esc(x.title || 'Work')}</td><td>${m(x.amount)}</td></tr>`).join('')}<tr class="t"><td>Total</td><td>${m(p.total)}</td></tr></table>
${p.from.payDetails || p.from.payLink ? `<div class="pay"><div class="s">How to pay</div>${esc([p.from.payDetails, p.from.payLink].filter(Boolean).join('\n'))}</div>` : ''}
${p.kind === 'export' ? `<div class="pay s">Supply meant for export under bond or letter of undertaking without payment of integrated tax.${p.from.lut ? ` LUT ${esc(p.from.lut)}.` : ''}</div>` : ''}
</body></html>`;
}
