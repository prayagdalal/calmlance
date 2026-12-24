import { useLocalSearchParams } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { useStore } from '@/store';
import { useGutter, useTheme, useWide } from '@/theme';
import { Txt } from '@/ui/kit';
import { ClientStrip, Paper } from '@/ui/paper';

export default function ClientInvoice() {
  const { id } = useLocalSearchParams<{ id: string }>(), c = useTheme(), g = useGutter(), wide = useWide();
  const i = useStore((s) => s.invoices.find((x) => x.id === id)), client = useStore((s) => s.clients.find((x) => x.id === i?.clientId));
  return (
    <View style={{ flex: 1, backgroundColor: c.wash }}>
      <ClientStrip who={client?.company || client?.name || 'your client'} back={`/invoice/${id}`} />
      <ScrollView contentContainerStyle={{ padding: g, paddingVertical: wide ? 56 : 20, alignItems: 'center' }}><View style={{ width: '100%', maxWidth: 700 }}>{i ? <Paper i={i} /> : <Txt as="head">This invoice isn't here any more</Txt>}</View></ScrollView>
    </View>
  );
}
