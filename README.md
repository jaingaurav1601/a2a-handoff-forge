# A2A Handoff Agent (Forge + Rovo)

[![test](https://github.com/jaingaurav1601/a2a-handoff-forge/actions/workflows/test.yml/badge.svg)](https://github.com/jaingaurav1601/a2a-handoff-forge/actions/workflows/test.yml)

A Rovo agent and Jira issue panel that write a clean task handoff for the next owner, a teammate or another AI agent, and post it back to the issue.

Work gets lost at handoff. The next owner needs the goal, state, context, constraints, acceptance checks and open questions in one place. This app reads the issue, its latest comments and linked issues, drafts the packet, shows it to you, and posts it as a comment only after you say yes.

## Requirements

Requires an Atlassian Cloud site with Rovo enabled (for the Rovo agent). The Jira issue panel "A2A Handoff" and the handoff webtrigger work on any Jira Cloud site, with or without Rovo.

## Testing instructions

1. Install the app on a Jira Cloud site (steps below).
2. Open any issue. Rovo: open Rovo chat, pick "A2A Handoff Agent", ask "Write a handoff for PROJ-123", approve the draft, and it posts as a comment.
3. Without Rovo: open the apps menu on the issue, choose "A2A Handoff", review the packet, click "Post handoff comment".
4. Machine-readable: call the handoff webtrigger for the site with `?issueKey=PROJ-123` to get the packet as JSON (see below).

## The A2A handoff artifact

Every posted handoff comment carries the packet in two forms: the human-readable text, and a machine-readable JSON block. The JSON follows the Agent2Agent message shape (`role` + `parts`), so a receiving agent can consume the handoff without parsing prose:

```json
{
  "protocol": "a2a-handoff/1.0",
  "kind": "message",
  "role": "agent",
  "parts": [
    { "kind": "text", "text": "GOAL: ... NEXT OWNER: not stated." },
    { "kind": "data", "data": { "issue": "PROJ-123", "goal": "...", "state": { "status": "...", "priority": "...", "assignee": "..." }, "context": "...", "linkedWork": [], "recentComments": [], "constraints": { "due": "...", "labels": [] }, "acceptance": "not stated", "openQuestions": "not stated", "nextOwner": "not stated" } }
  ]
}
```

The app also exposes a webtrigger (Forge web trigger URL, created per site with `forge webtrigger create`) that returns the current artifact for any issue:

```
GET <webtrigger-url>?issueKey=PROJ-123
```

The data part is rebuilt from live issue facts on every call. Anything the issue does not say stays `"not stated"`; the artifact never invents context. Web trigger URLs are unguessable but unauthenticated (Atlassian attaches no user to web trigger calls); treat them as read-only share links and delete them with `forge webtrigger delete` when done.

## How it works

- `get-issue-context` action: reads summary, description, status, assignee, due date, labels, linked issues and the last 10 comments, as the current user.
- `post-handoff` action: adds the approved packet as an issue comment, as the current user, with the A2A artifact embedded (the artifact data is read as the app).
- Issue panel: builds the same packet from issue facts and posts it on click.
- Webtrigger: serves the A2A artifact for an issue as JSON, reading as the app.
- Agent prompt: fixed packet format (GOAL, STATE, CONTEXT, CONSTRAINTS, ACCEPTANCE, OPEN QUESTIONS, NEXT OWNER). Uses only facts from the issue and writes "not stated" when something is missing.

Scopes: `read:jira-work`, `write:jira-work`. No external services, no secrets. The only egress is the app's own webtrigger URL, which serves issue data from the site it is installed on.

## Tests

```
npm test
```

Unit tests (node:test, no dependencies) cover the packet builder, the "not stated, never invent" rule, issue-key validation, ADF flattening, and the A2A artifact shape. CI runs them on every push via GitHub Actions.

## Run it

```
npm install -g @forge/cli
npm install
forge register   # or edit app.id in manifest.yml
forge deploy -e development
forge install -e development -p jira -s <your-site>.atlassian.net
```

Then open Rovo chat in Jira, pick "A2A Handoff Agent", and ask: "Write a handoff for PROJ-123".

## License

MIT
