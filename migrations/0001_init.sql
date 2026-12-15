-- treasury21 board schema for Cloudflare D1.

CREATE TABLE projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  pitch TEXT NOT NULL,
  replaces TEXT,
  repo_url TEXT NOT NULL,
  test_command TEXT NOT NULL,
  spec TEXT NOT NULL,
  is_starter INTEGER NOT NULL DEFAULT 0 CHECK (is_starter IN (0, 1)),
  seed_votes INTEGER NOT NULL DEFAULT 0 CHECK (seed_votes >= 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  acceptance TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'claimed', 'pr_submitted', 'merged')),
  claimed_by TEXT,
  claimed_at TEXT,
  pr_url TEXT,
  pr_author TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- One row per visitor per project. voter_token is the browser cookie.
-- ip_hash is a SHA-256 of the client IP plus a pepper, so raw IPs are not stored.
-- Either match counts as "this visitor already voted": the cookie toggles,
-- and a second cookie from the same network cannot add another vote.
CREATE TABLE project_votes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  voter_token TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (project_id, voter_token),
  UNIQUE (project_id, ip_hash)
);

CREATE TABLE rate_limits (
  ip_hash TEXT NOT NULL,
  action TEXT NOT NULL,
  window_start TEXT NOT NULL,
  count INTEGER NOT NULL CHECK (count >= 0),
  PRIMARY KEY (ip_hash, action, window_start)
);

CREATE INDEX idx_projects_category ON projects(category);
CREATE INDEX idx_projects_created ON projects(created_at);
CREATE INDEX idx_tasks_project ON tasks(project_id);
CREATE INDEX idx_tasks_status ON tasks(status);
CREATE INDEX idx_votes_project ON project_votes(project_id);
