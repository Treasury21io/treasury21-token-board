import type { TrafficSummary } from "./analytics";
import type { FlagReason } from "./guardrails";
import { contributorPoints } from "./score";
import { D1ReviewPort } from "./d1-review";
import { ReviewService } from "./review-service";
import type { SqlDatabase, SqlValue } from "./sql";
import type {
  Contributor,
  FlagResult,
  ListQuery,
  NewProject,
  NewTask,
  ProjectSummary,
  Sort,
  Stats,
  Storage,
  Task,
  TaskResult,
  TaskStatus,
  Voter,
  VoteResult,
} from "./types";

const PROJECT_SELECT = `
SELECT
  p.id,
  p.slug,
  p.title,
  p.category,
  p.pitch,
  p.replaces,
  p.repo_url,
  p.test_command,
  p.spec,
  p.is_starter,
  p.seed_votes,
  p.license_spdx,
  p.hidden,
  p.flag_count,
  p.created_at,
  p.updated_at,
  p.seed_votes + COALESCE(vc.live_votes, 0) AS votes,
  COALESCE(tc.open_tasks, 0) AS open_tasks,
  COALESCE(tc.claimed_tasks, 0) AS claimed_tasks,
  COALESCE(tc.prs_submitted, 0) AS prs_submitted,
  COALESCE(tc.prs_merged, 0) AS prs_merged,
  COALESCE(tc.task_count, 0) AS task_count,
  COALESCE(tc.activity, 0) AS activity,
  CASE WHEN mv.project_id IS NULL THEN 0 ELSE 1 END AS voted
FROM projects p
LEFT JOIN (
  SELECT project_id, COUNT(*) AS live_votes
  FROM project_votes
  GROUP BY project_id
) vc ON vc.project_id = p.id
LEFT JOIN (
  SELECT
    project_id,
    SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) AS open_tasks,
    SUM(CASE WHEN status = 'claimed' THEN 1 ELSE 0 END) AS claimed_tasks,
    SUM(CASE WHEN status = 'pr_submitted' THEN 1 ELSE 0 END) AS prs_submitted,
    SUM(CASE WHEN status = 'merged' THEN 1 ELSE 0 END) AS prs_merged,
    COUNT(*) AS task_count,
    SUM(CASE status WHEN 'merged' THEN 3 WHEN 'pr_submitted' THEN 2 WHEN 'claimed' THEN 1 ELSE 0 END) AS activity
  FROM tasks
  GROUP BY project_id
) tc ON tc.project_id = p.id
LEFT JOIN project_votes mv ON mv.project_id = p.id AND mv.voter_token = ?
`;

const ORDER_BY: Record<Sort, string> = {
  top: "votes DESC, p.created_at DESC, p.slug ASC",
  new: "p.created_at DESC, p.slug ASC",
  active: "activity DESC, p.updated_at DESC, votes DESC, p.slug ASC",
  open: "open_tasks DESC, votes DESC, p.created_at DESC, p.slug ASC",
};

function text(value: SqlValue | undefined): string {
  return value === null || value === undefined ? "" : String(value);
}

function nullable(value: SqlValue | undefined): string | null {
  if (value === null || value === undefined || value === "") return null;
  return String(value);
}

function mapProject(row: Record<string, SqlValue>): ProjectSummary {
  return {
    id: Number(row.id),
    slug: text(row.slug),
    title: text(row.title),
    category: text(row.category),
    pitch: text(row.pitch),
    replaces: nullable(row.replaces),
    repoUrl: text(row.repo_url),
    testCommand: text(row.test_command),
    spec: text(row.spec),
    isStarter: Number(row.is_starter) === 1,
    seedVotes: Number(row.seed_votes ?? 0),
    licenseSpdx: nullable(row.license_spdx),
    hidden: Number(row.hidden ?? 0) === 1,
    flagCount: Number(row.flag_count ?? 0),
    votes: Number(row.votes ?? 0),
    openTasks: Number(row.open_tasks ?? 0),
    claimedTasks: Number(row.claimed_tasks ?? 0),
    prsSubmitted: Number(row.prs_submitted ?? 0),
    prsMerged: Number(row.prs_merged ?? 0),
    taskCount: Number(row.task_count ?? 0),
    activity: Number(row.activity ?? 0),
    voted: Number(row.voted ?? 0) === 1,
    createdAt: text(row.created_at),
    updatedAt: text(row.updated_at),
  };
}

function mapTask(row: Record<string, SqlValue>): Task {
  return {
    id: Number(row.id),
    projectId: Number(row.project_id),
    title: text(row.title),
    acceptance: text(row.acceptance),
    status: text(row.status) as TaskStatus,
    claimedBy: nullable(row.claimed_by),
    claimedAt: nullable(row.claimed_at),
    prUrl: nullable(row.pr_url),
    prAuthor: nullable(row.pr_author),
    createdAt: text(row.created_at),
    updatedAt: text(row.updated_at),
  };
}

export class D1Storage implements Storage {
  readonly reviews: ReviewService;

  constructor(private readonly db: SqlDatabase) {
    this.reviews = new ReviewService(new D1ReviewPort(db));
  }

  async ping(): Promise<void> {
    await this.db.prepare("SELECT 1 AS ok").first();
  }

  async slugTaken(slug: string): Promise<boolean> {
    const row = await this.db.prepare("SELECT 1 AS ok FROM projects WHERE slug = ?").bind(slug).first();
    return row !== null && row !== undefined;
  }

  async listProjects(query: ListQuery, voter: Voter): Promise<ProjectSummary[]> {
    const sort: Sort = query.sort ?? "top";
    const category = query.category ?? "";
    const q = (query.q ?? "").trim().toLowerCase();
    const pattern = `%${q.replace(/[\\%_]/g, (character) => `\\${character}`)}%`;
    const rows = await this.db
      .prepare(
        `${PROJECT_SELECT}
         WHERE p.hidden = 0
           AND (? = '' OR p.category = ?)
           AND (
             ? = ''
             OR lower(p.title) LIKE ? ESCAPE '\\'
             OR lower(p.pitch) LIKE ? ESCAPE '\\'
             OR lower(COALESCE(p.replaces, '')) LIKE ? ESCAPE '\\'
             OR lower(p.slug) LIKE ? ESCAPE '\\'
             OR lower(p.spec) LIKE ? ESCAPE '\\'
           )
         ORDER BY ${ORDER_BY[sort]}
         LIMIT 200`,
      )
      .bind(voter.token ?? "", category, category, q, pattern, pattern, pattern, pattern, pattern)
      .all<Record<string, SqlValue>>();
    return (rows.results ?? []).map((row) => mapProject(row));
  }

  async getProject(slug: string, voter: Voter): Promise<{ project: ProjectSummary; tasks: Task[] } | null> {
    const row = await this.db
      .prepare(`${PROJECT_SELECT} WHERE p.slug = ? AND p.hidden = 0`)
      .bind(voter.token ?? "", slug)
      .first<Record<string, SqlValue>>();
    if (!row) return null;
    const project = mapProject(row);
    const tasks = await this.db
      .prepare(
        `SELECT id, project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at
         FROM tasks
         WHERE project_id = ?
         ORDER BY CASE status WHEN 'open' THEN 0 WHEN 'claimed' THEN 1 WHEN 'pr_submitted' THEN 2 ELSE 3 END, id ASC`,
      )
      .bind(project.id)
      .all<Record<string, SqlValue>>();
    return { project, tasks: (tasks.results ?? []).map((item) => mapTask(item)) };
  }

  async createProject(input: NewProject, now: string): Promise<ProjectSummary> {
    const inserted = await this.db
      .prepare(
        `INSERT INTO projects (
           slug, title, category, pitch, replaces, repo_url, test_command, spec,
           is_starter, seed_votes, license_spdx, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?)
         RETURNING id`,
      )
      .bind(
        input.slug,
        input.title,
        input.category,
        input.pitch,
        input.replaces,
        input.repoUrl,
        input.testCommand,
        input.spec,
        input.licenseSpdx,
        now,
        now,
      )
      .first<{ id: number }>();
    const projectId = Number(inserted?.id);
    for (const task of input.tasks) {
      await this.db
        .prepare(
          `INSERT INTO tasks (project_id, title, acceptance, status, created_at, updated_at)
           VALUES (?, ?, ?, 'open', ?, ?)`,
        )
        .bind(projectId, task.title, task.acceptance, now, now)
        .run();
    }
    const loaded = await this.getProject(input.slug, { token: null, ipHash: "" });
    if (!loaded) throw new Error("create-failed");
    return loaded.project;
  }

  async addTask(slug: string, task: NewTask, now: string): Promise<Task | "missing" | "full"> {
    const project = await this.db
      .prepare(
        `SELECT id, (SELECT COUNT(*) FROM tasks WHERE project_id = projects.id) AS task_count
         FROM projects WHERE slug = ? AND hidden = 0`,
      )
      .bind(slug)
      .first<{ id: number; task_count: number }>();
    if (!project) return "missing";
    if (Number(project.task_count) >= 40) return "full";
    const inserted = await this.db
      .prepare(
        `INSERT INTO tasks (project_id, title, acceptance, status, created_at, updated_at)
         VALUES (?, ?, ?, 'open', ?, ?)
         RETURNING id, project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at`,
      )
      .bind(Number(project.id), task.title, task.acceptance, now, now)
      .first<Record<string, SqlValue>>();
    await this.db.prepare("UPDATE projects SET updated_at = ? WHERE id = ?").bind(now, Number(project.id)).run();
    if (!inserted) throw new Error("task-insert-failed");
    return mapTask(inserted);
  }

  async getTask(id: number): Promise<{ task: Task; project: ProjectSummary } | null> {
    const row = await this.db
      .prepare(
        `SELECT id, project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at
         FROM tasks WHERE id = ?`,
      )
      .bind(id)
      .first<Record<string, SqlValue>>();
    if (!row) return null;
    const task = mapTask(row);
    const project = await this.db.prepare("SELECT slug FROM projects WHERE id = ?").bind(task.projectId).first<{ slug: string }>();
    if (!project?.slug) return null;
    const loaded = await this.getProject(String(project.slug), { token: null, ipHash: "" });
    if (!loaded) return null;
    return { task, project: loaded.project };
  }

  async claimTask(id: number, handle: string, now: string): Promise<Exclude<TaskResult, "forbidden" | "full">> {
    const existing = await this.taskStatus(id);
    if (!existing) return "missing";
    if (existing.status !== "open") return "conflict";
    const result = await this.db
      .prepare(
        `UPDATE tasks
         SET status = 'claimed', claimed_by = ?, claimed_at = ?, updated_at = ?
         WHERE id = ? AND status = 'open'`,
      )
      .bind(handle, now, now, id)
      .run();
    if ((result.meta?.changes ?? 0) === 0) return "conflict";
    await this.touch(existing.project_id, now);
    return "ok";
  }

  async submitPr(
    id: number,
    handle: string,
    prUrl: string,
    now: string,
  ): Promise<Exclude<TaskResult, "forbidden" | "full">> {
    const existing = await this.taskStatus(id);
    if (!existing) return "missing";
    if (existing.status !== "open" && existing.status !== "claimed") return "conflict";
    const result = await this.db
      .prepare(
        `UPDATE tasks
         SET status = 'pr_submitted',
             pr_url = ?,
             pr_author = ?,
             claimed_by = COALESCE(claimed_by, ?),
             claimed_at = COALESCE(claimed_at, ?),
             updated_at = ?
         WHERE id = ? AND status IN ('open', 'claimed')`,
      )
      .bind(prUrl, handle, handle, now, now, id)
      .run();
    if ((result.meta?.changes ?? 0) === 0) return "conflict";
    await this.touch(existing.project_id, now);
    return "ok";
  }

  async markMerged(id: number, handle: string, now: string): Promise<Exclude<TaskResult, "full">> {
    const existing = await this.taskStatus(id);
    if (!existing) return "missing";
    if (existing.status !== "pr_submitted") return "conflict";
    if (text(existing.pr_author) !== handle) return "forbidden";
    const result = await this.db
      .prepare("UPDATE tasks SET status = 'merged', updated_at = ? WHERE id = ? AND status = 'pr_submitted' AND pr_author = ?")
      .bind(now, id, handle)
      .run();
    if ((result.meta?.changes ?? 0) === 0) return "conflict";
    await this.touch(existing.project_id, now);
    return "ok";
  }

  async vote(slug: string, voterToken: string, ipHash: string, now: string): Promise<VoteResult> {
    const project = await this.db
      .prepare("SELECT id, seed_votes, hidden FROM projects WHERE slug = ?")
      .bind(slug)
      .first<{ id: number; seed_votes: number; hidden: number }>();
    if (!project || Number(project.hidden) === 1) return { ok: false, reason: "missing" };
    const projectId = Number(project.id);
    const existing = await this.db
      .prepare("SELECT id FROM project_votes WHERE project_id = ? AND voter_token = ?")
      .bind(projectId, voterToken)
      .first<{ id: number }>();
    if (existing) {
      await this.db.prepare("DELETE FROM project_votes WHERE id = ?").bind(Number(existing.id)).run();
      return { ok: true, votes: await this.voteCount(projectId), voted: false };
    }
    const sameNetwork = await this.db
      .prepare("SELECT id FROM project_votes WHERE project_id = ? AND ip_hash = ?")
      .bind(projectId, ipHash)
      .first();
    if (sameNetwork) return { ok: false, reason: "ip_taken", votes: await this.voteCount(projectId) };
    try {
      await this.db
        .prepare("INSERT INTO project_votes (project_id, voter_token, ip_hash, created_at) VALUES (?, ?, ?, ?)")
        .bind(projectId, voterToken, ipHash, now)
        .run();
    } catch {
      const mine = await this.db
        .prepare("SELECT id FROM project_votes WHERE project_id = ? AND voter_token = ?")
        .bind(projectId, voterToken)
        .first();
      const votes = await this.voteCount(projectId);
      if (mine) return { ok: true, votes, voted: true };
      return { ok: false, reason: "ip_taken", votes };
    }
    return { ok: true, votes: await this.voteCount(projectId), voted: true };
  }

  async flag(slug: string, voterToken: string, ipHash: string, reason: FlagReason, now: string): Promise<FlagResult> {
    const project = await this.db
      .prepare("SELECT id, hidden, flag_count FROM projects WHERE slug = ?")
      .bind(slug)
      .first<{ id: number; hidden: number; flag_count: number }>();
    if (!project || Number(project.hidden) === 1) return { ok: false, reason: "missing" };
    const projectId = Number(project.id);
    const existing = await this.db
      .prepare("SELECT id FROM project_flags WHERE project_id = ? AND (voter_token = ? OR ip_hash = ?)")
      .bind(projectId, voterToken, ipHash)
      .first();
    if (existing) return { ok: true, flags: Number(project.flag_count), hidden: false, duplicate: true };
    try {
      await this.db
        .prepare(
          "INSERT INTO project_flags (project_id, voter_token, ip_hash, reason, created_at) VALUES (?, ?, ?, ?, ?)",
        )
        .bind(projectId, voterToken, ipHash, reason, now)
        .run();
    } catch {
      return { ok: true, flags: Number(project.flag_count), hidden: false, duplicate: true };
    }
    const counted = await this.db
      .prepare("SELECT COUNT(*) AS flags FROM project_flags WHERE project_id = ?")
      .bind(projectId)
      .first<{ flags: number }>();
    const flags = Number(counted?.flags ?? 0);
    const hidden = flags >= 3 ? 1 : 0;
    await this.db
      .prepare("UPDATE projects SET flag_count = ?, hidden = ?, updated_at = ? WHERE id = ?")
      .bind(flags, hidden, now, projectId)
      .run();
    return { ok: true, flags, hidden: hidden === 1, duplicate: false };
  }

  async stats(): Promise<Stats> {
    const row = await this.db
      .prepare(
        `SELECT
           (SELECT COUNT(*) FROM projects WHERE hidden = 0) AS projects,
           (SELECT COUNT(*) FROM tasks t JOIN projects p ON p.id = t.project_id WHERE t.status = 'open' AND p.hidden = 0) AS open_tasks,
           (SELECT COUNT(*) FROM tasks t JOIN projects p ON p.id = t.project_id WHERE t.status = 'pr_submitted' AND p.hidden = 0) AS prs_submitted,
           (SELECT COUNT(*) FROM tasks t JOIN projects p ON p.id = t.project_id WHERE t.status = 'merged' AND p.hidden = 0) AS prs_merged,
           (SELECT COALESCE(SUM(seed_votes), 0) FROM projects WHERE hidden = 0)
             + (SELECT COUNT(*) FROM project_votes v JOIN projects p ON p.id = v.project_id WHERE p.hidden = 0) AS votes`,
      )
      .first<Record<string, SqlValue>>();
    return {
      projects: Number(row?.projects ?? 0),
      openTasks: Number(row?.open_tasks ?? 0),
      prsSubmitted: Number(row?.prs_submitted ?? 0),
      prsMerged: Number(row?.prs_merged ?? 0),
      votes: Number(row?.votes ?? 0),
    };
  }

  async leaderboard(): Promise<Contributor[]> {
    const rows = await this.db
      .prepare(
        `SELECT handle, SUM(merged) AS merged, SUM(prs) AS prs, SUM(claims) AS claims
         FROM (
           SELECT pr_author AS handle, 1 AS merged, 0 AS prs, 0 AS claims
           FROM tasks WHERE status = 'merged' AND pr_author IS NOT NULL
             AND project_id IN (SELECT id FROM projects WHERE hidden = 0)
           UNION ALL
           SELECT pr_author, 0, 1, 0
           FROM tasks WHERE status = 'pr_submitted' AND pr_author IS NOT NULL
             AND project_id IN (SELECT id FROM projects WHERE hidden = 0)
           UNION ALL
           SELECT claimed_by, 0, 0, 1
           FROM tasks WHERE status = 'claimed' AND claimed_by IS NOT NULL
             AND project_id IN (SELECT id FROM projects WHERE hidden = 0)
         ) credits
         GROUP BY handle`,
      )
      .all<Record<string, SqlValue>>();
    return (rows.results ?? [])
      .map((row) => {
        const credit = {
          handle: text(row.handle),
          merged: Number(row.merged ?? 0),
          prs: Number(row.prs ?? 0),
          claims: Number(row.claims ?? 0),
        };
        return { ...credit, points: contributorPoints(credit) };
      })
      .filter((row) => row.handle)
      .sort(
        (left, right) =>
          right.points - left.points ||
          right.merged - left.merged ||
          right.prs - left.prs ||
          (left.handle < right.handle ? -1 : left.handle > right.handle ? 1 : 0),
      );
  }

  async rateLimit(ipHash: string, action: string, windowStart: string, limit: number): Promise<boolean> {
    const row = await this.db
      .prepare(
        `INSERT INTO rate_limits (ip_hash, action, window_start, count)
         VALUES (?, ?, ?, 1)
         ON CONFLICT (ip_hash, action, window_start)
         DO UPDATE SET count = count + 1
         RETURNING count`,
      )
      .bind(ipHash, action, windowStart)
      .first<{ count: number }>();
    const count = Number(row?.count ?? 0);
    return count > 0 && count <= limit;
  }

  async recordView(day: string, path: string, kind: "human" | "bot", referrer: string): Promise<void> {
    await this.db
      .prepare(
        "INSERT INTO page_views (day, path, kind, referrer, views) VALUES (?, ?, ?, ?, 1) " +
          "ON CONFLICT (day, path, kind, referrer) DO UPDATE SET views = views + 1",
      )
      .bind(day, path, kind, referrer)
      .run();
  }

  async trafficSummary(sinceDay: string): Promise<TrafficSummary> {
    const sums =
      "COALESCE(SUM(CASE WHEN kind = 'human' THEN views END), 0) AS human, " +
      "COALESCE(SUM(CASE WHEN kind = 'bot' THEN views END), 0) AS bot";
    const days = await this.db
      .prepare("SELECT day, " + sums + " FROM page_views WHERE day >= ? GROUP BY day ORDER BY day")
      .bind(sinceDay)
      .all<{ day: string; human: number; bot: number }>();
    const pages = await this.db
      .prepare(
        "SELECT path, " + sums + " FROM page_views WHERE day >= ? GROUP BY path ORDER BY human DESC, bot DESC, path LIMIT 40",
      )
      .bind(sinceDay)
      .all<{ path: string; human: number; bot: number }>();
    const referrers = await this.db
      .prepare(
        "SELECT referrer, SUM(views) AS views FROM page_views WHERE day >= ? AND kind = 'human' AND referrer != '' " +
          "GROUP BY referrer ORDER BY views DESC, referrer LIMIT 20",
      )
      .bind(sinceDay)
      .all<{ referrer: string; views: number }>();
    return {
      since: sinceDay,
      days: (days.results ?? []).map((row) => ({ day: String(row.day), human: Number(row.human), bot: Number(row.bot) })),
      pages: (pages.results ?? []).map((row) => ({ path: String(row.path), human: Number(row.human), bot: Number(row.bot) })),
      referrers: (referrers.results ?? []).map((row) => ({ referrer: String(row.referrer), views: Number(row.views) })),
    };
  }

  private async taskStatus(id: number): Promise<{ status: string; pr_author: SqlValue; project_id: number } | null> {
    const row = await this.db
      .prepare("SELECT status, pr_author, project_id FROM tasks WHERE id = ?")
      .bind(id)
      .first<{ status: string; pr_author: SqlValue; project_id: number }>();
    return row ?? null;
  }

  private async touch(projectId: number, now: string): Promise<void> {
    await this.db.prepare("UPDATE projects SET updated_at = ? WHERE id = ?").bind(now, projectId).run();
  }

  private async voteCount(projectId: number): Promise<number> {
    const row = await this.db
      .prepare(
        `SELECT seed_votes + (SELECT COUNT(*) FROM project_votes WHERE project_id = ?) AS votes
         FROM projects WHERE id = ?`,
      )
      .bind(projectId, projectId)
      .first<{ votes: number }>();
    return Number(row?.votes ?? 0);
  }
}
