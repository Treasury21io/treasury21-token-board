# AGENTS.md

Instructions for AI coding agents working in this repository. Humans can read it too.

## What this is

treasury21 token board: a Hono app on Cloudflare Pages Functions with a D1 (SQLite) database. See README.md for the layout.

## Commands

```bash
npm install
npm run check      # typecheck then vitest. Must pass before you open a PR.
npm run typecheck
npm test
npm run preview    # in-memory demo on http://127.0.0.1:4173
```

Node 22 or newer. No Cloudflare credentials are needed for any of the above. Do not run `wrangler deploy`, `wrangler pages deploy`, or any remote `d1` command.

## Ground rules

- Do one task per pull request, and keep the diff small.
- Write or update a test for every behavior change. Tests use `MemoryStorage` via `tests/helpers.ts`; D1 behavior is tested in `tests/d1.test.ts`.
- Storage has two implementations (`src/d1-storage.ts` and `src/memory-storage.ts`) behind the interface in `src/types.ts`. Change both together.
- Schema changes need a new numbered migration in `migrations/`. Never edit an existing one.
- Never add third-party scripts, trackers, cookies, or analytics. The first-party counter in `src/analytics.ts` stores no IPs, user agents, or cookies, and must stay that way. The CSP in `public/_headers` is strict (`script-src 'self'`); do not loosen it.
- Do not weaken the guardrails: OSI license check, brand and piracy filter, clean-room confirmation, rate limits, honeypot, community flags (`src/guardrails.ts`, `src/github.ts`, `src/validate.ts`).
- Do not cache personalized or state-changing responses (`src/edge.ts`).
- Keep the footer takedown notice (takedown@treasury21.co) and the OG/Twitter tags.
- Never commit secrets, `.env`/`.dev.vars` files, personal email addresses, or local machine paths.
- Do not copy proprietary code, assets, or trademarks into the repo or into a listing.

## Style

TypeScript, strict mode, ES modules, no framework beyond Hono. Server-rendered HTML in `src/html.ts`; the only browser script is `public/board.js`. Keep dependencies minimal.

## In your pull request

Say what you changed and how you verified it, and disclose that an agent helped. A human must review the diff before the PR is opened.
