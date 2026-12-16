import type { SqlDatabase, SqlValue } from "./sql";
import type { ReviewPort } from "./review-service";
import type {
  Area,
  CampaignRecord,
  ChallengeRecord,
  FindingKind,
  FindingRecord,
  JudgeSource,
  LeaseRecord,
  LeaseStatus,
  QuestionRecord,
  ReviewStatus,
  ReviewTaskRecord,
  RoundRecord,
  RoundStatus,
  SessionRecord,
  Severity,
} from "./review-types";

function text(value: SqlValue | undefined): string {
  return value === null || value === undefined ? "" : String(value);
}

function nullable(value: SqlValue | undefined): string | null {
  if (value === null || value === undefined || value === "") return null;
  return String(value);
}

function areas(value: SqlValue | undefined): Area[] {
  try {
    const parsed: unknown = JSON.parse(text(value));
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const record = item as { slug?: unknown; name?: unknown };
      if (typeof record.slug !== "string" || typeof record.name !== "string") return [];
      return [{ slug: record.slug, name: record.name }];
    });
  } catch {
    return [];
  }
}

export class D1ReviewPort implements ReviewPort {
  constructor(private readonly db: SqlDatabase) {}

  async expireLeases(now: string): Promise<void> {
    await this.db
      .prepare("UPDATE review_leases SET status = 'expired', released_at = ? WHERE status = 'active' AND expires_at <= ?")
      .bind(now, now)
      .run();
  }

  async campaigns(): Promise<CampaignRecord[]> {
    const rows = await this.db
      .prepare(
        "SELECT id, slug, title, summary, status, featured, sort_order, areas_json, created_at FROM review_campaigns ORDER BY sort_order",
      )
      .all<Record<string, SqlValue>>();
    return (rows.results ?? []).map((row) => ({
      id: Number(row.id),
      slug: text(row.slug),
      title: text(row.title),
      summary: text(row.summary),
      status: text(row.status) === "coming_soon" ? "coming_soon" : "active",
      featured: Number(row.featured) === 1,
      sortOrder: Number(row.sort_order),
      areas: areas(row.areas_json),
      createdAt: text(row.created_at),
    }));
  }

  async rounds(): Promise<RoundRecord[]> {
    const rows = await this.db
      .prepare("SELECT id, campaign_id, name, status, prize_note, starts_at, ends_at FROM review_rounds")
      .all<Record<string, SqlValue>>();
    return (rows.results ?? []).map((row) => ({
      id: Number(row.id),
      campaignId: Number(row.campaign_id),
      name: text(row.name),
      status: text(row.status) as RoundStatus,
      prizeNote: nullable(row.prize_note),
      startsAt: nullable(row.starts_at),
      endsAt: nullable(row.ends_at),
    }));
  }

  async tasks(): Promise<ReviewTaskRecord[]> {
    const rows = await this.db
      .prepare("SELECT id, public_code, campaign_id, area, title, brief, sources, created_at FROM review_tasks ORDER BY id")
      .all<Record<string, SqlValue>>();
    return (rows.results ?? []).map((row) => ({
      id: Number(row.id),
      publicCode: text(row.public_code),
      campaignId: Number(row.campaign_id),
      area: text(row.area),
      title: text(row.title),
      brief: text(row.brief),
      sources: text(row.sources),
      createdAt: text(row.created_at),
    }));
  }

  async leases(): Promise<LeaseRecord[]> {
    const rows = await this.db
      .prepare(
        "SELECT id, public_code, task_id, github_login, github_user_id, claimed_at, expires_at, released_at, status FROM review_leases",
      )
      .all<Record<string, SqlValue>>();
    return (rows.results ?? []).map((row) => ({
      id: Number(row.id),
      publicCode: text(row.public_code),
      taskId: Number(row.task_id),
      githubLogin: text(row.github_login),
      githubUserId: text(row.github_user_id),
      claimedAt: text(row.claimed_at),
      expiresAt: text(row.expires_at),
      releasedAt: nullable(row.released_at),
      status: text(row.status) as LeaseStatus,
    }));
  }

  async findings(): Promise<FindingRecord[]> {
    const rows = await this.db
      .prepare(
        `SELECT id, public_code, campaign_id, task_id, lease_id, github_login, github_user_id, kind, title, body,
                claimed_severity, review_status, judged_severity, judge_note, judge_source, created_at, reviewed_at
         FROM review_findings`,
      )
      .all<Record<string, SqlValue>>();
    return (rows.results ?? []).map((row) => ({
      id: Number(row.id),
      publicCode: text(row.public_code),
      campaignId: Number(row.campaign_id),
      taskId: Number(row.task_id),
      leaseId: Number(row.lease_id),
      githubLogin: text(row.github_login),
      githubUserId: text(row.github_user_id),
      kind: text(row.kind) as FindingKind,
      title: text(row.title),
      body: text(row.body),
      claimedSeverity: nullable(row.claimed_severity) as Severity | null,
      reviewStatus: text(row.review_status) as ReviewStatus,
      judgedSeverity: nullable(row.judged_severity) as Severity | null,
      judgeNote: nullable(row.judge_note),
      judgeSource: text(row.judge_source) as JudgeSource,
      createdAt: text(row.created_at),
      reviewedAt: nullable(row.reviewed_at),
    }));
  }

  async questions(): Promise<QuestionRecord[]> {
    const rows = await this.db
      .prepare("SELECT id, public_code, campaign_id, github_login, title, body, why, created_at FROM review_questions")
      .all<Record<string, SqlValue>>();
    return (rows.results ?? []).map((row) => ({
      id: Number(row.id),
      publicCode: text(row.public_code),
      campaignId: Number(row.campaign_id),
      githubLogin: text(row.github_login),
      title: text(row.title),
      body: text(row.body),
      why: nullable(row.why),
      createdAt: text(row.created_at),
    }));
  }

  async sessionByHash(tokenHash: string): Promise<SessionRecord | null> {
    const row = await this.db
      .prepare("SELECT id, token_hash, github_login, github_user_id, created_at, expires_at FROM review_sessions WHERE token_hash = ?")
      .bind(tokenHash)
      .first<Record<string, SqlValue>>();
    if (!row) return null;
    return {
      id: Number(row.id),
      tokenHash: text(row.token_hash),
      githubLogin: text(row.github_login),
      githubUserId: text(row.github_user_id),
      createdAt: text(row.created_at),
      expiresAt: text(row.expires_at),
    };
  }

  async deleteSession(tokenHash: string): Promise<void> {
    await this.db.prepare("DELETE FROM review_sessions WHERE token_hash = ?").bind(tokenHash).run();
  }

  async challengeByHash(pollHash: string): Promise<ChallengeRecord | null> {
    const row = await this.db
      .prepare("SELECT id, poll_hash, nonce, login, status, created_at, expires_at FROM review_challenges WHERE poll_hash = ?")
      .bind(pollHash)
      .first<Record<string, SqlValue>>();
    if (!row) return null;
    const status = text(row.status);
    return {
      id: Number(row.id),
      pollHash: text(row.poll_hash),
      nonce: text(row.nonce),
      login: text(row.login),
      status: status === "done" || status === "expired" ? status : "pending",
      createdAt: text(row.created_at),
      expiresAt: text(row.expires_at),
    };
  }

  async insertChallenge(row: ChallengeRecord): Promise<void> {
    await this.db
      .prepare(
        "INSERT INTO review_challenges (id, poll_hash, nonce, login, status, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      )
      .bind(row.id, row.pollHash, row.nonce, row.login, row.status, row.createdAt, row.expiresAt)
      .run();
  }

  async markChallengeDone(id: number): Promise<boolean> {
    const result = await this.db
      .prepare("UPDATE review_challenges SET status = 'done' WHERE id = ? AND status = 'pending'")
      .bind(id)
      .run();
    return Number(result.meta?.changes ?? 0) === 1;
  }

  async nextId(table: "leases" | "findings" | "questions" | "sessions" | "challenges"): Promise<number> {
    const name =
      table === "leases"
        ? "review_leases"
        : table === "findings"
          ? "review_findings"
          : table === "questions"
            ? "review_questions"
            : table === "sessions"
              ? "review_sessions"
              : "review_challenges";
    const row = await this.db.prepare(`SELECT COALESCE(MAX(id), 0) + 1 AS n FROM ${name}`).first<{ n: number }>();
    return Number(row?.n ?? 1);
  }

  async insertLease(row: LeaseRecord, now: string): Promise<"ok" | "conflict"> {
    const result = await this.db
      .prepare(
        `INSERT INTO review_leases (id, public_code, task_id, github_login, github_user_id, claimed_at, expires_at, released_at, status)
         SELECT ?, ?, ?, ?, ?, ?, ?, NULL, 'active'
         WHERE NOT EXISTS (
           SELECT 1 FROM review_leases
           WHERE status = 'active' AND expires_at > ? AND (task_id = ? OR lower(github_login) = lower(?))
         )`,
      )
      .bind(row.id, row.publicCode, row.taskId, row.githubLogin, row.githubUserId, row.claimedAt, row.expiresAt, now, row.taskId, row.githubLogin)
      .run();
    return Number(result.meta?.changes ?? 0) === 1 ? "ok" : "conflict";
  }

  async markLease(id: number, status: "released" | "completed", now: string, login: string): Promise<boolean> {
    const result = await this.db
      .prepare(
        "UPDATE review_leases SET status = ?, released_at = ? WHERE id = ? AND status = 'active' AND lower(github_login) = lower(?)",
      )
      .bind(status, now, id, login)
      .run();
    return Number(result.meta?.changes ?? 0) === 1;
  }

  async insertFinding(row: FindingRecord): Promise<"ok" | "conflict"> {
    try {
      await this.db
        .prepare(
          `INSERT INTO review_findings (
             id, public_code, campaign_id, task_id, lease_id, github_login, github_user_id, kind, title, body,
             claimed_severity, review_status, judged_severity, judge_note, judge_source, created_at, reviewed_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          row.id,
          row.publicCode,
          row.campaignId,
          row.taskId,
          row.leaseId,
          row.githubLogin,
          row.githubUserId,
          row.kind,
          row.title,
          row.body,
          row.claimedSeverity,
          row.reviewStatus,
          row.judgedSeverity,
          row.judgeNote,
          row.judgeSource,
          row.createdAt,
          row.reviewedAt,
        )
        .run();
      return "ok";
    } catch {
      return "conflict";
    }
  }

  async updateFinding(row: FindingRecord): Promise<void> {
    await this.db
      .prepare(
        `UPDATE review_findings
         SET review_status = ?, judged_severity = ?, judge_note = ?, judge_source = ?, reviewed_at = ?
         WHERE id = ?`,
      )
      .bind(row.reviewStatus, row.judgedSeverity, row.judgeNote, row.judgeSource, row.reviewedAt, row.id)
      .run();
  }

  async insertQuestion(row: QuestionRecord): Promise<void> {
    await this.db
      .prepare(
        "INSERT INTO review_questions (id, public_code, campaign_id, github_login, title, body, why, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      )
      .bind(row.id, row.publicCode, row.campaignId, row.githubLogin, row.title, row.body, row.why, row.createdAt)
      .run();
  }

  async insertSession(row: SessionRecord): Promise<void> {
    await this.db
      .prepare(
        "INSERT INTO review_sessions (id, token_hash, github_login, github_user_id, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)",
      )
      .bind(row.id, row.tokenHash, row.githubLogin, row.githubUserId, row.createdAt, row.expiresAt)
      .run();
  }
}
