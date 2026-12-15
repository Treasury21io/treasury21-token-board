-- First-party, privacy-friendly traffic counter.
-- One row per day, page, kind (human or bot) and coarse referrer bucket. No IPs, no cookies,
-- no user agents, no per-visitor rows. The path set is bounded: only pages that returned 200.

CREATE TABLE page_views (
  day TEXT NOT NULL,
  path TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('human', 'bot')),
  referrer TEXT NOT NULL DEFAULT '',
  views INTEGER NOT NULL DEFAULT 0 CHECK (views >= 0),
  PRIMARY KEY (day, path, kind, referrer)
);

CREATE INDEX idx_page_views_day ON page_views(day);
