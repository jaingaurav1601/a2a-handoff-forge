import test from 'node:test';
import assert from 'node:assert/strict';
import { adfToText, cleanKey, buildPacket, packetToA2A } from '../src/lib/packet.js';

const ctx = {
  key: 'HAND-1',
  summary: 'Migrate invoice export job to the new queue',
  status: 'Backlog',
  priority: 'Medium',
  assignee: 'Gaurav Jain',
  due: 'none',
  labels: [],
  description: 'The nightly invoice export runs on the old cron host.',
  linkedIssues: [],
  recentComments: [],
};

test('adfToText flattens nested ADF to plain text', () => {
  const adf = {
    type: 'doc',
    content: [
      { type: 'paragraph', content: [{ type: 'text', text: 'first' }] },
      { type: 'paragraph', content: [{ type: 'text', text: 'second' }] },
    ],
  };
  assert.equal(adfToText(adf).trim(), 'first\n\nsecond');
});

test('adfToText handles empty and missing input', () => {
  assert.equal(adfToText(null), '');
  assert.equal(adfToText({}), '');
});

test('cleanKey accepts real issue keys and normalises case', () => {
  assert.equal(cleanKey('hand-1'), 'HAND-1');
  assert.equal(cleanKey('  PROJ_2-34 '), 'PROJ_2-34');
});

test('cleanKey rejects junk', () => {
  assert.throws(() => cleanKey('1-2'));
  assert.throws(() => cleanKey('DROP TABLE'));
  assert.throws(() => cleanKey(''));
});

test('buildPacket has all seven sections in order', () => {
  const packet = buildPacket(ctx);
  const order = ['GOAL:', 'STATE:', 'CONTEXT:', 'CONSTRAINTS:', 'ACCEPTANCE:', 'OPEN QUESTIONS:', 'NEXT OWNER:'];
  let at = -1;
  for (const s of order) {
    const i = packet.indexOf(s);
    assert.ok(i > at, `${s} missing or out of order`);
    at = i;
  }
});

test('buildPacket marks unknowns as not stated instead of inventing them', () => {
  const packet = buildPacket(ctx);
  assert.match(packet, /ACCEPTANCE: not stated/);
  assert.match(packet, /OPEN QUESTIONS: not stated/);
  assert.match(packet, /NEXT OWNER: not stated/);
});

test('buildPacket includes linked work and comments only when present', () => {
  assert.ok(!buildPacket(ctx).includes('LINKED WORK:'));
  const withLinks = buildPacket({ ...ctx, linkedIssues: ['blocks: HAND-2 - x [To Do]'], recentComments: [{ author: 'Sam', text: 'looks good' }] });
  assert.match(withLinks, /LINKED WORK: blocks: HAND-2/);
  assert.match(withLinks, /RECENT COMMENTS: Sam: looks good/);
});

test('packetToA2A emits an A2A-style agent message with text and data parts', () => {
  const packet = buildPacket(ctx);
  const a2a = packetToA2A(ctx, packet);
  assert.equal(a2a.protocol, 'a2a-handoff/1.0');
  assert.equal(a2a.kind, 'message');
  assert.equal(a2a.role, 'agent');
  const kinds = a2a.parts.map((p) => p.kind);
  assert.deepEqual(kinds, ['text', 'data']);
  assert.equal(a2a.parts[0].text, packet);
  const data = a2a.parts[1].data;
  assert.equal(data.issue, 'HAND-1');
  assert.equal(data.goal, ctx.summary);
  assert.equal(data.state.status, 'Backlog');
  assert.equal(data.acceptance, 'not stated');
  assert.equal(data.nextOwner, 'not stated');
});

test('packetToA2A data part is JSON-serialisable', () => {
  const a2a = packetToA2A(ctx, buildPacket(ctx));
  const round = JSON.parse(JSON.stringify(a2a));
  assert.equal(round.parts[1].data.issue, 'HAND-1');
});
