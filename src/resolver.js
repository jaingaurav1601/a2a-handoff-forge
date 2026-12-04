import Resolver from '@forge/resolver';
import { getIssueContext, postHandoff } from './handoff';

const resolver = new Resolver();

// Build the same packet the Rovo agent writes, from issue facts only.
function buildPacket(ctx) {
  const lines = [
    `GOAL: ${ctx.summary}`,
    `STATE: ${ctx.status}, priority ${ctx.priority || 'not stated'}, assignee ${ctx.assignee}.`,
    `CONTEXT: ${ctx.description.replace(/\s+/g, ' ')}`,
  ];
  if (ctx.linkedIssues.length) lines.push(`LINKED WORK: ${ctx.linkedIssues.join('; ')}`);
  if (ctx.recentComments.length) {
    lines.push(`RECENT COMMENTS: ${ctx.recentComments.map((c) => `${c.author}: ${c.text.replace(/\s+/g, ' ')}`).join(' | ')}`);
  }
  lines.push(`CONSTRAINTS: due ${ctx.due}; labels ${ctx.labels.join(', ') || 'none'}. Scope limits are in the description.`);
  lines.push('ACCEPTANCE: not stated. Confirm with the previous owner.');
  lines.push('OPEN QUESTIONS: not stated.');
  lines.push('NEXT OWNER: not stated.');
  return lines.join('\n');
}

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
