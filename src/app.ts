import { Hono, type Context } from "hono";
import { isCategory } from "./categories";
import { categoryName } from "./categories";
import { badgeHtml, badgeMarkdown, badgeSvg } from "./badge";
import { D1Storage } from "./d1-storage";
import { verifyGithubRepo, type GithubVerifier } from "./github";
import { isFlagReason, screenSubmission } from "./guardrails";
import { renderLeaderboard, renderNotFound, renderPost, renderProject } from "./html";
import { lookupGist } from "./github-identity";
import type { JudgeConfig } from "./judge";
import { judgeConfigFrom, registerReviewRoutes, swarmHome, swarmProtocolText } from "./review-routes";
import type { GistOwner } from "./review-service";
import { buildPrefillDraft, fetchRepoPrefill, type GithubPrefiller } from "./prefill";
import { clientIp, isUuid, readCookie, sameOrigin, sha256, siteOrigin, voterCookie } from "./http";
import { NOTICES, type NoticeCode, noticeText } from "./notices";
import { agentPrompt, boardProtocol, projectProtocol } from "./protocol";
import type { SqlDatabase } from "./sql";
import { draftForTemplate, draftFrom, isTemplate } from "./templates";
import { escapeHtml, isSlug, normalizeHandle, normalizePrUrl, slugify } from "./text";
import type { ListQuery, ProjectSummary, Sort, Storage, Voter } from "./types";
import { validateProject, validateTask } from "./validate";

export type AppEnv = {
  Bindings: {
    DB?: SqlDatabase;
    SITE_URL?: string;
    IP_HASH_PEPPER?: string;
    ADMIN_TOKEN?: string;
    JUDGE_API_KEY?: string;
    JUDGE_API_URL?: string;
    JUDGE_MODEL?: string;
    GITHUB_TOKEN?: string;
  };
  Variables: {
    storage: Storage;
    now: () => Date;
    siteUrl: string;
    pepper: string;
    github: GithubVerifier;
    prefill: GithubPrefiller;
    adminToken: string;
    judgeConfig: JudgeConfig;
    gistLookup: (gistId: string) => Promise<GistOwner | null>;
  };
};

export interface AppOverrides {
  storage?: Storage;
  now?: () => Date;
  siteUrl?: string;
  pepper?: string;
  github?: GithubVerifier;
  prefill?: GithubPrefiller;
  adminToken?: string;
  judge?: JudgeConfig;
  gistLookup?: (gistId: string) => Promise<GistOwner | null>;
}

const LIMITS = {
  project: 5,
  task: 20,
  claim: 40,
  pr: 40,
  merge: 40,
  vote: 80,
  flag: 30,
  prefill: 30,
} as const;

const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
  "Content-Security-Policy":
    "default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
  "Permissions-Policy": "interest-cohort=()",
  "Cache-Control": "no-store",
};

function wantsJson(c: Context<AppEnv>): boolean {
  const accept = c.req.header("accept") ?? "";
  const type = c.req.header("content-type") ?? "";
  return accept.includes("application/json") || type.includes("application/json");
}

function str(body: Record<string, unknown>, key: string): string {
  const value = body[key];
  return typeof value === "string" ? value : "";
}

function flag(body: Record<string, unknown>, key: string): boolean {
  const value = body[key];
  return value === true || value === "yes" || value === "on" || value === "1";
}

function tasksFrom(body: Record<string, unknown>): { title: string; acceptance: string }[] {
  if (Array.isArray(body.tasks)) {
    return body.tasks.slice(0, 6).map((task) => {
      if (!task || typeof task !== "object") return { title: "", acceptance: "" };
      const record = task as Record<string, unknown>;
      return {
        title: typeof record.title === "string" ? record.title : "",
        acceptance: typeof record.acceptance === "string" ? record.acceptance : "",
      };
    });
  }
  return [1, 2, 3, 4, 5].map((index) => ({
    title: str(body, `task_title_${index}`),
    acceptance: str(body, `task_acceptance_${index}`),
  }));
}

async function readBody(c: Context<AppEnv>): Promise<Record<string, unknown> | null> {
  const type = c.req.header("content-type") ?? "";
  try {
    if (type.includes("application/json")) {
      const data: unknown = await c.req.json();
      if (!data || typeof data !== "object" || Array.isArray(data)) return {};
      return data as Record<string, unknown>;
    }
    const form = await c.req.parseBody();
    const body: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(form)) {
      if (typeof value === "string") body[key] = value;
    }
    return body;
  } catch {
    return null;
  }
}

async function identify(c: Context<AppEnv>): Promise<Voter> {
  const ipHash = await sha256(`${c.get("pepper")}:${clientIp(c.req.raw)}`);
  const raw = readCookie(c.req.header("cookie"), "t21_voter");
  return { token: raw && isUuid(raw) ? raw : null, ipHash };
}

function nowIso(c: Context<AppEnv>): string {
  return c.get("now")().toISOString();
}

async function allow(c: Context<AppEnv>, action: string, limit: number): Promise<boolean> {
  const identity = await identify(c);
  const windowStart = c.get("now")().toISOString().slice(0, 13);
  return c.get("storage").rateLimit(identity.ipHash, action, windowStart, limit);
}

function parseSort(value: string | undefined): Sort {
  if (value === "new" || value === "active" || value === "open" || value === "top") return value;
  return "top";
}

function listQuery(c: Context<AppEnv>): { query: ListQuery; q: string; category: string; sort: Sort } {
  const sort = parseSort(c.req.query("sort"));
  const rawCategory = c.req.query("category") ?? "";
  const category = isCategory(rawCategory) ? rawCategory : "";
  const q = (c.req.query("q") ?? "").trim().slice(0, 80);
  return { query: { sort, category, q }, q, category, sort };
}

function publicProject(project: ProjectSummary, siteUrl: string) {
  return {
    slug: project.slug,
    title: project.title,
    category: project.category,
    categoryName: categoryName(project.category),
    pitch: project.pitch,
    replaces: project.replaces,
    repoUrl: project.repoUrl,
    testCommand: project.testCommand,
    votes: project.votes,
    openTasks: project.openTasks,
    claimedTasks: project.claimedTasks,
    prsSubmitted: project.prsSubmitted,
    prsMerged: project.prsMerged,
    taskCount: project.taskCount,
    isStarter: project.isStarter,
    licenseSpdx: project.licenseSpdx,
    voted: project.voted,
    createdAt: project.createdAt,
    protocolUrl: `${siteUrl}/protocol/${project.slug}.txt`,
    url: `${siteUrl}/project/${project.slug}`,
  };
}

function publicTask(task: { id: number; title: string; acceptance: string; status: string; claimedBy: string | null; prUrl: string | null; prAuthor: string | null }) {
  return {
    id: task.id,
    title: task.title,
    acceptance: task.acceptance,
    status: task.status,
    claimedBy: task.claimedBy,
    prUrl: task.prUrl,
    prAuthor: task.prAuthor,
  };
}

async function allocateSlug(storage: Storage, title: string): Promise<string | null> {
  const base = slugify(title);
  for (let index = 1; index <= 25; index += 1) {
    const slug = index === 1 ? base : `${base}-${index}`;
    if (isSlug(slug) && !(await storage.slugTaken(slug))) return slug;
  }
  return null;
}

function taskId(value: string): number | null {
  if (!/^\d{1,12}$/.test(value)) return null;
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  return id;
}

function safeBack(c: Context<AppEnv>, fallback: string): string {
  const referer = c.req.header("referer");
  if (!referer) return fallback;
  try {
    const url = new URL(referer);
    if (url.origin !== new URL(c.req.url).origin) return fallback;
    url.searchParams.delete("notice");
    url.searchParams.delete("new");
    const search = url.searchParams.toString();
    return `${url.pathname}${search ? `?${search}` : ""}`;
  } catch {
    return fallback;
  }
}

function withNotice(path: string, notice: NoticeCode): string {
  const url = new URL(path, "https://treasury21.co");
  url.searchParams.set("notice", notice);
  return `${url.pathname}${url.search}`;
}

function honeypotTripped(body: Record<string, unknown>): boolean {
  const value = body.company_url;
  return typeof value === "string" && value.trim() !== "";
}

export function createApp(overrides: AppOverrides = {}) {
  const app = new Hono<AppEnv>();

  app.use("*", async (c, next) => {
    for (const [key, value] of Object.entries(SECURITY_HEADERS)) c.header(key, value);
    if (c.req.method === "POST" && !sameOrigin(c.req.raw)) {
      return c.text("Cross-origin submissions are blocked.", 403);
    }
    const length = Number(c.req.header("content-length") ?? "0");
    if (Number.isFinite(length) && length > 100_000) return c.text("Submission is too large.", 413);
    if (overrides.storage) c.set("storage", overrides.storage);
    else if (!c.env?.DB) return c.text("D1 database binding DB is not configured.", 500);
    else c.set("storage", new D1Storage(c.env.DB));
    c.set("now", overrides.now ?? (() => new Date()));
    c.set("siteUrl", siteOrigin(overrides.siteUrl ?? c.env?.SITE_URL, c.req.raw));
    c.set("pepper", overrides.pepper ?? c.env?.IP_HASH_PEPPER ?? "treasury21-board-v1");
    c.set("github", overrides.github ?? verifyGithubRepo);
    c.set("prefill", overrides.prefill ?? fetchRepoPrefill);
    c.set("adminToken", overrides.adminToken ?? c.env?.ADMIN_TOKEN ?? "");
    c.set("judgeConfig", judgeConfigFrom(c.env, overrides.judge));
    const githubToken = c.env?.GITHUB_TOKEN;
    c.set("gistLookup", overrides.gistLookup ?? ((gistId: string) => lookupGist(gistId, githubToken)));
    await next();
    if (!c.res.headers.get("Cache-Control") || c.res.headers.get("Cache-Control") === "no-store") {
      const path = new URL(c.req.url).pathname;
      if (path.startsWith("/badge/")) c.header("Cache-Control", "public, max-age=3600");
    }
  });

  app.get("/health", async (c) => {
    await c.get("storage").ping();
    return c.json({ ok: true });
  });

  app.get("/", async (c) => {
    const q = c.req.query("q");
    const category = c.req.query("category");
    const sort = c.req.query("sort");
    const notice = c.req.query("notice");
    if (q || category || sort || notice) {
      const target = new URL(c.req.url);
      target.pathname = "/board";
      return c.redirect(`${target.pathname}${target.search}`, 302);
    }
    return swarmHome(c);
  });

  app.get("/leaderboard", async (c) => {
    const { storage, siteUrl } = bag(c);
    const [stats, contributors] = await Promise.all([storage.stats(), storage.leaderboard()]);
    return c.html(renderLeaderboard({ siteUrl, stats, contributors }));
  });

  app.get("/post", async (c) => {
    const repo = (c.req.query("repo") ?? "").trim().slice(0, 300);
    if (repo) {
      if (!(await allow(c, "prefill", LIMITS.prefill))) {
        const draft = draftFrom({ repoUrl: repo, errors: [NOTICES.rate] });
        return c.html(renderPost({ siteUrl: c.get("siteUrl"), draft, repoInput: repo }), 429);
      }
      const result = await c.get("prefill")(repo);
      const draft = buildPrefillDraft(result, repo);
      if (result.ok) {
        const listed = (await c.get("storage").listProjects({ sort: "new" }, { token: null, ipHash: "" })).find(
          (project) => project.repoUrl.toLowerCase() === result.repoUrl.toLowerCase(),
        );
        if (listed) {
          draft.errors.unshift(
            "That repo is already listed: " + c.get("siteUrl") + "/project/" + listed.slug + ". Open that page to promote it or add a task.",
          );
        }
      }
      return c.html(renderPost({ siteUrl: c.get("siteUrl"), draft, repoInput: repo }), result.ok ? 200 : result.reason === "rate_limit" || result.reason === "unavailable" ? 503 : 200);
    }
    const template = c.req.query("template");
    const draft = draftForTemplate(isTemplate(template) ? template : null, c.req.query("category"));
    return c.html(renderPost({ siteUrl: c.get("siteUrl"), draft }));
  });

  app.get("/sitemap.xml", async (c) => {
    const siteUrl = c.get("siteUrl");
    const projects = await c.get("storage").listProjects({ sort: "new" }, { token: null, ipHash: "" });
    const campaigns = await c.get("storage").reviews.listCampaigns(c.get("now")().toISOString());
    const paths = [
      "/",
      "/board",
      "/post",
      "/leaderboard",
      "/ask.txt",
      "/results.txt",
      ...campaigns.flatMap((campaign) => [`/c/${campaign.slug}`, `/c/${campaign.slug}/results`]),
      ...projects.map((project) => "/project/" + project.slug),
    ];
    const xml =
      '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      paths.map((path) => "  <url><loc>" + escapeHtml(siteUrl + path) + "</loc></url>").join("\n") +
      "\n</urlset>\n";
    c.header("Content-Type", "application/xml; charset=utf-8");
    return c.body(xml);
  });

  app.get("/api/traffic", async (c) => {
    const requested = Number(c.req.query("days") ?? "14");
    const days = Number.isInteger(requested) && requested >= 1 && requested <= 90 ? requested : 14;
    const since = new Date(c.get("now")().getTime() - (days - 1) * 86_400_000).toISOString().slice(0, 10);
    return c.json(await c.get("storage").trafficSummary(since));
  });

  app.get("/badge/:file", async (c) => {
    const file = c.req.param("file") ?? "";
    const slug = file.endsWith(".svg") ? file.slice(0, -4) : file;
    if (!isSlug(slug)) return c.text("Not found\n", 404);
    const loaded = await c.get("storage").getProject(slug, { token: null, ipHash: "" });
    if (!loaded) return c.text("Not found\n", 404);
    c.header("Content-Type", "image/svg+xml; charset=utf-8");
    c.header("Cache-Control", "public, max-age=3600");
    return c.body(badgeSvg());
  });

  app.get("/project/:slug", async (c) => {
    const slug = c.req.param("slug");
    if (!isSlug(slug)) return c.html(renderNotFound(c.get("siteUrl")), 404);
    const loaded = await c.get("storage").getProject(slug, await identify(c));
    if (!loaded) return c.html(renderNotFound(c.get("siteUrl")), 404);
    return c.html(
      renderProject({
        siteUrl: c.get("siteUrl"),
        project: loaded.project,
        tasks: loaded.tasks,
        notice: c.req.query("notice"),
        isNew: c.req.query("new") === "1",
      }),
    );
  });

  app.get("/protocol.txt", async (c) => {
    return c.text(await swarmProtocolText(c));
  });

  app.get("/board/protocol.txt", async (c) => {
    const projects = await c.get("storage").listProjects({ sort: "top" }, { token: null, ipHash: "" });
    return c.text(boardProtocol(c.get("siteUrl"), projects));
  });

  app.get("/protocol/:file", async (c) => {
    const file = c.req.param("file");
    if (!file.endsWith(".txt")) return c.text("No such project protocol.\n", 404);
    const slug = file.slice(0, -4);
    if (!isSlug(slug)) return c.text("No such project protocol.\n", 404);
    const loaded = await c.get("storage").getProject(slug, { token: null, ipHash: "" });
    if (!loaded) return c.text("No such project protocol.\n", 404);
    return c.text(projectProtocol(c.get("siteUrl"), loaded.project, loaded.tasks));
  });

  app.get("/api/stats", async (c) => {
    const stats = await c.get("storage").stats();
    return c.json({
      ...stats,
      prsLogged: stats.prsSubmitted + stats.prsMerged,
    });
  });

  app.get("/api/leaderboard", async (c) => {
    return c.json({ contributors: await c.get("storage").leaderboard() });
  });

  app.get("/api/projects", async (c) => {
    const { query, sort } = listQuery(c);
    const projects = await c.get("storage").listProjects(query, await identify(c));
    return c.json({
      sort,
      projects: projects.map((project) => publicProject(project, c.get("siteUrl"))),
    });
  });

  app.get("/api/projects/:slug", async (c) => {
    const slug = c.req.param("slug");
    if (!isSlug(slug)) return c.json({ ok: false, error: "Not found." }, 404);
    const loaded = await c.get("storage").getProject(slug, await identify(c));
    if (!loaded) return c.json({ ok: false, error: "Not found." }, 404);
    return c.json({
      ok: true,
      project: {
        ...publicProject(loaded.project, c.get("siteUrl")),
        spec: loaded.project.spec,
        prompt: agentPrompt(c.get("siteUrl"), loaded.project.slug),
      },
      tasks: loaded.tasks.map((task) => publicTask(task)),
    });
  });

  app.post("/projects", (c) => createListing(c));
  app.post("/api/projects", (c) => createListing(c));

  app.post("/projects/:slug/tasks", async (c) => {
    const slug = c.req.param("slug");
    if (!isSlug(slug)) return c.json({ ok: false, error: "Not found." }, 404);
    const body = await readBody(c);
    if (!body) return taskError(c, slug, "bad-task", 400);
    if (!(await allow(c, "task", LIMITS.task))) return taskError(c, slug, "rate", 429);
    const parsed = validateTask({
      title: str(body, "title"),
      acceptance: str(body, "acceptance"),
    });
    if (!parsed.ok) return taskError(c, slug, "bad-task", 400);
    const result = await c.get("storage").addTask(slug, parsed.value, nowIso(c));
    if (result === "missing") return taskError(c, slug, "missing", 404);
    if (result === "full") return taskError(c, slug, "full", 400);
    if (wantsJson(c)) return c.json({ ok: true, task: publicTask(result) }, 201);
    return c.redirect(withNotice(`/project/${slug}`, "task-added"), 303);
  });

  app.post("/tasks/:id/claim", async (c) => handleTaskPost(c, "claim"));
  app.post("/tasks/:id/pr", async (c) => handleTaskPost(c, "pr"));
  app.post("/tasks/:id/merge", async (c) => handleTaskPost(c, "merge"));

  app.post("/api/projects/:slug/flag", async (c) => {
    const slug = c.req.param("slug") ?? "";
    if (!isSlug(slug)) return c.json({ ok: false, error: "Not found." }, 404);
    const body = (await readBody(c)) ?? {};
    const reason = str(body, "reason");
    if (!isFlagReason(reason)) {
      if (wantsJson(c)) return c.json({ ok: false, errors: [NOTICES["bad-reason"]] }, 400);
      return c.redirect(withNotice(`/project/${slug}`, "bad-reason"), 303);
    }
    if (!(await allow(c, "flag", LIMITS.flag))) {
      if (wantsJson(c)) return c.json({ ok: false, errors: [NOTICES.rate] }, 429);
      return c.redirect(withNotice(`/project/${slug}`, "rate"), 303);
    }
    const identity = await identify(c);
    const token = identity.token ?? crypto.randomUUID();
    const result = await c.get("storage").flag(slug, token, identity.ipHash, reason, nowIso(c));
    c.header("Set-Cookie", voterCookie(token, new URL(c.req.url).protocol === "https:"));
    if (!result.ok) {
      if (wantsJson(c)) return c.json({ ok: false, error: "Not found." }, 404);
      return c.html(renderNotFound(c.get("siteUrl")), 404);
    }
    if (wantsJson(c)) {
      return c.json({
        ok: true,
        slug,
        flags: result.flags,
        hidden: result.hidden,
        duplicate: result.duplicate,
      });
    }
    if (result.hidden) return c.redirect("/board?notice=flag-hidden", 303);
    return c.redirect(withNotice(`/project/${slug}`, result.duplicate ? "flag-duplicate" : "flagged"), 303);
  });

  app.post("/api/projects/:slug/vote", async (c) => {
    const slug = c.req.param("slug");
    if (!isSlug(slug)) return voteResponse(c, slug, { ok: false, reason: "missing" }, null);
    if (!(await allow(c, "vote", LIMITS.vote))) {
      if (wantsJson(c)) return c.json({ ok: false, error: NOTICES.rate }, 429);
      return c.redirect(withNotice(safeBack(c, `/project/${slug}`), "rate"), 303);
    }
    const identity = await identify(c);
    const token = identity.token ?? crypto.randomUUID();
    const result = await c.get("storage").vote(slug, token, identity.ipHash, nowIso(c));
    c.header("Set-Cookie", voterCookie(token, new URL(c.req.url).protocol === "https:"));
    return voteResponse(c, slug, result, token);
  });

  registerReviewRoutes(app);

  app.notFound((c) => {
    if (c.req.path.startsWith("/api/")) return c.json({ ok: false, error: "Not found." }, 404);
    return c.html(renderNotFound(c.get("siteUrl")), 404);
  });

  app.onError((error, c) => {
    console.log(
      JSON.stringify({
        level: "error",
        path: c.req.path,
        message: error instanceof Error ? error.message : "unknown",
      }),
    );
    return c.text("Something broke on the board. Try again.", 500);
  });

  return app;

  async function handleTaskPost(c: Context<AppEnv>, action: "claim" | "pr" | "merge") {
    const id = taskId(c.req.param("id") ?? "");
    if (!id) return c.json({ ok: false, error: "Not found." }, 404);
    const loaded = await c.get("storage").getTask(id);
    if (!loaded) return taskError(c, "", "missing", 404);
    const slug = loaded.project.slug;
    const body = (await readBody(c)) ?? {};
    const handle = normalizeHandle(str(body, "github_handle") || str(body, "githubHandle"));
    if (!handle) return taskError(c, slug, "bad-handle", 400);
    if (!(await allow(c, action, LIMITS[action]))) return taskError(c, slug, "rate", 429);
    const now = nowIso(c);
    if (action === "claim") {
      const result = await c.get("storage").claimTask(id, handle, now);
      if (result !== "ok") return taskError(c, slug, result === "missing" ? "missing" : "conflict", result === "missing" ? 404 : 409);
      return taskOk(c, slug, "claimed");
    }
    if (action === "pr") {
      const prUrl = normalizePrUrl(str(body, "pr_url") || str(body, "prUrl"), loaded.project.repoUrl);
      if (!prUrl) return taskError(c, slug, "bad-pr", 400);
      const result = await c.get("storage").submitPr(id, handle, prUrl, now);
      if (result !== "ok") return taskError(c, slug, result === "missing" ? "missing" : "conflict", result === "missing" ? 404 : 409);
      return taskOk(c, slug, "pr");
    }
    const result = await c.get("storage").markMerged(id, handle, now);
    if (result === "forbidden") return taskError(c, slug, "forbidden", 403);
    if (result !== "ok") return taskError(c, slug, result === "missing" ? "missing" : "conflict", result === "missing" ? 404 : 409);
    return taskOk(c, slug, "merged");
  }
}

function bag(c: Context<AppEnv>) {
  return { storage: c.get("storage"), siteUrl: c.get("siteUrl") };
}

async function createListing(c: Context<AppEnv>) {
  const body = await readBody(c);
  if (!body) return submissionError(c, ["Could not read that submission."], 400);
  if (honeypotTripped(body)) {
    if (wantsJson(c)) return c.json({ ok: true });
    return c.redirect("/?received=1", 303);
  }
  if (!(await allow(c, "project", LIMITS.project))) return submissionError(c, [NOTICES.rate], 429, body);
  const parsed = validateProject({
    title: str(body, "title"),
    category: str(body, "category"),
    pitch: str(body, "pitch"),
    replaces: str(body, "replaces"),
    repoUrl: str(body, "repo_url") || str(body, "repoUrl"),
    testCommand: str(body, "test_command") || str(body, "testCommand"),
    spec: str(body, "spec"),
    cleanRoom: flag(body, "clean_room") || flag(body, "cleanRoom"),
    tasks: tasksFrom(body),
  });
  if (!parsed.ok) return submissionError(c, parsed.errors, 400, body);
  const screened = screenSubmission(parsed.value);
  if (screened) return submissionError(c, [screened], 400, body);
  const checked = await c.get("github")(parsed.value.repoUrl);
  if (!checked.ok) {
    const status = checked.reason === "rate_limit" || checked.reason === "unavailable" ? 503 : 400;
    return submissionError(c, [checked.message], status, body);
  }
  const slug = await allocateSlug(c.get("storage"), parsed.value.title);
  if (!slug) return submissionError(c, ["Could not name that project. Try a different title."], 400, body);
  try {
    const created = await c
      .get("storage")
      .createProject({ ...parsed.value, slug, licenseSpdx: checked.licenseSpdx }, nowIso(c));
    if (wantsJson(c)) return c.json({ ok: true, project: publicProject(created, c.get("siteUrl")) }, 201);
    return c.redirect(`/project/${created.slug}?new=1`, 303);
  } catch (error) {
    if (await c.get("storage").slugTaken(slug)) {
      return submissionError(c, ["That address was just taken. Submit again."], 409, body);
    }
    throw error;
  }
}

function submissionError(c: Context<AppEnv>, errors: string[], status: 400 | 409 | 429 | 503, body?: Record<string, unknown>) {
  if (wantsJson(c) || !body) return c.json({ ok: false, errors }, status);
  const templateValue = str(body, "template");
  const draft = draftFrom({
    title: str(body, "title"),
    category: str(body, "category"),
    pitch: str(body, "pitch"),
    replaces: str(body, "replaces"),
    repoUrl: str(body, "repo_url") || str(body, "repoUrl"),
    testCommand: str(body, "test_command") || str(body, "testCommand"),
    spec: str(body, "spec"),
    cleanRoom: flag(body, "clean_room") || flag(body, "cleanRoom"),
    tasks: tasksFrom(body),
    errors,
    template: isTemplate(templateValue) ? templateValue : null,
  });
  return c.html(renderPost({ siteUrl: c.get("siteUrl"), draft }), status);
}

function taskError(c: Context<AppEnv>, slug: string, notice: NoticeCode, status: 400 | 403 | 404 | 409 | 429) {
  const message = noticeText(notice) ?? "Could not update that task.";
  if (wantsJson(c) || !slug) return c.json({ ok: false, errors: [message] }, status);
  return c.redirect(withNotice(`/project/${slug}`, notice), 303);
}

function taskOk(c: Context<AppEnv>, slug: string, notice: NoticeCode) {
  if (wantsJson(c)) return c.json({ ok: true, notice: noticeText(notice) });
  return c.redirect(withNotice(`/project/${slug}`, notice), 303);
}

function voteResponse(
  c: Context<AppEnv>,
  slug: string,
  result: { ok: true; votes: number; voted: boolean } | { ok: false; reason: "missing" } | { ok: false; reason: "ip_taken"; votes: number },
  _token: string | null,
) {
  if (!result.ok && result.reason === "missing") {
    if (wantsJson(c)) return c.json({ ok: false, error: "Not found." }, 404);
    return c.html(renderNotFound(c.get("siteUrl")), 404);
  }
  if (!result.ok && result.reason === "ip_taken") {
    if (wantsJson(c)) {
      return c.json(
        { ok: false, error: NOTICES["vote-duplicate"], slug, votes: result.votes, voted: false },
        409,
      );
    }
    return c.redirect(withNotice(safeBack(c, `/project/${slug}`), "vote-duplicate"), 303);
  }
  if (result.ok) {
    if (wantsJson(c)) return c.json({ ok: true, slug, votes: result.votes, voted: result.voted });
    return c.redirect(safeBack(c, `/project/${slug}`), 303);
  }
  return c.text("Could not record that vote.", 400);
}
