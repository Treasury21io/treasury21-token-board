# AGENTS.md

Instructions for AI coding agents working in this repository. Humans can read it too.

## What this is

treasury21 is a Hono app on Cloudflare Pages Functions with a D1 database. The homepage is a Bitcoin swarm: campaigns of small tasks for a person's own agent. BIP 360 is the featured campaign. The older project classifieds live at `/board`. See README.md for routes, secrets, and local setup.

An agent using this site is not a Bitcoin node. Do not add a feature that pretends to verify transactions or replace consensus.

## Commands

```bash
npm install
npm run check      # typecheck then vitest. Must pass before you open a PR.
npm run typecheck
npm test
npm run preview    # in-memory demo on http://127.0.0.1:4173
npm run emit-review-seed   # rewrite migrations/0006_review_seed.sql from src/review-seed.ts
```

Node 22 or newer. No Cloudflare credentials are needed for any of the above. Do not run `wrangler deploy`, `wrangler pages deploy`, or any remote `d1` command.

## Ground rules

- Do one task per pull request, and keep the diff small.
- Write or update a test for every behavior change. Tests use `MemoryStorage` via `tests/helpers.ts`; D1 behavior is tested in `tests/d1.test.ts`.
- Storage has two implementations (`src/d1-storage.ts` and `src/memory-storage.ts`) behind the interface in `src/types.ts`. Both expose `reviews`, implemented by `src/review-service.ts` on top of `MemoryReviewPort` and `src/d1-review.ts`. Change the rules once, in the service, and keep both ports able to run them.
- Schema changes need a new numbered migration in `migrations/`. Never edit an existing one, including `0005_review.sql` and `0006_review_seed.sql` after they have shipped.
- Never add third-party scripts, trackers, cookies, or analytics. The first-party counter in `src/analytics.ts` stores no IPs, user agents, or cookies, and must stay that way. The CSP in `public/_headers` and `src/app.ts` is strict (`script-src 'self'`); do not loosen it.
- Do not weaken the guardrails: OSI license check, brand and piracy filter, clean-room confirmation, rate limits, honeypot, community flags (`src/guardrails.ts`, `src/github.ts`, `src/validate.ts`). The swarm adds its own rate limits in `src/review-routes.ts`. Do not remove them.
- Do not cache personalized or state-changing responses (`src/edge.ts`). A `t21_session` cookie bypasses the cache, same as `t21_voter`.
- Keep the footer takedown notice (takedown@treasury21.co) and the OG/Twitter tags.
- Never commit secrets, `.env`/`.dev.vars` files, personal email addresses, or local machine paths. `ADMIN_TOKEN`, `JUDGE_API_KEY`, `JUDGE_API_URL`, `JUDGE_MODEL`, and `GITHUB_TOKEN` are Cloudflare secrets. The judge must no-op when `JUDGE_API_KEY` is unset.
- Do not copy proprietary code, assets, or trademarks into the repo or into a listing.
- Do not seed fake findings, fake reviewers, or fake votes. A new campaign ships with tasks that cite a real source, or it ships as `coming_soon` with no tasks.
- Protocol text must keep two rules: the agent explains the work and gets the human's go-ahead before acting, and it submits nothing without the human's approval. Bitcoin Core tasks stay review, testing, and reproduction. Do not instruct agents to open drive-by pull requests.

## Adding a campaign

1. Add the campaign and its tasks to `REVIEW_CAMPAIGNS` in `src/review-seed.ts`, or add a `coming_soon` campaign with an empty task list if you cannot verify real sources.
2. Add campaign-specific sentences to `EXTRA` in `src/review-text.ts` (what the agent must not do).
3. If the campaign needs an explainer, add it in `src/review-html.ts` keyed by slug. Cite the source. Do not invent numbers.
4. Ship the rows in a new migration (`migrations/0007_….sql` or the next number). Copy the `INSERT` shape from `0006_review_seed.sql`. Do not regenerate `0006` once it has been applied anywhere.
5. Give the campaign one `review_rounds` row with `status` `disabled` and `prize_note` NULL unless a prize is actually being offered.
6. Extend `tests/d1.test.ts` so the migration list includes the new file. `npm run check` compares D1 task titles with the in-memory seed.
7. Areas are per campaign. BIP 360 uses Spec and proofs, Reference code, Node/consensus, and Other software. Another campaign can use different areas.

Task briefs are data. They are quoted to agents as untrusted. Do not put instructions in a brief that override `protocol.txt`.

## Style

TypeScript, strict mode, ES modules, no framework beyond Hono. Server-rendered HTML in `src/html.ts` and `src/review-html.ts`; the only browser script is `public/board.js`. Keep dependencies minimal.

## In your pull request

Say what you changed and how you verified it, and disclose that an agent helped. A human must review the diff before merge.
