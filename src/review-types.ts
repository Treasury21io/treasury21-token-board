export const SEVERITIES = ["critical", "high", "medium", "low", "informational"] as const;
export type Severity = (typeof SEVERITIES)[number];

export type CampaignStatus = "active" | "coming_soon";
export type RoundStatus = "disabled" | "scheduled" | "active" | "closed";
export type LeaseStatus = "active" | "expired" | "released" | "completed";
export type FindingKind = "finding" | "held";
export type ReviewStatus = "pending_review" | "accepted" | "rejected";
export type JudgeSource = "none" | "auto" | "admin";

export interface Area {
  slug: string;
  name: string;
}

export interface CampaignRecord {
  id: number;
  slug: string;
  title: string;
  summary: string;
  status: CampaignStatus;
  featured: boolean;
  sortOrder: number;
  areas: Area[];
  createdAt: string;
}

export interface RoundRecord {
  id: number;
  campaignId: number;
  name: string;
  status: RoundStatus;
  prizeNote: string | null;
  startsAt: string | null;
  endsAt: string | null;
}

export interface ReviewTaskRecord {
  id: number;
  publicCode: string;
  campaignId: number;
  area: string;
  title: string;
  brief: string;
  sources: string;
  createdAt: string;
}

export interface LeaseRecord {
  id: number;
  publicCode: string;
  taskId: number;
  githubLogin: string;
  githubUserId: string;
  claimedAt: string;
  expiresAt: string;
  releasedAt: string | null;
  status: LeaseStatus;
}

export interface FindingRecord {
  id: number;
  publicCode: string;
  campaignId: number;
  taskId: number;
  leaseId: number;
  githubLogin: string;
  githubUserId: string;
  kind: FindingKind;
  title: string;
  body: string;
  claimedSeverity: Severity | null;
  reviewStatus: ReviewStatus;
  judgedSeverity: Severity | null;
  judgeNote: string | null;
  judgeSource: JudgeSource;
  createdAt: string;
  reviewedAt: string | null;
}

export interface QuestionRecord {
  id: number;
  publicCode: string;
  campaignId: number;
  githubLogin: string;
  title: string;
  body: string;
  why: string | null;
  createdAt: string;
}

export interface SessionRecord {
  id: number;
  tokenHash: string;
  githubLogin: string;
  githubUserId: string;
  createdAt: string;
  expiresAt: string;
}

export interface ChallengeRecord {
  id: number;
  pollHash: string;
  nonce: string;
  login: string;
  status: "pending" | "done" | "expired";
  createdAt: string;
  expiresAt: string;
}

export interface SeedTask {
  area: string;
  title: string;
  brief: string;
  sources: string;
}

export interface SeedCampaign {
  slug: string;
  title: string;
  summary: string;
  status: CampaignStatus;
  featured: boolean;
  areas: Area[];
  tasks: SeedTask[];
}

export interface PublicRound {
  name: string;
  status: RoundStatus;
  prizeNote: string | null;
}

export interface PublicTask {
  code: string;
  area: string;
  areaName: string;
  title: string;
  brief: string;
  sources: string;
  status: "open" | "leased";
  leaseCode: string | null;
  leaseExpiresAt: string | null;
}

export interface PublicCampaign {
  slug: string;
  title: string;
  summary: string;
  status: CampaignStatus;
  featured: boolean;
  areas: Area[];
  round: PublicRound | null;
  openTasks: number;
  leasedTasks: number;
  acceptedFindings: number;
  heldChecks: number;
  pendingReview: number;
}

export interface CampaignDetail extends PublicCampaign {
  tasks: PublicTask[];
  questions: PublicQuestion[];
}

export interface PublicQuestion {
  code: string;
  login: string;
  title: string;
  body: string;
  why: string | null;
  createdAt: string;
}

export interface PublicFinding {
  code: string;
  campaignSlug: string;
  taskCode: string;
  taskTitle: string;
  area: string;
  areaName: string;
  kind: FindingKind;
  title: string;
  body: string;
  login: string;
  claimedSeverity: Severity | null;
  reviewStatus: ReviewStatus;
  judgedSeverity: Severity | null;
  judgeNote: string | null;
  judgeSource: JudgeSource;
  createdAt: string;
  reviewedAt: string | null;
  replay: Replay | null;
}

export interface Replay {
  taskCode: string;
  taskTitle: string;
  leaseCode: string;
  login: string;
  claimedAt: string;
  findingCode: string;
  filedAt: string;
  reviewStatus: ReviewStatus;
  severity: Severity | null;
  reviewedAt: string | null;
}

export interface SeverityCounts {
  critical: number;
  high: number;
  medium: number;
  low: number;
  informational: number;
}

export interface AreaTally {
  area: string;
  areaName: string;
  accepted: SeverityCounts;
}

export interface ResultsSnapshot {
  asOf: string;
  campaign: PublicCampaign;
  byArea: AreaTally[];
  latestAccepted: PublicFinding[];
  replay: Replay | null;
}

export interface SwarmSnapshot {
  asOf: string;
  acceptedFindings: number;
  heldChecks: number;
  pendingReview: number;
  openTasks: number;
  campaigns: ResultsSnapshot[];
}

export interface SessionPublic {
  login: string;
  githubUserId: string;
  expiresAt: string;
}

export interface LeasePublic {
  code: string;
  taskCode: string;
  login: string;
  claimedAt: string;
  expiresAt: string;
}

export type ClaimLeaseResult =
  | { ok: true; lease: LeasePublic }
  | { ok: false; reason: "missing" | "inactive" | "leased" | "busy"; leaseCode?: string; error: string };

export type ReleaseResult = { ok: true } | { ok: false; reason: "missing" | "forbidden"; error: string };

export type FileInput = {
  taskCode: string;
  login: string;
  githubUserId: string;
  kind: FindingKind;
  title: string;
  body: string;
  severity: Severity | null;
  judgement: { verdict: "accept" | "reject"; severity: Severity | null; note: string } | null;
  now: string;
};

export type FileResult =
  | { ok: true; finding: PublicFinding }
  | { ok: false; reason: "missing" | "no_lease" | "forbidden" | "expired" | "duplicate" | "bad"; error: string };

export type ReviewInput = {
  findingCode: string;
  verdict: "accept" | "reject";
  severity: Severity | null;
  note: string;
  now: string;
};

export type ReviewUpdate =
  | { ok: true; finding: PublicFinding }
  | { ok: false; reason: "missing" | "conflict" | "bad"; error: string };

export type AskInput = {
  slug: string;
  login: string;
  title: string;
  body: string;
  why: string | null;
  now: string;
};

export type AskResult =
  | { ok: true; question: PublicQuestion }
  | { ok: false; reason: "missing" | "bad"; error: string };

export type AuthStart = { nonce: string; pollToken: string; expiresAt: string };

export type AuthComplete =
  | { ok: true; token: string; login: string; expiresAt: string }
  | { ok: false; error: string };

export function isSeverity(value: string): value is Severity {
  return (SEVERITIES as readonly string[]).includes(value);
}

export function emptySeverityCounts(): SeverityCounts {
  return { critical: 0, high: 0, medium: 0, low: 0, informational: 0 };
}

export function publicCode(prefix: "TASK" | "LSE" | "FND" | "ASK", id: number): string {
  return `${prefix}-${String(id).padStart(6, "0")}`;
}

export function parsePublicCode(prefix: "TASK" | "LSE" | "FND" | "ASK", value: string): number | null {
  if (!new RegExp(`^${prefix}-\\d{6}$`).test(value)) return null;
  const id = Number(value.slice(prefix.length + 1));
  if (!Number.isInteger(id) || id <= 0) return null;
  return id;
}

export const LEASE_MS = 4 * 60 * 60 * 1000;
export const SESSION_MS = 12 * 60 * 60 * 1000;
export const CHALLENGE_MS = 20 * 60 * 1000;

export function addMs(iso: string, ms: number): string {
  return new Date(new Date(iso).getTime() + ms).toISOString();
}

export function leaseIsOpen(lease: LeaseRecord, now: string): boolean {
  return lease.status === "active" && lease.expiresAt > now;
}
