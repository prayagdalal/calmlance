import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { invoiceHtml } from './invoice-html';
import type { PaperData } from './share';

export async function savePdf(p: PaperData) {
  const { uri } = await Print.printToFileAsync({ html: invoiceHtml(p) });
  await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: `Invoice ${p.number}` });
}
