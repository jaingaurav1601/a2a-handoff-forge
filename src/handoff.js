import api, { route } from '@forge/api';
import { adfToText, cleanKey, buildPacket, packetToA2A } from './lib/packet';

// Action 1: read the issue, its latest comments and its links.
// Webtriggers have no user context, so they read as the app; the panel and
// the Rovo agent read as the user.
export async function getIssueContext(payload, { asApp = false } = {}) {
  const key = cleanKey(payload.issueKey);
  const caller = asApp ? api.asApp() : api.asUser();
  const res = await caller.requestJira(
    route`/rest/api/3/issue/${key}?fields=summary,description,status,assignee,labels,priority,duedate,issuelinks`
  );
  if (!res.ok) return { error: `Could not read ${key} (HTTP ${res.status}).` };
  const issue = await res.json();
  const f = issue.fields;

  const cRes = await caller.requestJira(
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
// The comment carries the human-readable packet plus the machine-readable
// A2A handoff artifact (JSON, rebuilt from live issue facts) in a code block.
export async function postHandoff(payload) {
  const key = cleanKey(payload.issueKey);
  const packet = String(payload.packet || '').trim().slice(0, 20000);
  if (!packet) return { error: 'The handoff packet is empty.' };

  const ctx = await getIssueContext({ issueKey: key }, { asApp: true });
  if (ctx.error) return { error: ctx.error };
  const a2a = packetToA2A(ctx, packet);

  const body = {
    type: 'doc',
    version: 1,
    content: [
      { type: 'heading', attrs: { level: 3 }, content: [{ type: 'text', text: 'Handoff packet' }] },
      ...packet.split('\n').filter((l) => l.trim()).map((line) => ({
        type: 'paragraph',
        content: [{ type: 'text', text: line }],
      })),
      { type: 'heading', attrs: { level: 4 }, content: [{ type: 'text', text: 'A2A handoff artifact (a2a-handoff/1.0)' }] },
      {
        type: 'codeBlock',
        attrs: { language: 'json' },
        content: [{ type: 'text', text: JSON.stringify(a2a, null, 2) }],
      },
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

// Webtrigger: return the current A2A handoff artifact for an issue as JSON.
// GET <webtrigger-url>?issueKey=PROJ-123
export async function webtriggerHandler(event) {
  const qp = event.queryParameters || {};
  const issueKey = Array.isArray(qp.issueKey) ? qp.issueKey[0] : qp.issueKey;
  if (!issueKey) {
    return {
      statusCode: 400,
      headers: { 'Content-Type': ['application/json'] },
      body: JSON.stringify({ error: 'Pass ?issueKey=PROJ-123' }),
    };
  }
  let ctx;
  try {
    ctx = await getIssueContext({ issueKey }, { asApp: true });
  } catch (e) {
    return {
      statusCode: 400,
      headers: { 'Content-Type': ['application/json'] },
      body: JSON.stringify({ error: e.message }),
    };
  }
  if (ctx.error) {
    return {
      statusCode: 502,
      headers: { 'Content-Type': ['application/json'] },
      body: JSON.stringify({ error: ctx.error }),
    };
  }
  const a2a = packetToA2A(ctx, buildPacket(ctx));
  return {
    statusCode: 200,
    headers: { 'Content-Type': ['application/json'] },
    body: JSON.stringify(a2a, null, 2),
  };
}
