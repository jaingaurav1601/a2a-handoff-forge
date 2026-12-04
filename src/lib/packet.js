// Pure handoff-packet logic. No Forge imports, so it can be unit tested.

// Turn Atlassian Document Format (ADF) into plain text.
export function adfToText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (node.type === 'text') return node.text || '';
  const inner = (node.content || []).map(adfToText).join(node.type === 'doc' ? '\n' : '');
  return ['paragraph', 'heading', 'listItem'].includes(node.type) ? inner + '\n' : inner;
}

// Only accept keys that look like real Jira issue keys.
export function cleanKey(key) {
  const k = String(key || '').trim().toUpperCase();
  if (!/^[A-Z][A-Z0-9_]+-\d+$/.test(k)) throw new Error('That is not a valid issue key.');
  return k;
}

// Build the human-readable packet from issue facts only. Anything the issue
// does not say is marked "not stated"; the packet never invents context.
export function buildPacket(ctx) {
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

// Build the machine-readable handoff artifact: an A2A-style agent message
// (role + parts, following the Agent2Agent message shape). The text part is
// the packet a human reads; the data part is the same handoff as structured
// JSON another agent can consume without parsing prose.
export function packetToA2A(ctx, packetText) {
  return {
    protocol: 'a2a-handoff/1.0',
    kind: 'message',
    role: 'agent',
    parts: [
      { kind: 'text', text: packetText },
      {
        kind: 'data',
        data: {
          issue: ctx.key,
          goal: ctx.summary,
          state: {
            status: ctx.status,
            priority: ctx.priority || 'not stated',
            assignee: ctx.assignee,
          },
          context: ctx.description,
          linkedWork: ctx.linkedIssues,
          recentComments: ctx.recentComments,
          constraints: {
            due: ctx.due,
            labels: ctx.labels,
            note: 'Scope limits are in the description.',
          },
          acceptance: 'not stated',
          openQuestions: 'not stated',
          nextOwner: 'not stated',
        },
      },
    ],
  };
}
