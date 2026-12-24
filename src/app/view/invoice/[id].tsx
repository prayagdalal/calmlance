import { useLocalSearchParams } from 'expo-router';
import { paper } from '@/lib/share';
import { useStore } from '@/store';
import { Txt } from '@/ui/kit';
import { InvoiceView } from '@/ui/public';
import { Page } from '@/ui/shell';
import { ClientStrip } from '@/ui/strip';

export default function PreviewInvoice() {
  const { id } = useLocalSearchParams<{ id: string }>(), s = useStore(), i = s.invoices.find((x) => x.id === id);
  if (!i) return <Page title="This invoice isn't here any more" back="/money"><Txt color="soft">It may have been deleted.</Txt></Page>;
  const d = paper(s, i);
  return <InvoiceView d={d} strip={<ClientStrip who={d.to.company || d.to.name} back={`/invoice/${id}`} />} />;
}
