# Contributing

Thanks for helping. This project is small on purpose, and the best contributions are small too.

## Ways to help

- The live product is the Bitcoin swarm on the homepage. Campaign tasks are claimed through `/protocol.txt`, not by editing this repo.
- Pick an open issue (look for `good first issue` or `help wanted`), or the tasks listed for this repo on [treasury21.co](https://treasury21.co/project/treasury21-token-board).
- Report a listing that breaks the rules (copied proprietary code, trademark misuse, piracy, a dead repo) using the Report button on the listing, or email takedown@treasury21.co for copyright notices.
- Improve docs, accessibility, or tests.

## AI-assisted pull requests are welcome

You can use Claude Code, Codex, Cursor, Aider, a local model, or write it by hand. The rules are the same for everyone:

1. You run the agent on your own machine and open the PR from your own GitHub account. No pooled or shared API keys.
2. You read the diff before you open the PR and you can explain every change. Unreviewed agent output will be closed.
3. Keep the PR to one task. State what changed and how you checked it.
4. `npm run check` must pass (typecheck plus tests). Add or update tests for behavior you change.
5. No copied proprietary code, assets, or trademarks. Anything cloned from a commercial product must be built from public docs and specs only.
6. Disclose AI assistance in the PR description. It is not penalized; it just helps review.

## Setup

```bash
npm install
npm run check
npm run preview   # in-memory demo at http://127.0.0.1:4173
```

Node 22 or newer. You do not need a Cloudflare account to develop or run the tests.

## Project rules that tests enforce

- Only OSI-licensed GitHub repos can be listed. The filter for brand names and piracy terms lives in `src/guardrails.ts`.
- The page-view counter must never store IP addresses, user agents, or cookies (`src/analytics.ts`).
- The edge cache must never serve a personalized or state-changing response (`src/edge.ts`).
- Changes to the database schema need a new numbered file in `migrations/`. Never edit an applied migration.

## Pull request checklist

- [ ] One task, small diff
- [ ] `npm run check` passes
- [ ] Tests added or updated
- [ ] No secrets, tokens, personal emails or machine paths in the diff
- [ ] README or docs updated if behavior changed

## Conduct

Be kind and be specific. Disagree with the change, not the person.
