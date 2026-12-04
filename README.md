# A2A Handoff Agent (Forge + Rovo)

A Rovo agent for Jira that writes a clean task handoff for the next owner, a teammate or another AI agent, and posts it back to the issue.

Work gets lost at handoff. The next owner needs the goal, state, context, constraints, acceptance checks and open questions in one place. This agent reads the issue, its latest comments and linked issues, drafts the packet, shows it to you, and posts it as a comment only after you say yes.

## Requirements

Requires an Atlassian Cloud site with Rovo enabled (for the Rovo agent). The Jira issue panel "A2A Handoff" works on any Jira Cloud site, with or without Rovo.

## Testing instructions

1. Install the app on a Jira Cloud site (steps below).
2. Open any issue. Rovo: open Rovo chat, pick "A2A Handoff Agent", ask "Write a handoff for PROJ-123", approve the draft, and it posts as a comment.
3. Without Rovo: open the apps menu on the issue, choose "A2A Handoff", review the packet, click "Post handoff comment".

## How it works

- `get-issue-context` action: reads summary, description, status, assignee, due date, labels, linked issues and the last 10 comments, as the current user.
- `post-handoff` action: adds the approved packet as an issue comment, as the current user.
- Issue panel: builds the same packet from issue facts and posts it on click.
- Agent prompt: fixed packet format (GOAL, STATE, CONTEXT, CONSTRAINTS, ACCEPTANCE, OPEN QUESTIONS, NEXT OWNER). Uses only facts from the issue and writes "not stated" when something is missing.

Scopes: `read:jira-work`, `write:jira-work`. No external services, no secrets, no egress.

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
