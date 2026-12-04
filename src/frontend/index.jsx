import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Text, Button, Stack, SectionMessage } from '@forge/react';
import { invoke } from '@forge/bridge';

const App = () => {
  const [draft, setDraft] = useState(null);
  const [status, setStatus] = useState('');
  useEffect(() => { invoke('draft').then(setDraft); }, []);

  const post = async () => {
    const r = await invoke('post', { packet: draft.packet });
    setStatus(r.posted ? 'Posted as a comment on this issue.' : r.error);
  };

  if (!draft) return <Text>Building handoff packet...</Text>;
  if (draft.error) return <SectionMessage appearance="error"><Text>{draft.error}</Text></SectionMessage>;
  return (
    <Stack space="space.100">
      <Text>Handoff packet for {draft.key}. Review it, then post.</Text>
      {draft.packet.split("\n").map((l, i) => <Text key={i}>{l}</Text>)}
      <Button appearance="primary" onClick={post}>Post handoff comment</Button>
      {status ? <Text>{status}</Text> : null}
    </Stack>
  );
};

ForgeReconciler.render(<App />);
