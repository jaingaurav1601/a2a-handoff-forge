import Resolver from '@forge/resolver';
import { getIssueContext, postHandoff } from './handoff';
import { buildPacket, packetToA2A } from './lib/packet';

const resolver = new Resolver();

resolver.define('draft', async ({ context }) => {
  const key = context.extension.issue.key;
  const ctx = await getIssueContext({ issueKey: key });
  if (ctx.error) return { error: ctx.error };
  return { key, packet: buildPacket(ctx) };
});

resolver.define('post', async ({ payload, context }) => {
  const key = context.extension.issue.key;
  return postHandoff({ issueKey: key, packet: payload.packet });
});

export const handler = resolver.getDefinitions();
