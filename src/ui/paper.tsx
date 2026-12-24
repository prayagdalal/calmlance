import { View } from 'react-native';
import { date, money } from '@/lib/format';
import type { PaperData } from '@/lib/share';
import { useWide } from '@/theme';
import { Txt } from './kit';

const ink = '#09262E', soft = '#4B666E', line = '#DBE7E6';
const Fact = ({ k, v }: { k: string; v: string }) => <View style={{ gap: 2, minWidth: 104 }}><Txt as="small" style={{ color: soft }}>{k}</Txt><Txt as="medium" selectable style={{ color: ink }}>{v}</Txt></View>;

/** The invoice as the client gets it. Always on white, like paper. */
export function Paper({ d }: { d: PaperData }) {
  const wide = useWide(), f = d.from;
  return (
    <View style={{ backgroundColor: '#fff', borderRadius: 6, padding: wide ? 44 : 24, gap: wide ? 34 : 26, boxShadow: '0 1px 2px rgba(6,40,50,0.12), 0 14px 44px rgba(6,40,50,0.12)' }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
        <View style={{ flex: 1, gap: 2 }}><Txt as="head" style={{ color: ink }}>{f.business || f.name}</Txt>{[f.address, f.email, f.gstin && `GSTIN ${f.gstin}`].filter(Boolean).map((t) => <Txt key={t} as="small" style={{ color: soft }}>{t}</Txt>)}</View>
        <View style={{ alignItems: 'flex-end' }}><Txt as="small" style={{ color: soft }}>{d.kind === 'export' ? 'Export invoice' : 'Invoice'}</Txt><Txt as="strong" style={{ color: ink }}>{d.number}</Txt></View>
      </View>
      <View style={{ gap: 2 }}><Txt as="display" style={{ color: ink, fontSize: wide ? 50 : 40, lineHeight: wide ? 56 : 46, letterSpacing: -1.9 }}>{money(d.total, d.currency)}</Txt><Txt style={{ color: soft }}>{d.paidAt ? `Paid on ${date(d.paidAt)}` : `Please pay by ${date(d.dueAt)}`}</Txt></View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 22, columnGap: 36 }}><Fact k="For" v={[d.to.company || d.to.name, d.to.company && d.to.name].filter(Boolean).join('\n')} /><Fact k="Date" v={date(d.issuedAt)} /><Fact k="Due" v={date(d.dueAt)} /></View>
      <View>{d.items.map((x, n) => <View key={n} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 20, paddingVertical: 14, borderTopWidth: 1, borderColor: line }}><Txt style={{ color: ink, flex: 1 }}>{x.title || 'Work'}</Txt><Txt as="medium" style={{ color: ink }}>{money(x.amount, d.currency, true)}</Txt></View>)}<View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 14, borderTopWidth: 2, borderColor: ink }}><Txt as="strong" style={{ color: ink }}>Total</Txt><Txt as="strong" style={{ color: ink }}>{money(d.total, d.currency, true)}</Txt></View></View>
      {(!!f.payDetails || !!f.payLink) && <View style={{ gap: 4 }}><Txt as="small" style={{ color: soft }}>How to pay</Txt>{!!f.payDetails && <Txt selectable style={{ color: ink }}>{f.payDetails}</Txt>}{!!f.payLink && <Txt selectable style={{ color: '#0D5265' }}>{f.payLink}</Txt>}</View>}
      {d.kind === 'export' && <Txt as="small" style={{ color: soft }}>Supply meant for export under bond or letter of undertaking without payment of integrated tax.{f.lut ? ` LUT ${f.lut}.` : ''}</Txt>}
    </View>
  );
}
