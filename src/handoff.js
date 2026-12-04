import api, { route } from '@forge/api';

// Turn Atlassian Document Format (ADF) into plain text so the agent can read it.
function adfToText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (node.type === 'text') return node.text || '';
  const inner = (node.content || []).map(adfToText).join(node.type === 'doc' ? '\n' : '');
  return ['paragraph', 'heading', 'listItem'].includes(node.type) ? inner + '\n' : inner;
}

// Only accept keys that look like real Jira issue keys.
function cleanKey(key) {
  const k = String(key || '').trim().toUpperCase();
  if (!/^[A-Z][A-Z0-9_]+-\d+$/.test(k)) throw new Error('That is not a valid issue key.');
  return k;
}

// Action 1: read the issue, its latest comments and its links.
export async function getIssueContext(payload) {
  const key = cleanKey(payload.issueKey);
  const res = await api.asUser().requestJira(
    route`/rest/api/3/issue/${key}?fields=summary,description,status,assignee,labels,priority,duedate,issuelinks`
  );
  if (!res.ok) return { error: `Could not read ${key} (HTTP ${res.status}).` };
  const issue = await res.json();
  const f = issue.fields;

  const cRes = await api.asUser().requestJira(
    route`/rest/api/3/issue/${key}/comment?orderBy=-created&maxResults=10`
  );
  const comments = cRes.ok
    ? (await cRes.json()).comments.map((c) => ({
        author: c.author && c.author.displayName,
        created: c.created,
        text: adfToText(c.body).trim().slice(0, 1500),
      }))
    : [];

  return {
    key,
    summary: f.summary,
    status: f.status && f.status.name,
    priority: f.priority && f.priority.name,
    assignee: f.assignee ? f.assignee.displayName : 'unassigned',
    due: f.duedate || 'none',
    labels: f.labels || [],
    description: adfToText(f.description).trim().slice(0, 4000) || 'not stated',
    linkedIssues: (f.issuelinks || []).map((l) => {
      const other = l.outwardIssue || l.inwardIssue;
      return other ? `${l.type.name}: ${other.key} - ${other.fields.summary} [${other.fields.status.name}]` : null;
    }).filter(Boolean),
    recentComments: comments,
  };
}

// Action 2: post the approved packet as a comment, as the current user.
export async function postHandoff(payload) {
  const key = cleanKey(payload.issueKey);
  const packet = String(payload.packet || '').trim().slice(0, 20000);
  if (!packet) return { error: 'The handoff packet is empty.' };

  const body = {
    type: 'doc',
    version: 1,
    content: [
      { type: 'heading', attrs: { level: 3 }, content: [{ type: 'text', text: 'Handoff packet' }] },
      ...packet.split('\n').filter((l) => l.trim()).map((line) => ({
        type: 'paragraph',
        content: [{ type: 'text', text: line }],
      })),
    ],
  };
  const res = await api.asUser().requestJira(route`/rest/api/3/issue/${key}/comment`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ body }),
  });
  if (!res.ok) return { error: `Could not post to ${key} (HTTP ${res.status}).` };
  return { posted: true, issue: key };
}
