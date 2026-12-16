import type { TrafficSummary } from "./analytics";
import type { CategorySlug } from "./categories";
import type { ReviewService } from "./review-service";

export type TaskStatus = "open" | "claimed" | "pr_submitted" | "merged";

export type Sort = "top" | "new" | "active" | "open";

export interface Task {
  id: number;
  projectId: number;
  title: string;
  acceptance: string;
  status: TaskStatus;
  claimedBy: string | null;
  claimedAt: string | null;
  prUrl: string | null;
  prAuthor: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectSummary {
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
  votes: number;
  openTasks: number;
  claimedTasks: number;
  prsSubmitted: number;
  prsMerged: number;
  taskCount: number;
  activity: number;
  voted: boolean;
  licenseSpdx: string | null;
  hidden: boolean;
  flagCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface NewTask {
  title: string;
  acceptance: string;
}

export interface NewProject {
  slug: string;
  title: string;
  category: CategorySlug;
  pitch: string;
  replaces: string | null;
  repoUrl: string;
  testCommand: string;
  spec: string;
  licenseSpdx: string | null;
  tasks: NewTask[];
}

export interface ListQuery {
  q?: string;
  category?: string;
  sort?: Sort;
}

export interface Voter {
  token: string | null;
  ipHash: string;
}

export interface Stats {
  projects: number;
  openTasks: number;
  prsSubmitted: number;
  prsMerged: number;
  votes: number;
}

export interface Contributor {
  handle: string;
  merged: number;
  prs: number;
  claims: number;
  points: number;
}

export type VoteResult =
  | { ok: true; votes: number; voted: boolean }
  | { ok: false; reason: "missing" }
  | { ok: false; reason: "ip_taken"; votes: number };

export type TaskResult = "ok" | "missing" | "conflict" | "forbidden" | "full";

export type FlagResult =
  | { ok: true; flags: number; hidden: boolean; duplicate: boolean }
  | { ok: false; reason: "missing" };

export interface Storage {
  readonly reviews: ReviewService;
  ping(): Promise<void>;
  slugTaken(slug: string): Promise<boolean>;
  listProjects(query: ListQuery, voter: Voter): Promise<ProjectSummary[]>;
  getProject(slug: string, voter: Voter): Promise<{ project: ProjectSummary; tasks: Task[] } | null>;
  createProject(input: NewProject, now: string): Promise<ProjectSummary>;
  addTask(slug: string, task: NewTask, now: string): Promise<Task | "missing" | "full">;
  getTask(id: number): Promise<{ task: Task; project: ProjectSummary } | null>;
  claimTask(id: number, handle: string, now: string): Promise<Exclude<TaskResult, "forbidden" | "full">>;
  submitPr(id: number, handle: string, prUrl: string, now: string): Promise<Exclude<TaskResult, "forbidden" | "full">>;
  markMerged(id: number, handle: string, now: string): Promise<Exclude<TaskResult, "full">>;
  vote(slug: string, voterToken: string, ipHash: string, now: string): Promise<VoteResult>;
  flag(
    slug: string,
    voterToken: string,
    ipHash: string,
    reason: "copyright_ip" | "malware_spam" | "broken_repo",
    now: string,
  ): Promise<FlagResult>;
  stats(): Promise<Stats>;
  leaderboard(): Promise<Contributor[]>;
  rateLimit(ipHash: string, action: string, windowStart: string, limit: number): Promise<boolean>;
  recordView(day: string, path: string, kind: "human" | "bot", referrer: string): Promise<void>;
  trafficSummary(sinceDay: string): Promise<TrafficSummary>;
}
