import { router, useLocalSearchParams } from 'expo-router';
import { proposalShare } from '@/lib/share';
import { useStore } from '@/store';
import { Button, Txt } from '@/ui/kit';
import { ProposalView } from '@/ui/public';
import { Page } from '@/ui/shell';
import { ClientStrip, tryOut } from '@/ui/strip';

export default function PreviewProposal() {
  const { id } = useLocalSearchParams<{ id: string }>(), s = useStore();
  const p = s.proposals.find((x) => x.id === id), project = s.projects.find((x) => x.proposalId === id);
  if (!p) return <Page title="This proposal isn't here any more" back="/clients"><Txt color="soft">It may have been deleted.</Txt></Page>;
  const d = proposalShare(s, p);
  return <ProposalView d={d} accepted={p.accepted ?? null} onAct={tryOut('proposal', p.id)} strip={<ClientStrip who={d.client.company || d.client.name} back={`/proposal/${id}`} />}
    after={p.accepted && project && <Button kind="quiet" onPress={() => router.replace(`/project/${project.id}` as never)} style={{ alignSelf: 'flex-start' }}>Back to your project</Button>} />;
}
