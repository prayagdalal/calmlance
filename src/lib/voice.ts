import { useEffect, useRef, useState } from 'react';

type Mod = typeof import('expo-speech-recognition').ExpoSpeechRecognitionModule;
let mod: Mod | null | undefined;
/** Speech needs a real build of the app. In Expo Go, or a browser without it, the button simply isn't shown. */
function speech(): Mod | null {
  if (mod !== undefined) return mod;
  // Loaded only when asked for: importing it at the top would stop the app opening in Expo Go.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  try { const m = (require('expo-speech-recognition') as typeof import('expo-speech-recognition')).ExpoSpeechRecognitionModule; mod = m.isRecognitionAvailable() ? m : null; } catch { mod = null; }
  return mod;
}
export const canSpeak = () => process.env.EXPO_PUBLIC_PREVIEW !== '1' && !!speech();

/** Speak instead of typing. New words are added after what's already there. */
export function useVoice(value: string, onChange: (v: string) => void, onProblem: (text: string) => void) {
  const [on, setOn] = useState(false);
  const base = useRef(''), done = useRef(''), change = useRef(onChange);
  useEffect(() => { change.current = onChange; });
  useEffect(() => {
    if (!on) return;
    const m = speech();
    if (!m) return;
    const show = (now: string) => change.current([base.current, (done.current + ' ' + now).trim()].filter(Boolean).join(base.current.endsWith('\n') ? '' : ' '));
    const subs = [
      m.addListener('result', (e) => { const t = e.results[0]?.transcript ?? ''; if (e.isFinal) { done.current = (done.current + ' ' + t).trim(); show(''); } else show(t); }),
      m.addListener('end', () => setOn(false)),
      m.addListener('error', (e) => { setOn(false); if (e.error !== 'aborted' && e.error !== 'no-speech') onProblem(e.error === 'not-allowed' ? 'Allow the microphone in your settings to speak' : "Couldn't hear that. Try again"); }),
    ];
    return () => subs.forEach((s) => s.remove());
  }, [on]); // eslint-disable-line react-hooks/exhaustive-deps
  const start = async () => {
    const m = speech();
    if (!m) return;
    const p = await m.requestPermissionsAsync().catch(() => ({ granted: false }));
    if (!p.granted) { onProblem('Allow the microphone in your settings to speak'); return; }
    base.current = value; done.current = ''; setOn(true);
    m.start({ interimResults: true, continuous: true, addsPunctuation: true });
  };
  return { on, start, stop: () => { speech()?.stop(); setOn(false); } };
}
