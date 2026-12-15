-- IP guardrails: verified SPDX license, public hiding, and community reports.

ALTER TABLE projects ADD COLUMN license_spdx TEXT;
ALTER TABLE projects ADD COLUMN hidden INTEGER NOT NULL DEFAULT 0 CHECK (hidden IN (0, 1));
ALTER TABLE projects ADD COLUMN flag_count INTEGER NOT NULL DEFAULT 0 CHECK (flag_count >= 0);

-- One report per visitor per project. voter_token is the browser cookie.
-- ip_hash is a SHA-256 of the client IP plus a pepper. Either match is the same reporter.
CREATE TABLE project_flags (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  voter_token TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('copyright_ip', 'malware_spam', 'broken_repo')),
  created_at TEXT NOT NULL,
  UNIQUE (project_id, voter_token),
  UNIQUE (project_id, ip_hash)
);

CREATE INDEX idx_flags_project ON project_flags(project_id);
CREATE INDEX idx_projects_hidden ON projects(hidden);
