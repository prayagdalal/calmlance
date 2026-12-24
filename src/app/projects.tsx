import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { hours, money, near } from '@/lib/format';
import { minutesOn, nextMilestone, progress, projectPrice } from '@/lib/insight';
import { act, useStore } from '@/store';
import { useWide } from '@/theme';
import { Button, Empty, IconButton, Line, Switcher, Txt } from '@/ui/kit';
import { Page } from '@/ui/shell';
import { ProjectSheet } from '@/ui/sheets';
import { Well } from '@/ui/water';

export default function Projects() {
  const wide = useWide(), d = useStore();
  const [view, setView] = useState<'live' | 'done'>('live'), [adding, setAdding] = useState(false);
  const open = (id: string) => router.push(`/project/${id}` as never);
  const list = d.projects.filter((p) => p.done === (view === 'done')).sort((a, b) => (nextMilestone(a)?.due ?? a.dueAt) - (nextMilestone(b)?.due ?? b.dueAt));
  const who = (id: string) => { const k = d.clients.find((x) => x.id === id); return k?.company || k?.name || ''; };
  return (
    <Page title="Projects" actions={<Button small kind="quiet" icon="plus" onPress={() => setAdding(true)}>New project</Button>}>
      <Switcher label="Show" value={view} options={[['live', 'Live'], ['done', 'Finished']]} onChange={setView} />
      <View>
        {list.map((p, i) => {
          const next = nextMilestone(p), late = next && next.due < Date.now() - 86400000, on = d.timer?.projectId === p.id;
          return (
            <Line key={p.id} first={!i} label={p.title} onPress={() => open(p.id)} pad={18}>
              <Well level={progress(p)} size={wide ? 68 : 58} />
              <View style={{ flex: 1.6, minWidth: 0, gap: 2 }}><Txt as="head" numberOfLines={wide ? 1 : 2}>{p.title}</Txt><Txt as="small" color="soft" numberOfLines={1}>{who(p.clientId)}</Txt>{!wide && next && <Txt as="small" color={late ? 'sunInk' : 'soft'} numberOfLines={1}>{next.title} {near(next.due)}</Txt>}</View>
              {wide && <View style={{ flex: 1 }}><Txt as="medium">{next?.title ?? 'All parts finished'}</Txt>{next && <Txt as="small" color={late ? 'sunInk' : 'soft'}>Due {near(next.due)}</Txt>}</View>}
              {wide && <View style={{ width: 110, alignItems: 'flex-end' }}><Txt as="medium">{projectPrice(p) ? money(projectPrice(p), p.currency) : 'Hourly'}</Txt><Txt as="small" color="soft">{hours(minutesOn(p))}</Txt></View>}
              {!p.done && <IconButton icon={on ? 'stop' : 'play'} fill label={on ? `Stop the timer on ${p.title}` : `Start the timer on ${p.title}`} onPress={() => (on ? act.stopTimer() : act.startTimer(p.id))} />}
            </Line>
          );
        })}
      </View>
      {!list.length && <Empty title={view === 'done' ? 'No finished projects yet' : 'No live projects'} text={view === 'done' ? 'When you finish one, it moves here with its time and earnings.' : 'Projects start on their own when a client accepts a proposal. You can also add one yourself.'} action={view === 'live' ? 'New project' : undefined} onPress={() => setAdding(true)} />}
      <ProjectSheet open={adding} onClose={() => setAdding(false)} onDone={open} />
    </Page>
  );
}
