import { enquiryShare } from '@/lib/share';
import { useStore } from '@/store';
import { EnquiryView } from '@/ui/public';
import { ClientStrip, tryOut } from '@/ui/strip';

export default function PreviewEnquiry() {
  const s = useStore();
  return <EnquiryView d={enquiryShare(s)} onAct={tryOut('enquiry', 'me')} strip={<ClientStrip who="people" back="/showcase" />} />;
}
