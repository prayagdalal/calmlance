import { router } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { uid } from '@/lib/format';
import type { ClientEvent, ShareKind } from '@/lib/share';
import { act, say } from '@/store';
import { IconButton, Txt } from './kit';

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
const DONE: Record<string, string> = { message: 'Message sent', approve: 'Approved', answers: 'Answers sent', testimonial: 'Thank you' };
/** In a preview, what the client does lands straight in your own app, the same way it would for real. */
export const tryOut = (share: ShareKind, ref_id: string) => async (kind: string, body: object = {}) => {
  act.apply({ id: uid(), share, ref_id, kind: kind as ClientEvent['kind'], body: body as Record<string, unknown>, at: Date.now() });
  if (DONE[kind]) say(DONE[kind]);
  return true;
};
