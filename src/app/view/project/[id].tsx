import { useLocalSearchParams } from 'expo-router';
import { projectShare } from '@/lib/share';
import { useStore } from '@/store';
import { Txt } from '@/ui/kit';
import { ProjectView } from '@/ui/public';
import { Page } from '@/ui/shell';
import { ClientStrip, tryOut } from '@/ui/strip';

export default function PreviewProject() {
  const { id } = useLocalSearchParams<{ id: string }>(), s = useStore(), p = s.projects.find((x) => x.id === id);
  if (!p) return <Page title="This page isn't here any more" back="/projects"><Txt color="soft">The project may have been deleted.</Txt></Page>;
  const d = projectShare(s, p);
  return <ProjectView d={d} onAct={tryOut('project', p.id)} strip={<ClientStrip who={d.client.company || d.client.name} back={`/project/${id}`} />} />;
}
