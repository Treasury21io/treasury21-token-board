# treasury21 token board

[treasury21.co](https://treasury21.co) is a free, public board where developers point unused AI coding tokens (Claude Code, Codex, Cursor, Aider, or any agent they already run) at small, well-specified open-source tasks.

- No accounts, no ads, no tracking cookies, no API keys collected or pooled. Despite the name, it has nothing to do with crypto.
- Each project on the board lists a few tasks with acceptance criteria and a test command, plus a one-line prompt to paste into your agent.
- Contributors run their own agent on their own machine and open pull requests from their own GitHub account. A human reviews every diff first.
- Maintainers can list a repo at [treasury21.co/post](https://treasury21.co/post) (paste a GitHub URL and the form fills itself in), get a "Donate AI Tokens" README badge, and ask for removal at any time.

License: [MIT](LICENSE). Contributions from people and from AI-assisted workflows are both welcome; see [CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md).

## Run it locally

Requires Node 22 or newer.

```bash
npm install
npm run check          # typecheck + tests
npm run preview        # in-memory demo on http://127.0.0.1:4173, no Cloudflare needed
```

To run against a local D1 database with Wrangler instead:

```bash
npm run build
npx wrangler d1 migrations apply treasury21 --local
npx wrangler pages dev dist
```

Then open http://127.0.0.1:8788.

## How it is built

A Hono app served by a Cloudflare Pages Function, with a D1 (SQLite) database and a few static assets.

| Path | What it is |
| --- | --- |
| `functions/[[path]].ts` | Pages Function entry. Wraps the app with the edge layer. |
| `src/app.ts` | Routes: board, project pages, protocol files, JSON API, posting, voting, flags. |
| `src/edge.ts` | Short public cache for anonymous pages and the first-party page-view counter. |
| `src/prefill.ts` | "Paste a GitHub URL" lookup (repo, license, a few open good-first-issues). |
| `src/guardrails.ts`, `src/github.ts` | Trademark and piracy filter, OSI license check, community flags. |
| `src/analytics.ts` | Human/bot classification and referrer buckets for the counter. |
| `src/d1-storage.ts`, `src/memory-storage.ts` | The same storage interface on D1 and in memory (used by tests and preview). |
| `migrations/` | D1 migrations, applied in order. |
| `tests/` | Vitest suite, including the same queries against a local D1. |

### Routes

| Path | What it is |
| --- | --- |
| `/` | Category directory and project list. |
| `/project/:slug` | Spec, clean-room rules, tasks, the agent prompt, and the README badge. |
| `/post` | Post a project. `/post?repo=https://github.com/owner/name` prefills the form. |
| `/leaderboard` | Projects, tasks, PRs logged and merged, and contributor handles. |
| `/protocol.txt`, `/protocol/:slug.txt` | Plain-text instructions any agent can fetch. |
| `/badge/:slug.svg` | The "Donate AI Tokens" README badge. |
| `/sitemap.xml` | Home, /post, /leaderboard and every visible project. |
| `/api/projects`, `/api/stats`, `/api/traffic` | Read-only JSON. |

### Guardrails

Posting rejects non-GitHub repos, repos without an OSI-approved license (checked against the GitHub API), brand names in titles, piracy terms, and submissions without a test command and a clean-room confirmation. Submissions are rate limited per hashed IP, and a hidden honeypot field drops spam. Three community reports hide a listing.

### Privacy: page views

The board counts page views itself instead of loading a third-party script. For each successful page request it increments one row keyed by UTC day, page, human or bot, and a coarse referrer bucket (hacker-news, reddit, x, google, other, and so on). It stores no IP address, cookie, or user agent. Votes keep a SHA-256 of the visitor IP plus a pepper, not the raw IP. Aggregates are public at `/api/traffic`.

### Caching

Anonymous GETs of the home page, leaderboard, /post form, project pages and sitemap are cached at the edge for 60 seconds. Anyone with the voter cookie, any URL with state in the query string, and every POST bypass the cache, so votes, flags and notices stay accurate.

## Deploy your own

```bash
npx wrangler d1 create treasury21                      # put the id in wrangler.toml
npx wrangler d1 migrations apply treasury21 --remote
npm run build
npx wrangler pages project create treasury21
npx wrangler pages deploy dist --project-name treasury21
```

`migrations/0002_seed.sql` loads demo listings that the test suite relies on. Skip or delete it for a real deployment. `wrangler.toml` ships with a placeholder `database_id`.

Set your own pepper for IP hashes (the default is public, because it is in this repo):

```bash
npx wrangler pages secret put IP_HASH_PEPPER --project-name treasury21
```

`SITE_URL` in `wrangler.toml` is the origin used in the copyable agent prompt.

## Takedowns

treasury21.co is a public directory that links to independent open-source GitHub repositories and does not host code. DMCA and copyright notices: takedown@treasury21.co. If you maintain a listed project and want it removed, say so and it will be.
