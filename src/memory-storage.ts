import type { TrafficSummary } from "./analytics";
import { MemoryReviewPort, ReviewService } from "./review-service";
import type { TaskStatus } from "./types";
import { contributorPoints } from "./score";
import type { FlagReason } from "./guardrails";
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
  Voter,
  VoteResult,
} from "./types";

interface ProjectRow {
  id: number;
  slug: string;
  title: string;
  category: string;
  pitch: string;
  replaces: string | null;
  repoUrl: string;
  testCommand: string;
  spec: string;
  isStarter: boolean;
  seedVotes: number;
  licenseSpdx: string | null;
  hidden: boolean;
  flagCount: number;
  createdAt: string;
  updatedAt: string;
}

interface VoteRow {
  projectId: number;
  voterToken: string;
  ipHash: string;
  createdAt: string;
}

interface FlagRow {
  projectId: number;
  voterToken: string;
  ipHash: string;
  reason: FlagReason;
  createdAt: string;
}

export interface SeedTaskInput {
  title: string;
  acceptance: string;
  status: TaskStatus;
  claimedBy?: string | null;
  prUrl?: string | null;
  prAuthor?: string | null;
}

export interface SeedProjectInput {
  slug: string;
  title: string;
  category: string;
  pitch: string;
  replaces: string | null;
  repoUrl: string;
  testCommand: string;
  spec: string;
  seedVotes: number;
  createdAt: string;
  tasks: SeedTaskInput[];
}

const TASK_ORDER: Record<TaskStatus, number> = {
  open: 0,
  claimed: 1,
  pr_submitted: 2,
  merged: 3,
};

function compareText(left: string, right: string): number {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

export class MemoryStorage implements Storage {
  private readonly reviewPort = new MemoryReviewPort();
  readonly reviews = new ReviewService(this.reviewPort);
  private projects: ProjectRow[] = [];
  private tasks: Task[] = [];
  private votes: VoteRow[] = [];
  private flags: FlagRow[] = [];
  private limits = new Map<string, number>();
  private views = new Map<string, number>();
  private nextProjectId = 1;
  private nextTaskId = 1;

  async recordView(day: string, path: string, kind: "human" | "bot", referrer: string): Promise<void> {
    const key = JSON.stringify([day, path, kind, referrer]);
    this.views.set(key, (this.views.get(key) ?? 0) + 1);
  }

  async trafficSummary(sinceDay: string): Promise<TrafficSummary> {
    const days = new Map<string, { human: number; bot: number }>();
    const pages = new Map<string, { human: number; bot: number }>();
    const referrers = new Map<string, number>();
    for (const [key, views] of this.views) {
      const [day, path, kind, referrer] = JSON.parse(key) as [string, string, "human" | "bot", string];
      if (day < sinceDay) continue;
      const d = days.get(day) ?? { human: 0, bot: 0 };
      d[kind] += views;
      days.set(day, d);
      const p = pages.get(path) ?? { human: 0, bot: 0 };
      p[kind] += views;
      pages.set(path, p);
      if (kind === "human" && referrer) referrers.set(referrer, (referrers.get(referrer) ?? 0) + views);
    }
    return {
      since: sinceDay,
      days: [...days].map(([day, v]) => ({ day, ...v })).sort((a, b) => a.day.localeCompare(b.day)),
      pages: [...pages]
        .map(([path, v]) => ({ path, ...v }))
        .sort((a, b) => b.human - a.human || b.bot - a.bot || a.path.localeCompare(b.path))
        .slice(0, 40),
      referrers: [...referrers]
        .map(([referrer, views]) => ({ referrer, views }))
        .sort((a, b) => b.views - a.views || a.referrer.localeCompare(b.referrer))
        .slice(0, 20),
    };
  }

  async ping(): Promise<void> {}

  loadReviewSeed(): void {
    this.reviewPort.loadSeed();
  }

  loadSeed(projects: SeedProjectInput[]): void {
    for (const project of projects) {
      const id = this.nextProjectId;
      this.nextProjectId += 1;
      this.projects.push({
        id,
        slug: project.slug,
        title: project.title,
        category: project.category,
        pitch: project.pitch,
        replaces: project.replaces,
        repoUrl: project.repoUrl,
        testCommand: project.testCommand,
        spec: project.spec,
        isStarter: true,
        seedVotes: project.seedVotes,
        licenseSpdx: null,
        hidden: false,
        flagCount: 0,
        createdAt: project.createdAt,
        updatedAt: project.createdAt,
      });
      for (const task of project.tasks) {
        const worked = task.status !== "open";
        this.tasks.push({
          id: this.nextTaskId,
          projectId: id,
          title: task.title,
          acceptance: task.acceptance,
          status: task.status,
          claimedBy: worked ? (task.claimedBy ?? task.prAuthor ?? null) : null,
          claimedAt: worked ? project.createdAt : null,
          prUrl: task.prUrl ?? null,
          prAuthor: task.prAuthor ?? null,
          createdAt: project.createdAt,
          updatedAt: project.createdAt,
        });
        this.nextTaskId += 1;
      }
    }
  }

  async slugTaken(slug: string): Promise<boolean> {
    return this.projects.some((project) => project.slug === slug);
  }

  async listProjects(query: ListQuery, voter: Voter): Promise<ProjectSummary[]> {
    const sort: Sort = query.sort ?? "top";
    const category = query.category ?? "";
    const q = (query.q ?? "").trim().toLowerCase();
    const projects = this.projects
      .filter((project) => !project.hidden)
      .filter((project) => (category ? project.category === category : true))
      .filter((project) => {
        if (!q) return true;
        const haystack = [project.title, project.pitch, project.replaces ?? "", project.slug, project.spec]
          .join("\n")
          .toLowerCase();
        return haystack.includes(q);
      })
      .map((project) => this.summarize(project, voter))
      .sort((left, right) => this.compare(left, right, sort));
    return projects.slice(0, 200);
  }

  async getProject(slug: string, voter: Voter): Promise<{ project: ProjectSummary; tasks: Task[] } | null> {
    const project = this.projects.find((item) => item.slug === slug);
    if (!project || project.hidden) return null;
    const tasks = this.tasks
      .filter((task) => task.projectId === project.id)
      .sort((left, right) => TASK_ORDER[left.status] - TASK_ORDER[right.status] || left.id - right.id);
    return { project: this.summarize(project, voter), tasks };
  }

  async createProject(input: NewProject, now: string): Promise<ProjectSummary> {
    if (await this.slugTaken(input.slug)) throw new Error("slug-taken");
    const project: ProjectRow = {
      id: this.nextProjectId,
      slug: input.slug,
      title: input.title,
      category: input.category,
      pitch: input.pitch,
      replaces: input.replaces,
      repoUrl: input.repoUrl,
      testCommand: input.testCommand,
      spec: input.spec,
      isStarter: false,
      seedVotes: 0,
      licenseSpdx: input.licenseSpdx,
      hidden: false,
      flagCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    this.nextProjectId += 1;
    this.projects.push(project);
    for (const task of input.tasks) {
      this.insertTask(project.id, task, now);
    }
    return this.summarize(project, { token: null, ipHash: "" });
  }

  async addTask(slug: string, task: NewTask, now: string): Promise<Task | "missing" | "full"> {
    const project = this.projects.find((item) => item.slug === slug);
    if (!project || project.hidden) return "missing";
    const count = this.tasks.filter((item) => item.projectId === project.id).length;
    if (count >= 40) return "full";
    project.updatedAt = now;
    return this.insertTask(project.id, task, now);
  }

  async getTask(id: number): Promise<{ task: Task; project: ProjectSummary } | null> {
    const task = this.tasks.find((item) => item.id === id);
    if (!task) return null;
    const project = this.projects.find((item) => item.id === task.projectId);
    if (!project || project.hidden) return null;
    return { task, project: this.summarize(project, { token: null, ipHash: "" }) };
  }

  async claimTask(id: number, handle: string, now: string): Promise<Exclude<TaskResult, "forbidden" | "full">> {
    const task = this.tasks.find((item) => item.id === id);
    if (!task) return "missing";
    if (task.status !== "open") return "conflict";
    task.status = "claimed";
    task.claimedBy = handle;
    task.claimedAt = now;
    task.updatedAt = now;
    this.touch(task.projectId, now);
    return "ok";
  }

  async submitPr(
    id: number,
    handle: string,
    prUrl: string,
    now: string,
  ): Promise<Exclude<TaskResult, "forbidden" | "full">> {
    const task = this.tasks.find((item) => item.id === id);
    if (!task) return "missing";
    if (task.status !== "open" && task.status !== "claimed") return "conflict";
    task.status = "pr_submitted";
    task.prUrl = prUrl;
    task.prAuthor = handle;
    task.claimedBy = task.claimedBy ?? handle;
    task.claimedAt = task.claimedAt ?? now;
    task.updatedAt = now;
    this.touch(task.projectId, now);
    return "ok";
  }

  async markMerged(id: number, handle: string, now: string): Promise<Exclude<TaskResult, "full">> {
    const task = this.tasks.find((item) => item.id === id);
    if (!task) return "missing";
    if (task.status !== "pr_submitted") return "conflict";
    if (task.prAuthor !== handle) return "forbidden";
    task.status = "merged";
    task.updatedAt = now;
    this.touch(task.projectId, now);
    return "ok";
  }

  async vote(slug: string, voterToken: string, ipHash: string, now: string): Promise<VoteResult> {
    const project = this.projects.find((item) => item.slug === slug);
    if (!project || project.hidden) return { ok: false, reason: "missing" };
    const byToken = this.votes.findIndex(
      (vote) => vote.projectId === project.id && vote.voterToken === voterToken,
    );
    if (byToken >= 0) {
      this.votes.splice(byToken, 1);
      return { ok: true, votes: this.voteCount(project), voted: false };
    }
    const byIp = this.votes.find((vote) => vote.projectId === project.id && vote.ipHash === ipHash);
    if (byIp) return { ok: false, reason: "ip_taken", votes: this.voteCount(project) };
    this.votes.push({ projectId: project.id, voterToken, ipHash, createdAt: now });
    return { ok: true, votes: this.voteCount(project), voted: true };
  }

  async flag(slug: string, voterToken: string, ipHash: string, reason: FlagReason, now: string): Promise<FlagResult> {
    const project = this.projects.find((item) => item.slug === slug);
    if (!project || project.hidden) return { ok: false, reason: "missing" };
    const existing = this.flags.find(
      (flag) => flag.projectId === project.id && (flag.voterToken === voterToken || flag.ipHash === ipHash),
    );
    if (existing) return { ok: true, flags: project.flagCount, hidden: false, duplicate: true };
    this.flags.push({ projectId: project.id, voterToken, ipHash, reason, createdAt: now });
    const flags = this.flags.filter((flag) => flag.projectId === project.id).length;
    project.flagCount = flags;
    project.hidden = flags >= 3;
    project.updatedAt = now;
    return { ok: true, flags, hidden: project.hidden, duplicate: false };
  }

  async stats(): Promise<Stats> {
    const visible = new Set(this.projects.filter((project) => !project.hidden).map((project) => project.id));
    const tasks = this.tasks.filter((task) => visible.has(task.projectId));
    return {
      projects: visible.size,
      openTasks: tasks.filter((task) => task.status === "open").length,
      prsSubmitted: tasks.filter((task) => task.status === "pr_submitted").length,
      prsMerged: tasks.filter((task) => task.status === "merged").length,
      votes:
        this.projects.filter((project) => visible.has(project.id)).reduce((sum, project) => sum + project.seedVotes, 0) +
        this.votes.filter((vote) => visible.has(vote.projectId)).length,
    };
  }

  async leaderboard(): Promise<Contributor[]> {
    const credits = new Map<string, { merged: number; prs: number; claims: number }>();
    const bump = (handle: string | null) => {
      if (!handle) return { merged: 0, prs: 0, claims: 0 };
      const current = credits.get(handle) ?? { merged: 0, prs: 0, claims: 0 };
      credits.set(handle, current);
      return current;
    };
    const visible = new Set(this.projects.filter((project) => !project.hidden).map((project) => project.id));
    for (const task of this.tasks) {
      if (!visible.has(task.projectId)) continue;
      if (task.status === "merged") bump(task.prAuthor).merged += 1;
      else if (task.status === "pr_submitted") bump(task.prAuthor).prs += 1;
      else if (task.status === "claimed") bump(task.claimedBy).claims += 1;
    }
    return [...credits.entries()]
      .map(([handle, row]) => ({ handle, ...row, points: contributorPoints(row) }))
      .sort(
        (left, right) =>
          right.points - left.points ||
          right.merged - left.merged ||
          right.prs - left.prs ||
          compareText(left.handle, right.handle),
      );
  }

  async rateLimit(ipHash: string, action: string, windowStart: string, limit: number): Promise<boolean> {
    const key = `${ipHash}|${action}|${windowStart}`;
    const count = (this.limits.get(key) ?? 0) + 1;
    this.limits.set(key, count);
    return count <= limit;
  }

  private insertTask(projectId: number, task: NewTask, now: string): Task {
    const row: Task = {
      id: this.nextTaskId,
      projectId,
      title: task.title,
      acceptance: task.acceptance,
      status: "open",
      claimedBy: null,
      claimedAt: null,
      prUrl: null,
      prAuthor: null,
      createdAt: now,
      updatedAt: now,
    };
    this.nextTaskId += 1;
    this.tasks.push(row);
    return row;
  }

  private touch(projectId: number, now: string): void {
    const project = this.projects.find((item) => item.id === projectId);
    if (project) project.updatedAt = now;
  }

  private voteCount(project: ProjectRow): number {
    return project.seedVotes + this.votes.filter((vote) => vote.projectId === project.id).length;
  }

  private summarize(project: ProjectRow, voter: Voter): ProjectSummary {
    const tasks = this.tasks.filter((task) => task.projectId === project.id);
    const openTasks = tasks.filter((task) => task.status === "open").length;
    const claimedTasks = tasks.filter((task) => task.status === "claimed").length;
    const prsSubmitted = tasks.filter((task) => task.status === "pr_submitted").length;
    const prsMerged = tasks.filter((task) => task.status === "merged").length;
    return {
      ...project,
      votes: this.voteCount(project),
      openTasks,
      claimedTasks,
      prsSubmitted,
      prsMerged,
      taskCount: tasks.length,
      activity: prsMerged * 3 + prsSubmitted * 2 + claimedTasks,
      voted: voter.token
        ? this.votes.some((vote) => vote.projectId === project.id && vote.voterToken === voter.token)
        : false,
    };
  }

  private compare(left: ProjectSummary, right: ProjectSummary, sort: Sort): number {
    if (sort === "new") {
      return compareText(right.createdAt, left.createdAt) || compareText(left.slug, right.slug);
    }
    if (sort === "active") {
      return (
        right.activity - left.activity ||
        compareText(right.updatedAt, left.updatedAt) ||
        right.votes - left.votes ||
        compareText(left.slug, right.slug)
      );
    }
    if (sort === "open") {
      return (
        right.openTasks - left.openTasks ||
        right.votes - left.votes ||
        compareText(right.createdAt, left.createdAt) ||
        compareText(left.slug, right.slug)
      );
    }
    return right.votes - left.votes || compareText(right.createdAt, left.createdAt) || compareText(left.slug, right.slug);
  }
}
