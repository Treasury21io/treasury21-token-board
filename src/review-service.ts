import { sha256 } from "./http";
import { REVIEW_CAMPAIGNS, REVIEW_SEED_AT } from "./review-seed";
import {
  addMs,
  CHALLENGE_MS,
  emptySeverityCounts,
  isSeverity,
  LEASE_MS,
  leaseIsOpen,
  publicCode,
  SESSION_MS,
  type AreaTally,
  type AskInput,
  type AskResult,
  type AuthComplete,
  type AuthStart,
  type CampaignDetail,
  type CampaignRecord,
  type ChallengeRecord,
  type ClaimLeaseResult,
  type FileInput,
  type FileResult,
  type FindingRecord,
  type LeasePublic,
  type LeaseRecord,
  type PublicCampaign,
  type PublicFinding,
  type PublicQuestion,
  type PublicTask,
  type QuestionRecord,
  type ReleaseResult,
  type Replay,
  type ResultsSnapshot,
  type ReviewInput,
  type ReviewTaskRecord,
  type ReviewUpdate,
  type RoundRecord,
  type SessionPublic,
  type SessionRecord,
  type Severity,
  type SwarmSnapshot,
} from "./review-types";

export interface GistOwner {
  login: string;
  userId: string;
  text: string;
}

export interface ReviewPort {
  expireLeases(now: string): Promise<void>;
  campaigns(): Promise<CampaignRecord[]>;
  rounds(): Promise<RoundRecord[]>;
  tasks(): Promise<ReviewTaskRecord[]>;
  leases(): Promise<LeaseRecord[]>;
  findings(): Promise<FindingRecord[]>;
  questions(): Promise<QuestionRecord[]>;
  sessionByHash(tokenHash: string): Promise<SessionRecord | null>;
  deleteSession(tokenHash: string): Promise<void>;
  challengeByHash(pollHash: string): Promise<ChallengeRecord | null>;
  insertChallenge(row: ChallengeRecord): Promise<void>;
  markChallengeDone(id: number): Promise<boolean>;
  nextId(table: "leases" | "findings" | "questions" | "sessions" | "challenges"): Promise<number>;
  insertLease(row: LeaseRecord, now: string): Promise<"ok" | "conflict">;
  markLease(id: number, status: "released" | "completed", now: string, login: string): Promise<boolean>;
  insertFinding(row: FindingRecord): Promise<"ok" | "conflict">;
  updateFinding(row: FindingRecord): Promise<void>;
  insertQuestion(row: QuestionRecord): Promise<void>;
  insertSession(row: SessionRecord): Promise<void>;
}

const GITHUB_LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;

function areaName(campaign: CampaignRecord, slug: string): string {
  return campaign.areas.find((area) => area.slug === slug)?.name ?? slug;
}

function randomToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export class MemoryReviewPort implements ReviewPort {
  private campaignRows: CampaignRecord[] = [];
  private roundRows: RoundRecord[] = [];
  private taskRows: ReviewTaskRecord[] = [];
  private leaseRows: LeaseRecord[] = [];
  private findingRows: FindingRecord[] = [];
  private questionRows: QuestionRecord[] = [];
  private sessionRows: SessionRecord[] = [];
  private challengeRows: ChallengeRecord[] = [];

  loadSeed(): void {
    this.campaignRows = [];
    this.roundRows = [];
    this.taskRows = [];
    let taskId = 1;
    REVIEW_CAMPAIGNS.forEach((campaign, index) => {
      const id = index + 1;
      this.campaignRows.push({
        id,
        slug: campaign.slug,
        title: campaign.title,
        summary: campaign.summary,
        status: campaign.status,
        featured: campaign.featured,
        sortOrder: id,
        areas: campaign.areas,
        createdAt: REVIEW_SEED_AT,
      });
      this.roundRows.push({
        id,
        campaignId: id,
        name: "Round 0",
        status: "disabled",
        prizeNote: null,
        startsAt: null,
        endsAt: null,
      });
      for (const item of campaign.tasks) {
        this.taskRows.push({
          id: taskId,
          publicCode: publicCode("TASK", taskId),
          campaignId: id,
          area: item.area,
          title: item.title,
          brief: item.brief,
          sources: item.sources,
          createdAt: REVIEW_SEED_AT,
        });
        taskId += 1;
      }
    });
  }

  async expireLeases(now: string): Promise<void> {
    for (const lease of this.leaseRows) {
      if (lease.status === "active" && lease.expiresAt <= now) {
        lease.status = "expired";
        lease.releasedAt = now;
      }
    }
  }

  async campaigns(): Promise<CampaignRecord[]> {
    return this.campaignRows.map((row) => ({ ...row, areas: row.areas.map((area) => ({ ...area })) }));
  }

  async rounds(): Promise<RoundRecord[]> {
    return this.roundRows.map((row) => ({ ...row }));
  }

  async tasks(): Promise<ReviewTaskRecord[]> {
    return this.taskRows.map((row) => ({ ...row }));
  }

  async leases(): Promise<LeaseRecord[]> {
    return this.leaseRows.map((row) => ({ ...row }));
  }

  async findings(): Promise<FindingRecord[]> {
    return this.findingRows.map((row) => ({ ...row }));
  }

  async questions(): Promise<QuestionRecord[]> {
    return this.questionRows.map((row) => ({ ...row }));
  }

  async sessionByHash(tokenHash: string): Promise<SessionRecord | null> {
    return this.sessionRows.find((row) => row.tokenHash === tokenHash) ?? null;
  }

  async deleteSession(tokenHash: string): Promise<void> {
    this.sessionRows = this.sessionRows.filter((row) => row.tokenHash !== tokenHash);
  }

  async challengeByHash(pollHash: string): Promise<ChallengeRecord | null> {
    return this.challengeRows.find((row) => row.pollHash === pollHash) ?? null;
  }

  async insertChallenge(row: ChallengeRecord): Promise<void> {
    this.challengeRows.push({ ...row });
  }

  async markChallengeDone(id: number): Promise<boolean> {
    const row = this.challengeRows.find((item) => item.id === id && item.status === "pending");
    if (!row) return false;
    row.status = "done";
    return true;
  }

  async nextId(table: "leases" | "findings" | "questions" | "sessions" | "challenges"): Promise<number> {
    const rows =
      table === "leases"
        ? this.leaseRows
        : table === "findings"
          ? this.findingRows
          : table === "questions"
            ? this.questionRows
            : table === "sessions"
              ? this.sessionRows
              : this.challengeRows;
    return rows.reduce((max, row) => Math.max(max, row.id), 0) + 1;
  }

  async insertLease(row: LeaseRecord, now: string): Promise<"ok" | "conflict"> {
    const busy = this.leaseRows.some(
      (lease) =>
        lease.status === "active" &&
        lease.expiresAt > now &&
        (lease.taskId === row.taskId || lease.githubLogin.toLowerCase() === row.githubLogin.toLowerCase()),
    );
    if (busy) return "conflict";
    this.leaseRows.push({ ...row });
    return "ok";
  }

  async markLease(id: number, status: "released" | "completed", now: string, login: string): Promise<boolean> {
    const row = this.leaseRows.find(
      (lease) => lease.id === id && lease.status === "active" && lease.githubLogin.toLowerCase() === login.toLowerCase(),
    );
    if (!row) return false;
    row.status = status;
    row.releasedAt = now;
    return true;
  }

  async insertFinding(row: FindingRecord): Promise<"ok" | "conflict"> {
    if (this.findingRows.some((item) => item.leaseId === row.leaseId)) return "conflict";
    this.findingRows.push({ ...row });
    return "ok";
  }

  async updateFinding(row: FindingRecord): Promise<void> {
    const index = this.findingRows.findIndex((item) => item.id === row.id);
    if (index >= 0) this.findingRows[index] = { ...row };
  }

  async insertQuestion(row: QuestionRecord): Promise<void> {
    this.questionRows.push({ ...row });
  }

  async insertSession(row: SessionRecord): Promise<void> {
    this.sessionRows.push({ ...row });
  }
}

export class ReviewService {
  constructor(private readonly port: ReviewPort) {}

  async listCampaigns(now: string): Promise<PublicCampaign[]> {
    const data = await this.load(now);
    return data.campaigns
      .slice()
      .sort((left, right) => left.sortOrder - right.sortOrder)
      .map((campaign) => this.toPublicCampaign(campaign, data));
  }

  async getCampaign(slug: string, now: string): Promise<CampaignDetail | null> {
    const data = await this.load(now);
    const campaign = data.campaigns.find((item) => item.slug === slug);
    if (!campaign) return null;
    const tasks = data.tasks
      .filter((task) => task.campaignId === campaign.id)
      .sort((left, right) => left.id - right.id)
      .map((task) => this.toPublicTask(task, campaign, data.leases, now));
    const questions = data.questions
      .filter((question) => question.campaignId === campaign.id)
      .sort((left, right) => (left.createdAt < right.createdAt ? 1 : -1))
      .map((question) => this.toPublicQuestion(question));
    return { ...this.toPublicCampaign(campaign, data), tasks, questions };
  }

  async getTask(code: string, now: string): Promise<{ campaign: PublicCampaign; task: PublicTask } | null> {
    const data = await this.load(now);
    const task = data.tasks.find((item) => item.publicCode === code);
    if (!task) return null;
    const campaign = data.campaigns.find((item) => item.id === task.campaignId);
    if (!campaign) return null;
    return {
      campaign: this.toPublicCampaign(campaign, data),
      task: this.toPublicTask(task, campaign, data.leases, now),
    };
  }

  async claim(slug: string, taskCode: string | null, login: string, githubUserId: string, now: string): Promise<ClaimLeaseResult> {
    const data = await this.load(now);
    const campaign = data.campaigns.find((item) => item.slug === slug);
    if (!campaign) return { ok: false, reason: "missing", error: "No such campaign." };
    if (campaign.status !== "active") return { ok: false, reason: "inactive", error: "That campaign has no tasks yet." };
    const open = data.tasks
      .filter((task) => task.campaignId === campaign.id)
      .filter((task) => !data.leases.some((lease) => lease.taskId === task.id && leaseIsOpen(lease, now)))
      .sort((left, right) => left.id - right.id);
    const task = taskCode ? data.tasks.find((item) => item.publicCode === taskCode && item.campaignId === campaign.id) : open[0];
    if (!task) return { ok: false, reason: "missing", error: taskCode ? "No such task." : "No open task in that campaign." };
    const mine = data.leases.find((lease) => leaseIsOpen(lease, now) && lease.githubLogin.toLowerCase() === login.toLowerCase());
    if (mine) {
      return {
        ok: false,
        reason: "busy",
        leaseCode: mine.publicCode,
        error: `You already hold ${mine.publicCode}. Release it or let it expire before claiming another.`,
      };
    }
    const held = data.leases.find((lease) => lease.taskId === task.id && leaseIsOpen(lease, now));
    if (held) return { ok: false, reason: "leased", error: "That task is already leased." };
    const id = await this.port.nextId("leases");
    const row: LeaseRecord = {
      id,
      publicCode: publicCode("LSE", id),
      taskId: task.id,
      githubLogin: login,
      githubUserId,
      claimedAt: now,
      expiresAt: addMs(now, LEASE_MS),
      releasedAt: null,
      status: "active",
    };
    if ((await this.port.insertLease(row, now)) === "conflict") {
      return { ok: false, reason: "leased", error: "That task is already leased." };
    }
    return { ok: true, lease: this.toLease(row, task.publicCode) };
  }

  async release(leaseCode: string, login: string, now: string): Promise<ReleaseResult> {
    await this.port.expireLeases(now);
    const leases = await this.port.leases();
    const lease = leases.find((item) => item.publicCode === leaseCode);
    if (!lease || !leaseIsOpen(lease, now)) return { ok: false, reason: "missing", error: "No active lease with that id." };
    if (lease.githubLogin.toLowerCase() !== login.toLowerCase()) {
      return { ok: false, reason: "forbidden", error: "That lease belongs to another GitHub account." };
    }
    const marked = await this.port.markLease(lease.id, "released", now, login);
    if (!marked) return { ok: false, reason: "missing", error: "No active lease with that id." };
    return { ok: true };
  }

  async file(input: FileInput): Promise<FileResult> {
    const title = input.title.trim();
    const body = input.body.trim();
    if (title.length < 8 || title.length > 160 || body.length < 40 || body.length > 6000) {
      return { ok: false, reason: "bad", error: "Title must be 8 to 160 characters and the report 40 to 6000." };
    }
    if (input.kind === "finding" && !input.severity) {
      return { ok: false, reason: "bad", error: "A finding needs a severity." };
    }
    if (input.kind === "held" && input.severity) {
      return { ok: false, reason: "bad", error: "A held check does not take a severity." };
    }
    const data = await this.load(input.now);
    const task = data.tasks.find((item) => item.publicCode === input.taskCode);
    if (!task) return { ok: false, reason: "missing", error: "No such task." };
    const lease = data.leases.find((item) => item.taskId === task.id && leaseIsOpen(item, input.now));
    if (!lease) return { ok: false, reason: "no_lease", error: "Claim a lease before filing." };
    if (lease.githubLogin.toLowerCase() !== input.login.toLowerCase()) {
      return { ok: false, reason: "forbidden", error: "That lease belongs to another GitHub account." };
    }
    const prior = data.findings.find(
      (item) =>
        item.taskId === task.id &&
        item.githubLogin.toLowerCase() === input.login.toLowerCase() &&
        item.reviewStatus !== "rejected",
    );
    if (prior) return { ok: false, reason: "duplicate", error: `You already filed ${prior.publicCode} on this task.` };
    const id = await this.port.nextId("findings");
    const acceptedHeld = input.kind === "held";
    const judged = input.kind === "finding" ? input.judgement : null;
    const reviewStatus = acceptedHeld ? "accepted" : judged?.verdict === "accept" ? "accepted" : judged?.verdict === "reject" ? "rejected" : "pending_review";
    const row: FindingRecord = {
      id,
      publicCode: publicCode("FND", id),
      campaignId: task.campaignId,
      taskId: task.id,
      leaseId: lease.id,
      githubLogin: input.login,
      githubUserId: input.githubUserId,
      kind: input.kind,
      title,
      body,
      claimedSeverity: input.kind === "finding" ? input.severity : null,
      reviewStatus,
      judgedSeverity: reviewStatus === "accepted" && input.kind === "finding" ? judged?.severity ?? input.severity : null,
      judgeNote: judged?.note ?? null,
      judgeSource: judged ? "auto" : "none",
      createdAt: input.now,
      reviewedAt: reviewStatus === "pending_review" ? null : input.now,
    };
    if ((await this.port.insertFinding(row)) === "conflict") {
      return { ok: false, reason: "duplicate", error: "That lease already has a result." };
    }
    await this.port.markLease(lease.id, "completed", input.now, input.login);
    const campaign = data.campaigns.find((item) => item.id === task.campaignId);
    return { ok: true, finding: this.toFinding(row, task, campaign, lease) };
  }

  async review(input: ReviewInput): Promise<ReviewUpdate> {
    await this.port.expireLeases(input.now);
    const findings = await this.port.findings();
    const row = findings.find((item) => item.publicCode === input.findingCode);
    if (!row) return { ok: false, reason: "missing", error: "No such finding." };
    if (row.kind !== "finding" || row.reviewStatus !== "pending_review") {
      return { ok: false, reason: "conflict", error: "Only a finding that is pending review can be judged." };
    }
    const note = input.note.trim().slice(0, 500);
    if (input.verdict === "accept") {
      const severity = input.severity ?? row.claimedSeverity;
      if (!severity || !isSeverity(severity)) return { ok: false, reason: "bad", error: "Accepting a finding needs a severity." };
      row.reviewStatus = "accepted";
      row.judgedSeverity = severity;
    } else {
      row.reviewStatus = "rejected";
      row.judgedSeverity = null;
    }
    row.judgeNote = note || null;
    row.judgeSource = "admin";
    row.reviewedAt = input.now;
    await this.port.updateFinding(row);
    const tasks = await this.port.tasks();
    const campaigns = await this.port.campaigns();
    const leases = await this.port.leases();
    const task = tasks.find((item) => item.id === row.taskId);
    const campaign = campaigns.find((item) => item.id === row.campaignId);
    const lease = leases.find((item) => item.id === row.leaseId);
    if (!task || !lease) return { ok: false, reason: "missing", error: "No such finding." };
    return { ok: true, finding: this.toFinding(row, task, campaign, lease) };
  }

  async getFinding(code: string, now: string): Promise<PublicFinding | null> {
    const data = await this.load(now);
    const row = data.findings.find((item) => item.publicCode === code);
    if (!row) return null;
    const task = data.tasks.find((item) => item.id === row.taskId);
    const campaign = data.campaigns.find((item) => item.id === row.campaignId);
    const lease = data.leases.find((item) => item.id === row.leaseId);
    if (!task || !lease) return null;
    return this.toFinding(row, task, campaign, lease);
  }

  async results(slug: string, now: string): Promise<ResultsSnapshot | null> {
    const data = await this.load(now);
    const campaign = data.campaigns.find((item) => item.slug === slug);
    if (!campaign) return null;
    return this.snapshotFor(campaign, data, now);
  }

  async swarm(now: string): Promise<SwarmSnapshot> {
    const data = await this.load(now);
    const campaigns = data.campaigns
      .slice()
      .sort((left, right) => left.sortOrder - right.sortOrder)
      .map((campaign) => this.snapshotFor(campaign, data, now));
    return {
      asOf: now,
      acceptedFindings: campaigns.reduce((sum, item) => sum + item.campaign.acceptedFindings, 0),
      heldChecks: campaigns.reduce((sum, item) => sum + item.campaign.heldChecks, 0),
      pendingReview: campaigns.reduce((sum, item) => sum + item.campaign.pendingReview, 0),
      openTasks: campaigns.reduce((sum, item) => sum + item.campaign.openTasks, 0),
      campaigns,
    };
  }

  async ask(input: AskInput): Promise<AskResult> {
    const title = input.title.trim();
    const body = input.body.trim();
    const why = input.why?.trim() ? input.why.trim().slice(0, 1000) : null;
    if (title.length < 8 || title.length > 200 || body.length < 20 || body.length > 2000) {
      return { ok: false, reason: "bad", error: "Title must be 8 to 200 characters and the question 20 to 2000." };
    }
    const campaigns = await this.port.campaigns();
    const campaign = campaigns.find((item) => item.slug === input.slug);
    if (!campaign) return { ok: false, reason: "missing", error: "No such campaign." };
    const id = await this.port.nextId("questions");
    const row: QuestionRecord = {
      id,
      publicCode: publicCode("ASK", id),
      campaignId: campaign.id,
      githubLogin: input.login,
      title,
      body,
      why,
      createdAt: input.now,
    };
    await this.port.insertQuestion(row);
    return { ok: true, question: this.toPublicQuestion(row) };
  }

  async session(token: string, now: string): Promise<SessionPublic | null> {
    if (!/^[a-f0-9]{64}$/.test(token)) return null;
    const row = await this.port.sessionByHash(await sha256(token));
    if (!row || row.expiresAt <= now) return null;
    return { login: row.githubLogin, githubUserId: row.githubUserId, expiresAt: row.expiresAt };
  }

  async endSession(token: string): Promise<void> {
    if (!/^[a-f0-9]{64}$/.test(token)) return;
    await this.port.deleteSession(await sha256(token));
  }

  async startAuth(login: string, now: string): Promise<AuthStart | { error: string }> {
    if (!GITHUB_LOGIN.test(login)) return { error: "That does not look like a GitHub username." };
    const id = await this.port.nextId("challenges");
    const pollToken = randomToken();
    const nonce = `t21-verify-${randomToken().slice(0, 32)}`;
    const row: ChallengeRecord = {
      id,
      pollHash: await sha256(pollToken),
      nonce,
      login,
      status: "pending",
      createdAt: now,
      expiresAt: addMs(now, CHALLENGE_MS),
    };
    await this.port.insertChallenge(row);
    return { nonce, pollToken, expiresAt: row.expiresAt };
  }

  async completeAuth(
    pollToken: string,
    gist: GistOwner | null,
    now: string,
  ): Promise<AuthComplete> {
    if (!gist) return { ok: false, error: "That gist is not public, or it could not be read." };
    if (!/^[a-f0-9]{64}$/.test(pollToken)) return { ok: false, error: "Unknown or expired sign-in." };
    const challenge = await this.port.challengeByHash(await sha256(pollToken));
    if (!challenge || challenge.status !== "pending" || challenge.expiresAt <= now) {
      return { ok: false, error: "Unknown or expired sign-in." };
    }
    if (gist.login.toLowerCase() !== challenge.login.toLowerCase()) {
      return { ok: false, error: "That gist is owned by a different GitHub account." };
    }
    if (!gist.text.includes(challenge.nonce)) {
      return { ok: false, error: "The gist does not contain the verification code." };
    }
    if (!(await this.port.markChallengeDone(challenge.id))) {
      return { ok: false, error: "That sign-in was already used." };
    }
    const token = randomToken();
    const id = await this.port.nextId("sessions");
    const expiresAt = addMs(now, SESSION_MS);
    await this.port.insertSession({
      id,
      tokenHash: await sha256(token),
      githubLogin: gist.login,
      githubUserId: gist.userId,
      createdAt: now,
      expiresAt,
    });
    return { ok: true, token, login: gist.login, expiresAt };
  }

  private async load(now: string) {
    await this.port.expireLeases(now);
    const [campaigns, rounds, tasks, leases, findings, questions] = await Promise.all([
      this.port.campaigns(),
      this.port.rounds(),
      this.port.tasks(),
      this.port.leases(),
      this.port.findings(),
      this.port.questions(),
    ]);
    return { campaigns, rounds, tasks, leases, findings, questions };
  }

  private toPublicCampaign(
    campaign: CampaignRecord,
    data: {
      rounds: RoundRecord[];
      tasks: ReviewTaskRecord[];
      leases: LeaseRecord[];
      findings: FindingRecord[];
    },
  ): PublicCampaign {
    const tasks = data.tasks.filter((task) => task.campaignId === campaign.id);
    const findings = data.findings.filter((item) => item.campaignId === campaign.id);
    const round = data.rounds.find((item) => item.campaignId === campaign.id) ?? null;
    let openTasks = 0;
    let leasedTasks = 0;
    for (const task of tasks) {
      const leased = data.leases.some((lease) => lease.taskId === task.id && lease.status === "active");
      if (leased) leasedTasks += 1;
      else openTasks += 1;
    }
    return {
      slug: campaign.slug,
      title: campaign.title,
      summary: campaign.summary,
      status: campaign.status,
      featured: campaign.featured,
      areas: campaign.areas,
      round: round ? { name: round.name, status: round.status, prizeNote: round.prizeNote } : null,
      openTasks,
      leasedTasks,
      acceptedFindings: findings.filter((item) => item.kind === "finding" && item.reviewStatus === "accepted").length,
      heldChecks: findings.filter((item) => item.kind === "held" && item.reviewStatus === "accepted").length,
      pendingReview: findings.filter((item) => item.reviewStatus === "pending_review").length,
    };
  }

  private toPublicTask(task: ReviewTaskRecord, campaign: CampaignRecord, leases: LeaseRecord[], now: string): PublicTask {
    const lease = leases.find((item) => item.taskId === task.id && leaseIsOpen(item, now)) ?? null;
    return {
      code: task.publicCode,
      area: task.area,
      areaName: areaName(campaign, task.area),
      title: task.title,
      brief: task.brief,
      sources: task.sources,
      status: lease ? "leased" : "open",
      leaseCode: lease?.publicCode ?? null,
      leaseExpiresAt: lease?.expiresAt ?? null,
    };
  }

  private toPublicQuestion(question: QuestionRecord): PublicQuestion {
    return {
      code: question.publicCode,
      login: question.githubLogin,
      title: question.title,
      body: question.body,
      why: question.why,
      createdAt: question.createdAt,
    };
  }

  private toLease(lease: LeaseRecord, taskCode: string): LeasePublic {
    return {
      code: lease.publicCode,
      taskCode,
      login: lease.githubLogin,
      claimedAt: lease.claimedAt,
      expiresAt: lease.expiresAt,
    };
  }

  private toFinding(
    row: FindingRecord,
    task: ReviewTaskRecord,
    campaign: CampaignRecord | undefined,
    lease: LeaseRecord,
  ): PublicFinding {
    const replay = this.replay(row, task, lease);
    return {
      code: row.publicCode,
      campaignSlug: campaign?.slug ?? "",
      taskCode: task.publicCode,
      taskTitle: task.title,
      area: task.area,
      areaName: campaign ? areaName(campaign, task.area) : task.area,
      kind: row.kind,
      title: row.title,
      body: row.body,
      login: row.githubLogin,
      claimedSeverity: row.claimedSeverity,
      reviewStatus: row.reviewStatus,
      judgedSeverity: row.judgedSeverity,
      judgeNote: row.judgeNote,
      judgeSource: row.judgeSource,
      createdAt: row.createdAt,
      reviewedAt: row.reviewedAt,
      replay: row.reviewStatus === "accepted" && row.kind === "finding" ? replay : null,
    };
  }

  private replay(row: FindingRecord, task: ReviewTaskRecord, lease: LeaseRecord): Replay {
    return {
      taskCode: task.publicCode,
      taskTitle: task.title,
      leaseCode: lease.publicCode,
      login: row.githubLogin,
      claimedAt: lease.claimedAt,
      findingCode: row.publicCode,
      filedAt: row.createdAt,
      reviewStatus: row.reviewStatus,
      severity: row.judgedSeverity ?? row.claimedSeverity,
      reviewedAt: row.reviewedAt,
    };
  }

  private snapshotFor(
    campaign: CampaignRecord,
    data: {
      campaigns: CampaignRecord[];
      rounds: RoundRecord[];
      tasks: ReviewTaskRecord[];
      leases: LeaseRecord[];
      findings: FindingRecord[];
      questions: QuestionRecord[];
    },
    now: string,
  ): ResultsSnapshot {
    const publicCampaign = this.toPublicCampaign(campaign, data);
    const byArea: AreaTally[] = campaign.areas.map((area) => ({
      area: area.slug,
      areaName: area.name,
      accepted: emptySeverityCounts(),
    }));
    const accepted = data.findings
      .filter((item) => item.campaignId === campaign.id && item.kind === "finding" && item.reviewStatus === "accepted")
      .sort((left, right) => (left.createdAt < right.createdAt ? 1 : left.createdAt > right.createdAt ? -1 : right.id - left.id));
    for (const finding of accepted) {
      const task = data.tasks.find((item) => item.id === finding.taskId);
      const tally = byArea.find((item) => item.area === task?.area);
      const severity = finding.judgedSeverity;
      if (tally && severity) tally.accepted[severity] += 1;
    }
    const latestAccepted = accepted.slice(0, 8).map((finding) => {
      const task = data.tasks.find((item) => item.id === finding.taskId);
      const lease = data.leases.find((item) => item.id === finding.leaseId);
      if (!task || !lease) {
        throw new Error("finding missing task");
      }
      return this.toFinding(finding, task, campaign, lease);
    });
    return {
      asOf: now,
      campaign: publicCampaign,
      byArea,
      latestAccepted,
      replay: latestAccepted[0]?.replay ?? null,
    };
  }
}

export function blankSeverity(): Severity[] {
  return ["critical", "high", "medium", "low", "informational"];
}
