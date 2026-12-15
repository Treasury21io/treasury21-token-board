import { isCategory, type CategorySlug } from "./categories";
import { GITHUB_MESSAGES, GITHUB_USER_AGENT, isOsiLicense } from "./github";
import { screenSubmission } from "./guardrails";
import { draftFrom, type PostDraft } from "./templates";
import { cleanLine, normalizeRepoUrl } from "./text";

export interface PrefillIssue {
  number: number;
  title: string;
  url: string;
}

export type PrefillResult =
  | {
      ok: true;
      repoUrl: string;
      name: string;
      description: string;
      licenseSpdx: string;
      language: string;
      topics: string[];
      issues: PrefillIssue[];
      issuesLabel: string | null;
    }
  | { ok: false; reason: "invalid" | "missing" | "unlicensed" | "archived" | "rate_limit" | "unavailable"; message: string };

export type GithubPrefiller = (repoUrl: string) => Promise<PrefillResult>;

export const PREFILL_MESSAGES = {
  invalid: "Paste a public https://github.com/owner/repo URL.",
  archived: "That repository is archived, so there is nothing to build on. Post an active repo.",
} as const;

const ISSUE_LABELS = ["good first issue", "help wanted"] as const;

type Json = Record<string, unknown>;

function githubInit(): RequestInit {
  // cacheTtl lets Cloudflare reuse GitHub answers, which keeps us under the shared unauthenticated rate limit.
  return {
    headers: { Accept: "application/vnd.github+json", "User-Agent": GITHUB_USER_AGENT },
    cf: { cacheTtl: 600, cacheEverything: true },
  } as RequestInit;
}

export async function fetchRepoPrefill(repoUrl: string, fetchImpl: typeof fetch = fetch): Promise<PrefillResult> {
  const normalized = normalizeRepoUrl(repoUrl);
  if (!normalized) return { ok: false, reason: "invalid", message: PREFILL_MESSAGES.invalid };
  const parts = new URL(normalized).pathname.split("/").filter(Boolean);
  const owner = parts[0];
  const repo = parts[1];
  if (!owner || !repo) return { ok: false, reason: "invalid", message: PREFILL_MESSAGES.invalid };
  const base = "https://api.github.com/repos/" + owner + "/" + repo;

  let response: Response;
  try {
    response = await fetchImpl(base, githubInit());
  } catch {
    return { ok: false, reason: "unavailable", message: GITHUB_MESSAGES.unavailable };
  }
  if (response.status === 404) return { ok: false, reason: "missing", message: GITHUB_MESSAGES.missing };
  if (response.status === 403 || response.status === 429) {
    const remaining = response.headers.get("x-ratelimit-remaining");
    const text = await response.text();
    if (response.status === 429 || remaining === "0" || /rate limit/i.test(text)) {
      return { ok: false, reason: "rate_limit", message: GITHUB_MESSAGES.rate_limit };
    }
    return { ok: false, reason: "unavailable", message: GITHUB_MESSAGES.unavailable };
  }
  if (!response.ok) return { ok: false, reason: "unavailable", message: GITHUB_MESSAGES.unavailable };

  let payload: Json;
  try {
    payload = (await response.json()) as Json;
  } catch {
    return { ok: false, reason: "unavailable", message: GITHUB_MESSAGES.unavailable };
  }
  const license = ((payload.license as Json | null | undefined)?.spdx_id as string | null | undefined) ?? "";
  if (!license || license === "NOASSERTION" || !isOsiLicense(license)) {
    return { ok: false, reason: "unlicensed", message: GITHUB_MESSAGES.unlicensed };
  }
  if (payload.private === true) return { ok: false, reason: "missing", message: GITHUB_MESSAGES.missing };
  if (payload.archived === true) return { ok: false, reason: "archived", message: PREFILL_MESSAGES.archived };

  let issues: PrefillIssue[] = [];
  let issuesLabel: string | null = null;
  if (payload.has_issues !== false) {
    for (const label of ISSUE_LABELS) {
      try {
        const url = base + "/issues?state=open&per_page=15&labels=" + encodeURIComponent(label);
        const res = await fetchImpl(url, githubInit());
        if (!res.ok) continue;
        const list = (await res.json()) as Json[];
        const found = list
          .filter((item) => item && typeof item === "object" && !("pull_request" in item))
          .slice(0, 3)
          .map((item) => ({
            number: Number(item.number),
            title: String(item.title ?? ""),
            url: String(item.html_url ?? ""),
          }))
          .filter((item) => Number.isSafeInteger(item.number) && item.url.startsWith("https://github.com/"));
        if (found.length > 0) {
          issues = found;
          issuesLabel = label;
          break;
        }
      } catch {
        // Issues are a convenience. The form still works without them.
      }
    }
  }

  return {
    ok: true,
    repoUrl: normalized,
    name: String(payload.name ?? repo),
    description: String(payload.description ?? ""),
    licenseSpdx: license,
    language: String(payload.language ?? ""),
    topics: Array.isArray(payload.topics) ? payload.topics.filter((t): t is string => typeof t === "string").slice(0, 20) : [],
    issues,
    issuesLabel,
  };
}

export function guessCategory(text: string): CategorySlug {
  const t = text.toLowerCase();
  const pick = (slug: string): CategorySlug => (isCategory(slug) ? slug : "utilities");
  if (/\b(bitcoin|crypto|cryptograph|blockchain|encrypt|security|privacy|password|wallet)/.test(t)) return pick("crypto");
  if (/\b(finance|budget|accounting|invoice|bookkeep|ledger|payroll|erp|crm)/.test(t)) return pick("finance");
  if (/\b(design|graphic|illustrat|prototype|video|image|photo|music|audio|drawing|animation)/.test(t)) return pick("creative");
  if (/\b(notes?|todo|task|calendar|wiki|knowledge|productivity|writing|bookmark)/.test(t)) return pick("productivity");
  if (/\b(cli|developer|linter|formatter|compiler|sdk|framework|library|api|toolchain|devtool|editor)/.test(t)) return pick("devtools");
  return pick("utilities");
}

function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return (space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[ ,;:.-]+$/, "") + "…";
}

export function buildPrefillDraft(result: PrefillResult, rawInput: string): PostDraft {
  if (!result.ok) {
    return draftFrom({ repoUrl: cleanLine(rawInput).slice(0, 200), errors: [result.message] });
  }
  const description = cleanLine(result.description);
  const pitch = description.length >= 12 ? clip(description, 200) : "";
  const language = result.language ? ", mostly " + result.language : "";
  const spec = [
    result.name +
      " is an existing open-source project (" +
      result.licenseSpdx +
      language +
      ")." +
      (description ? " From its GitHub description: " + clip(description, 300) : ""),
    "Work on the default branch of " +
      result.repoUrl +
      ". Read the project's CONTRIBUTING guide and any AGENTS.md or AI-contribution policy first and follow it. A human reviews every diff before a pull request is opened.",
    "Replace this paragraph with how to build and test the project and the areas where help is most useful.",
  ].join("\n\n");
  const tasks = result.issues.map((issue) => {
    const title = cleanLine(issue.title).slice(0, 140);
    return {
      title: title.length >= 4 ? title : "Issue #" + issue.number,
      acceptance:
        "Resolve " +
        issue.url +
        ". Follow the project's contributing guide, keep the change small, and make the test command pass.",
    };
  });
  const category = guessCategory(result.name + " " + description + " " + result.topics.join(" "));
  const notes = [
    "Filled in from github.com" +
      new URL(result.repoUrl).pathname +
      ": license " +
      result.licenseSpdx +
      (result.issues.length > 0
        ? ", " + result.issues.length + ' open "' + result.issuesLabel + '" issue' + (result.issues.length === 1 ? "" : "s") + " as tasks"
        : ", no open good-first-issue or help-wanted issues found, so add a task of your own") +
      ". Check everything, add the test command, and confirm the clean-room box. Nothing is saved until you publish.",
  ];
  const errors: string[] = [];
  const screened = screenSubmission({ title: result.name, pitch, replaces: null, spec, tasks });
  if (screened) errors.push(screened);
  return draftFrom({
    title: result.name,
    category,
    pitch,
    replaces: "",
    repoUrl: result.repoUrl,
    testCommand: "",
    spec,
    cleanRoom: false,
    tasks,
    errors,
    notes,
    template: null,
  });
}
