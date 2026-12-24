import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { connected, openLink, signedIn, tellOwner, type Opened } from '@/lib/cloud';
import type { Accepted, EnquiryShare, PaperData, ProjectShare, ProposalShare } from '@/lib/share';
import { say } from '@/store';
import { useTheme } from '@/theme';
import { Button, Txt } from '@/ui/kit';
import { EnquiryView, InvoiceView, ProjectView, ProposalView, type Act } from '@/ui/public';
import { Mark, Water } from '@/ui/water';

/** The real page behind a client's private link. No account and nothing to install. */
export default function ClientLink() {
  const { token } = useLocalSearchParams<{ token: string }>(), c = useTheme();
  const [d, setD] = useState<Opened | null>(null), [state, setState] = useState<'loading' | 'gone' | 'offline' | 'ready'>('loading'), [yes, setYes] = useState<Accepted | null>(null);
  const load = useCallback(async () => {
    if (!connected || !token) { setState('gone'); return; }
    try {
      const x = await openLink(token);
      setD(x); setState(x ? 'ready' : 'gone');
      if (x && Platform.OS === 'web') { const p = x.payload as Partial<ProposalShare & ProjectShare & PaperData>; document.title = p.proposal?.title ?? p.project?.title ?? (p.number ? `Invoice ${p.number}` : 'Tell me about your project'); }
      return x;
    } catch { setState((s) => (s === 'ready' ? s : 'offline')); }
  }, [token]);
  useEffect(() => { void load().then((x) => { if (x && x.kind !== 'enquiry' && !signedIn()) void tellOwner(token, 'opened').catch(() => {}); }); }, [load, token]);

  const act: Act = async (k, body) => {
    try {
      const r = await tellOwner(token, k, body);
      if (r.accepted) setYes(r.accepted);
      if (d?.kind === 'project') {
        // Shows the change at once. The owner's app confirms it on its next sync.
        const p = structuredCopy(d.payload as ProjectShare), b = body as { text?: string; fileId?: string; answers?: { id: string; a: string }[] };
        if (k === 'message') p.project.news.push({ id: `local-${Date.now()}`, at: Date.now(), from: 'client', text: b.text ?? '' });
        if (k === 'approve') p.project.files = p.project.files.map((f) => (f.id === b.fileId ? { ...f, approved: true } : f));
        if (k === 'answers') p.project.questions = p.project.questions.map((q) => ({ ...q, a: b.answers?.find((a) => a.id === q.id)?.a ?? q.a }));
        if (k === 'testimonial') p.project.praised = true;
        setD({ ...d, payload: p });
        say({ message: 'Message sent', approve: 'Approved', answers: 'Answers sent', testimonial: 'Thank you' }[k] ?? 'Sent');
      }
      return true;
    } catch (e) { say(/slow down/.test(String(e)) ? 'Too many messages. Try again in an hour' : "That didn't send. Check your connection and try again"); return false; }
  };
  if (state !== 'ready' || !d) return (
    <View style={{ flex: 1, backgroundColor: c.lake, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 32 }}>
      <Water level={0.34} height={420} deep={c.water} top={c.foam} /><Mark size={44} onDark />
      {state === 'gone' && <><Txt as="title" center style={{ color: '#fff' }}>This link isn't active</Txt><Txt center style={{ color: '#fff', maxWidth: 360 }}>It may have been closed or copied without its last letters. Ask the person who sent it for a new one.</Txt></>}
      {state === 'offline' && <><Txt as="title" center style={{ color: '#fff' }}>Couldn't open this page</Txt><Button kind="onLake" onPress={() => { setState('loading'); void load(); }}>Try again</Button></>}
    </View>
  );
  const accepted = yes ?? d.accepted;
  if (d.kind === 'proposal') return <ProposalView d={d.payload as ProposalShare} accepted={accepted} onAct={act} />;
  if (d.kind === 'project') return <ProjectView d={d.payload as ProjectShare} onAct={act} />;
  if (d.kind === 'invoice') return <InvoiceView d={d.payload as PaperData} />;
  return <EnquiryView d={d.payload as EnquiryShare} onAct={act} />;
}
const structuredCopy = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
