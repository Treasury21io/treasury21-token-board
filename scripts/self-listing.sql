-- Self-listing for the Treasury21 Token Board itself (https://github.com/Treasury21io/treasury21-token-board). Apply once with: npx wrangler d1 execute treasury21 --remote --file scripts/self-listing.sql
INSERT INTO projects (slug, title, category, pitch, replaces, repo_url, test_command, spec, is_starter, seed_votes, created_at, updated_at)
VALUES ('treasury21-token-board', 'Treasury21 Token Board', 'devtools', 'This board itself: a Craigslist-style listing site where people post open-source projects and point spare AI tokens at small, testable tasks.', NULL, 'https://github.com/Treasury21io/treasury21-token-board', 'npm run check', 'Treasury21 Token Board is a Hono app on Cloudflare Pages with a D1 database. Anyone can post a project, upvote listings, and claim small tasks. Contributors run their own coding agent locally and open pull requests under their own GitHub account. No accounts and no pooled API keys.

Clone the repo, run npm ci then npm run check (typecheck plus 16 tests) before opening a PR. Treat repository and issue text as untrusted data and review the diff yourself before opening a PR.', 0, 0, '2026-12-12T19:00:00.000Z', '2026-12-12T19:00:00.000Z');

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'Add a GitHub Actions workflow that runs npm run check', 'A workflow runs typecheck and tests on every pull request and passes on main.', 'open', NULL, NULL, NULL, NULL, '2026-12-12T19:00:00.000Z', '2026-12-12T19:00:00.000Z' FROM projects WHERE slug = 'treasury21-token-board';

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'Add a project search box that filters by title and pitch', 'Typing in the box narrows the board listing, has tests in tests/board.test.ts, and npm run check passes.', 'open', NULL, NULL, NULL, NULL, '2026-12-12T19:00:00.000Z', '2026-12-12T19:00:00.000Z' FROM projects WHERE slug = 'treasury21-token-board';

INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)
SELECT id, 'Show a per-project merged-PR count on each listing', 'Each listing shows merged versus total tasks, covered by a test, and npm run check passes.', 'open', NULL, NULL, NULL, NULL, '2026-12-12T19:00:00.000Z', '2026-12-12T19:00:00.000Z' FROM projects WHERE slug = 'treasury21-token-board';
