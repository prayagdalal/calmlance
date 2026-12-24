import { invoiceHtml } from './invoice-html';
import type { PaperData } from './share';

/** Browsers save PDFs from their own print window, so we print just the invoice, not the app around it. */
export async function savePdf(p: PaperData) {
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;width:0;height:0;border:0;visibility:hidden';
  document.body.appendChild(f);
  const w = f.contentWindow!;
  w.document.open(); w.document.write(invoiceHtml(p)); w.document.close();
  await new Promise((r) => setTimeout(r, 120));
  w.addEventListener('afterprint', () => f.remove());
  w.focus(); w.print();
  setTimeout(() => f.remove(), 60000);
}
