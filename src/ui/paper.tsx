import { router } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { date, money } from '@/lib/format';
import { invoiceTotal } from '@/lib/insight';
import type { Invoice } from '@/lib/types';
import { useStore } from '@/store';
import { useWide } from '@/theme';
import { IconButton, Txt } from './kit';

/** The invoice as the client gets it. Always on white, like paper. */
export function Paper({ i }: { i: Invoice }) {
  const wide = useWide(), me = useStore((s) => s.profile), client = useStore((s) => s.clients.find((c) => c.id === i.clientId)), total = invoiceTotal(i);
  const ink = '#09262E', soft = '#4B666E', line = '#DBE7E6';
  const T = ({ k, v }: { k: string; v: string }) => <View style={{ gap: 2, minWidth: 104 }}><Txt as="small" style={{ color: soft }}>{k}</Txt><Txt as="medium" selectable style={{ color: ink }}>{v}</Txt></View>;
  return (
    <View style={{ backgroundColor: '#fff', borderRadius: 6, padding: wide ? 44 : 24, gap: wide ? 34 : 26, boxShadow: '0 1px 2px rgba(6,40,50,0.12), 0 14px 44px rgba(6,40,50,0.12)' }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
        <View style={{ flex: 1, gap: 2 }}><Txt as="head" style={{ color: ink }}>{me.business || me.name}</Txt>{!!me.address && <Txt as="small" style={{ color: soft }}>{me.address}</Txt>}{!!me.email && <Txt as="small" style={{ color: soft }}>{me.email}</Txt>}{!!me.gstin && <Txt as="small" style={{ color: soft }}>GSTIN {me.gstin}</Txt>}</View>
        <View style={{ alignItems: 'flex-end' }}><Txt as="small" style={{ color: soft }}>{i.exportUnderLut ? 'Export invoice' : 'Invoice'}</Txt><Txt as="strong" style={{ color: ink }}>{i.number}</Txt></View>
      </View>
      <View style={{ gap: 2 }}><Txt as="display" style={{ color: ink, fontSize: wide ? 50 : 40, lineHeight: wide ? 56 : 46, letterSpacing: -1.9 }}>{money(total, i.currency)}</Txt><Txt style={{ color: soft }}>{i.paid ? `Paid on ${date(i.paid.at)}` : `Please pay by ${date(i.dueAt)}`}</Txt></View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 22, columnGap: 36 }}><T k="For" v={[client?.company || client?.name, client?.company && client?.name].filter(Boolean).join('\n')} /><T k="Date" v={date(i.issuedAt)} /><T k="Due" v={date(i.dueAt)} /></View>
      <View>{i.items.map((x, n) => <View key={n} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 20, paddingVertical: 14, borderTopWidth: 1, borderColor: line }}><Txt style={{ color: ink, flex: 1 }}>{x.title || 'Work'}</Txt><Txt as="medium" style={{ color: ink }}>{money(x.amount, i.currency, true)}</Txt></View>)}<View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 14, borderTopWidth: 2, borderColor: ink }}><Txt as="strong" style={{ color: ink }}>Total</Txt><Txt as="strong" style={{ color: ink }}>{money(total, i.currency, true)}</Txt></View></View>
      {(!!me.payDetails || !!me.payLink) && <View style={{ gap: 4 }}><Txt as="small" style={{ color: soft }}>How to pay</Txt>{!!me.payDetails && <Txt selectable style={{ color: ink }}>{me.payDetails}</Txt>}{!!me.payLink && <Txt selectable style={{ color: '#0D5265' }}>{me.payLink}</Txt>}</View>}
      {i.exportUnderLut && <Txt as="small" style={{ color: soft }}>Supply meant for export under bond or letter of undertaking without payment of integrated tax.{me.lut ? ` LUT ${me.lut}.` : ''}</Txt>}
    </View>
  );
}

/** The dark strip that tells you you're looking at your client's side. */
export function ClientStrip({ who, back }: { who: string; back: string }) {
  const safe = useSafeAreaInsets();
  return (
    <View style={{ backgroundColor: '#07262F', paddingTop: safe.top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 6, minHeight: 48 }}>
        <Txt as="small" style={{ color: '#D5E6E8', flex: 1 }}>This is what {who} will see</Txt>
        <IconButton icon="x" label="Close client view" color="#fff" bg="transparent" onPress={() => (router.canGoBack() ? router.back() : router.replace(back as never))} />
      </View>
    </View>
  );
}
