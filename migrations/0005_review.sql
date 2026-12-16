-- Bitcoin review swarm: campaigns, tasks, leases, findings, questions, sessions.
-- The older project board tables stay. Review rows are separate.

CREATE TABLE review_campaigns (
  id INTEGER PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active', 'coming_soon')),
  featured INTEGER NOT NULL DEFAULT 0 CHECK (featured IN (0, 1)),
  sort_order INTEGER NOT NULL,
  areas_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE review_rounds (
  id INTEGER PRIMARY KEY,
  campaign_id INTEGER NOT NULL REFERENCES review_campaigns(id),
  name TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('disabled', 'scheduled', 'active', 'closed')),
  prize_note TEXT,
  starts_at TEXT,
  ends_at TEXT
);

CREATE TABLE review_tasks (
  id INTEGER PRIMARY KEY,
  public_code TEXT NOT NULL UNIQUE,
  campaign_id INTEGER NOT NULL REFERENCES review_campaigns(id),
  area TEXT NOT NULL,
  title TEXT NOT NULL,
  brief TEXT NOT NULL,
  sources TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE review_leases (
  id INTEGER PRIMARY KEY,
  public_code TEXT NOT NULL UNIQUE,
  task_id INTEGER NOT NULL REFERENCES review_tasks(id),
  github_login TEXT NOT NULL,
  github_user_id TEXT NOT NULL,
  claimed_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  released_at TEXT,
  status TEXT NOT NULL CHECK (status IN ('active', 'expired', 'released', 'completed'))
);

CREATE TABLE review_findings (
  id INTEGER PRIMARY KEY,
  public_code TEXT NOT NULL UNIQUE,
  campaign_id INTEGER NOT NULL REFERENCES review_campaigns(id),
  task_id INTEGER NOT NULL REFERENCES review_tasks(id),
  lease_id INTEGER NOT NULL UNIQUE REFERENCES review_leases(id),
  github_login TEXT NOT NULL,
  github_user_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('finding', 'held')),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  claimed_severity TEXT,
  review_status TEXT NOT NULL CHECK (review_status IN ('pending_review', 'accepted', 'rejected')),
  judged_severity TEXT,
  judge_note TEXT,
  judge_source TEXT NOT NULL CHECK (judge_source IN ('none', 'auto', 'admin')),
  created_at TEXT NOT NULL,
  reviewed_at TEXT
);

CREATE TABLE review_questions (
  id INTEGER PRIMARY KEY,
  public_code TEXT NOT NULL UNIQUE,
  campaign_id INTEGER NOT NULL REFERENCES review_campaigns(id),
  github_login TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  why TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE review_sessions (
  id INTEGER PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  github_login TEXT NOT NULL,
  github_user_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE review_challenges (
  id INTEGER PRIMARY KEY,
  poll_hash TEXT NOT NULL UNIQUE,
  nonce TEXT NOT NULL,
  login TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'done', 'expired')),
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE INDEX idx_review_tasks_campaign ON review_tasks(campaign_id);
CREATE INDEX idx_review_leases_task ON review_leases(task_id, status);
CREATE INDEX idx_review_findings_campaign ON review_findings(campaign_id, review_status);
CREATE INDEX idx_review_questions_campaign ON review_questions(campaign_id);
