import type { Context, Hono } from "hono";
import { isGistId, lookupGist } from "./github-identity";
import { judgeFinding, type JudgeConfig } from "./judge";
import { clientIp, sha256 } from "./http";
import {
  renderCampaign,
  renderFinding,
  renderResults,
  renderReviewTask,
  renderSwarm,
} from "./review-html";
import { askText, campaignProtocol, campaignResultsText, resultsText, swarmProtocol } from "./review-text";
import { isSeverity, parsePublicCode, type Severity } from "./review-types";
import type { AppEnv } from "./app";

const LIMITS = { auth: 8, lease: 20, file: 10, ask: 5, admin: 40 } as const;

function str(body: Record<string, unknown>, key: string): string {
  const value = body[key];
  return typeof value === "string" ? value : "";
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

async function allow(c: Context<AppEnv>, action: string, limit: number, bucket: string): Promise<boolean> {
  const windowStart = c.get("now")().toISOString().slice(0, 13);
  return c.get("storage").rateLimit(bucket, action, windowStart, limit);
}

async function ipBucket(c: Context<AppEnv>): Promise<string> {
  return sha256(`${c.get("pepper")}:${clientIp(c.req.raw)}`);
}

function bearer(c: Context<AppEnv>): string {
  const header = c.req.header("authorization") ?? "";
  const match = /^Bearer\s+([a-f0-9]{64})$/i.exec(header.trim());
  return match?.[1]?.toLowerCase() ?? "";
}

async function session(c: Context<AppEnv>) {
  const token = bearer(c);
  if (!token) return null;
  return c.get("storage").reviews.session(token, c.get("now")().toISOString());
}

function timingSafeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index += 1) mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return mismatch === 0;
}

export function registerReviewRoutes(app: Hono<AppEnv>): void {
  app.get("/board", async (c) => {
    const { renderHome } = await import("./html");
    const { isCategory } = await import("./categories");
    const identity = await identify(c);
    const sortValue = c.req.query("sort");
    const sort = sortValue === "new" || sortValue === "active" || sortValue === "open" || sortValue === "top" ? sortValue : "top";
    const rawCategory = c.req.query("category") ?? "";
    const category = isCategory(rawCategory) ? rawCategory : "";
    const q = (c.req.query("q") ?? "").trim().slice(0, 80);
    const storage = c.get("storage");
    const directory = await storage.listProjects({ sort: "top" }, identity);
    const projects = !q && !category && sort === "top" ? directory : await storage.listProjects({ sort, category, q }, identity);
    return c.html(
      renderHome({
        siteUrl: c.get("siteUrl"),
        stats: await storage.stats(),
        directory,
        projects,
        query: { q, category, sort },
        notice: c.req.query("notice"),
      }),
    );
  });

  app.get("/api/v1/campaigns", async (c) => {
    const campaigns = await c.get("storage").reviews.listCampaigns(c.get("now")().toISOString());
    return c.json({ campaigns });
  });

  app.get("/api/v1/campaigns/:slug", async (c) => {
    const detail = await c.get("storage").reviews.getCampaign(c.req.param("slug"), c.get("now")().toISOString());
    if (!detail) return c.json({ ok: false, error: "Not found." }, 404);
    return c.json({ ok: true, campaign: detail });
  });

  app.get("/api/v1/campaigns/:slug/results", async (c) => {
    const results = await c.get("storage").reviews.results(c.req.param("slug"), c.get("now")().toISOString());
    if (!results) return c.json({ ok: false, error: "Not found." }, 404);
    return c.json(results);
  });

  app.get("/c/:slug", async (c) => {
    const detail = await c.get("storage").reviews.getCampaign(c.req.param("slug"), c.get("now")().toISOString());
    if (!detail) return c.html((await import("./html")).renderNotFound(c.get("siteUrl")), 404);
    return c.html(renderCampaign({ siteUrl: c.get("siteUrl"), campaign: detail }));
  });

  app.get("/c/:slug/tasks/:code", async (c) => {
    const loaded = await c.get("storage").reviews.getTask(c.req.param("code"), c.get("now")().toISOString());
    if (!loaded || loaded.campaign.slug !== c.req.param("slug")) {
      return c.html((await import("./html")).renderNotFound(c.get("siteUrl")), 404);
    }
    return c.html(renderReviewTask({ siteUrl: c.get("siteUrl"), campaign: loaded.campaign, task: loaded.task }));
  });

  app.get("/c/:slug/results", async (c) => {
    const results = await c.get("storage").reviews.results(c.req.param("slug"), c.get("now")().toISOString());
    if (!results) return c.html((await import("./html")).renderNotFound(c.get("siteUrl")), 404);
    return c.html(renderResults({ siteUrl: c.get("siteUrl"), results }));
  });

  app.get("/c/:slug/findings/:code", async (c) => {
    const finding = await c.get("storage").reviews.getFinding(c.req.param("code"), c.get("now")().toISOString());
    if (!finding || finding.campaignSlug !== c.req.param("slug")) {
      return c.html((await import("./html")).renderNotFound(c.get("siteUrl")), 404);
    }
    return c.html(renderFinding({ siteUrl: c.get("siteUrl"), finding, notice: c.req.query("notice") }));
  });

  app.get("/c/:slug/protocol.txt", async (c) => {
    const detail = await c.get("storage").reviews.getCampaign(c.req.param("slug"), c.get("now")().toISOString());
    if (!detail) return c.text("No such campaign.\n", 404);
    return c.text(campaignProtocol(c.get("siteUrl"), detail));
  });

  app.get("/c/:slug/ask.txt", async (c) => {
    const detail = await c.get("storage").reviews.getCampaign(c.req.param("slug"), c.get("now")().toISOString());
    if (!detail) return c.text("No such campaign.\n", 404);
    return c.text(askText(c.get("siteUrl"), [detail]));
  });

  app.get("/c/:slug/results.txt", async (c) => {
    const results = await c.get("storage").reviews.results(c.req.param("slug"), c.get("now")().toISOString());
    if (!results) return c.text("No such campaign.\n", 404);
    return c.text(campaignResultsText(results));
  });

  app.get("/ask.txt", async (c) => {
    const campaigns = await c.get("storage").reviews.listCampaigns(c.get("now")().toISOString());
    return c.text(askText(c.get("siteUrl"), campaigns));
  });

  app.get("/results.txt", async (c) => {
    return c.text(resultsText(await c.get("storage").reviews.swarm(c.get("now")().toISOString())));
  });

  app.post("/api/v1/auth/github/start", async (c) => {
    const bucket = await ipBucket(c);
    if (!(await allow(c, "review-auth", LIMITS.auth, bucket))) return c.json({ ok: false, error: "Too many sign-in attempts. Try again later." }, 429);
    const body = (await readBody(c)) ?? {};
    const started = await c.get("storage").reviews.startAuth(str(body, "login").trim(), c.get("now")().toISOString());
    if ("error" in started) return c.json({ ok: false, error: started.error }, 400);
    return c.json({
      ok: true,
      nonce: started.nonce,
      poll_token: started.pollToken,
      expires_at: started.expiresAt,
      gist_filename: "treasury21-verify.txt",
    });
  });

  app.post("/api/v1/auth/github/complete", async (c) => {
    const bucket = await ipBucket(c);
    if (!(await allow(c, "review-auth", LIMITS.auth, bucket))) return c.json({ ok: false, error: "Too many sign-in attempts. Try again later." }, 429);
    const body = (await readBody(c)) ?? {};
    const gistId = str(body, "gist_id").trim();
    if (!isGistId(gistId)) return c.json({ ok: false, error: "Send the public gist id." }, 400);
    const gist = await c.get("gistLookup")(gistId);
    const completed = await c.get("storage").reviews.completeAuth(str(body, "poll_token").trim().toLowerCase(), gist, c.get("now")().toISOString());
    if (!completed.ok) return c.json({ ok: false, error: completed.error }, 400);
    return c.json({ ok: true, access_token: completed.token, login: completed.login, expires_at: completed.expiresAt });
  });

  app.delete("/api/v1/auth/session", async (c) => {
    await c.get("storage").reviews.endSession(bearer(c));
    return c.json({ ok: true });
  });

  app.post("/api/v1/campaigns/:slug/leases", async (c) => {
    const who = await session(c);
    if (!who) return c.json({ ok: false, error: "Sign in with GitHub first." }, 401);
    const bucket = await ipBucket(c);
    if (!(await allow(c, "review-lease", LIMITS.lease, bucket))) return c.json({ ok: false, error: "Too many lease requests. Try again later." }, 429);
    if (!(await allow(c, "review-lease", LIMITS.lease, `login:${who.login.toLowerCase()}`))) {
      return c.json({ ok: false, error: "Too many lease requests. Try again later." }, 429);
    }
    const body = (await readBody(c)) ?? {};
    const requested = str(body, "task").trim();
    if (requested && !parsePublicCode("TASK", requested)) return c.json({ ok: false, error: "Unknown task id." }, 400);
    const claimed = await c.get("storage").reviews.claim(c.req.param("slug"), requested || null, who.login, who.githubUserId, c.get("now")().toISOString());
    if (!claimed.ok) {
      const status = claimed.reason === "missing" ? 404 : claimed.reason === "inactive" ? 409 : 409;
      return c.json({ ok: false, error: claimed.error, lease: claimed.leaseCode ?? null }, status);
    }
    return c.json({ ok: true, lease: claimed.lease }, 201);
  });

  app.post("/api/v1/leases/:code/release", async (c) => {
    const who = await session(c);
    if (!who) return c.json({ ok: false, error: "Sign in with GitHub first." }, 401);
    const code = c.req.param("code");
    if (!parsePublicCode("LSE", code)) return c.json({ ok: false, error: "No such lease." }, 404);
    const released = await c.get("storage").reviews.release(code, who.login, c.get("now")().toISOString());
    if (!released.ok) return c.json({ ok: false, error: released.error }, released.reason === "forbidden" ? 403 : 404);
    return c.json({ ok: true });
  });

  app.post("/api/v1/tasks/:code/results", async (c) => {
    const who = await session(c);
    if (!who) return c.json({ ok: false, error: "Sign in with GitHub first." }, 401);
    const bucket = await ipBucket(c);
    if (!(await allow(c, "review-file", LIMITS.file, bucket))) return c.json({ ok: false, error: "Too many filings. Try again later." }, 429);
    const code = c.req.param("code");
    if (!parsePublicCode("TASK", code)) return c.json({ ok: false, error: "No such task." }, 404);
    const body = (await readBody(c)) ?? {};
    const kind = str(body, "kind");
    if (kind !== "finding" && kind !== "held") return c.json({ ok: false, error: "kind must be finding or held." }, 400);
    const severityRaw = str(body, "severity").trim();
    const severity = severityRaw && isSeverity(severityRaw) ? severityRaw : null;
    if (severityRaw && !severity) return c.json({ ok: false, error: "Unknown severity." }, 400);
    let judgement: { verdict: "accept" | "reject"; severity: Severity | null; note: string } | null = null;
    if (kind === "finding" && severity) {
      const loaded = await c.get("storage").reviews.getTask(code, c.get("now")().toISOString());
      if (loaded) {
        try {
          const judged = await judgeFinding(
            {
              campaign: loaded.campaign.slug,
              taskTitle: loaded.task.title,
              taskBrief: loaded.task.brief,
              claimedSeverity: severity,
              title: str(body, "title"),
              body: str(body, "body"),
            },
            c.get("judgeConfig"),
          );
          if (judged) judgement = judged;
        } catch {
          judgement = null;
        }
      }
    }
    const filed = await c.get("storage").reviews.file({
      taskCode: code,
      login: who.login,
      githubUserId: who.githubUserId,
      kind,
      title: str(body, "title"),
      body: str(body, "body"),
      severity,
      judgement,
      now: c.get("now")().toISOString(),
    });
    if (!filed.ok) {
      const status = filed.reason === "missing" ? 404 : filed.reason === "forbidden" ? 403 : filed.reason === "bad" ? 400 : 409;
      return c.json({ ok: false, error: filed.error }, status);
    }
    return c.json({ ok: true, finding: filed.finding }, 201);
  });

  app.post("/api/v1/questions", async (c) => {
    const who = await session(c);
    if (!who) return c.json({ ok: false, error: "Sign in with GitHub first." }, 401);
    const bucket = await ipBucket(c);
    if (!(await allow(c, "review-ask", LIMITS.ask, bucket))) return c.json({ ok: false, error: "Too many questions. Try again later." }, 429);
    const body = (await readBody(c)) ?? {};
    const asked = await c.get("storage").reviews.ask({
      slug: str(body, "campaign").trim(),
      login: who.login,
      title: str(body, "title"),
      body: str(body, "question") || str(body, "body"),
      why: str(body, "why") || null,
      now: c.get("now")().toISOString(),
    });
    if (!asked.ok) return c.json({ ok: false, error: asked.error }, asked.reason === "missing" ? 404 : 400);
    return c.json({ ok: true, question: asked.question }, 201);
  });

  app.post("/api/v1/admin/findings/:code", async (c) => {
    const configured = c.get("adminToken");
    if (!configured) return c.text("Admin review is not configured. Set the ADMIN_TOKEN secret.\n", 503);
    const bucket = await ipBucket(c);
    if (!(await allow(c, "review-admin", LIMITS.admin, bucket))) return c.text("Too many review attempts.\n", 429);
    const body = (await readBody(c)) ?? {};
    const provided = str(body, "admin_token");
    const headerToken = c.req.header("x-admin-token") ?? "";
    const token = provided || headerToken;
    const [left, right] = await Promise.all([sha256(token), sha256(configured)]);
    if (!timingSafeEqual(left, right)) return c.text("Admin token rejected.\n", 403);
    const code = c.req.param("code");
    if (!parsePublicCode("FND", code)) return c.text("No such finding.\n", 404);
    const verdict = str(body, "verdict");
    if (verdict !== "accept" && verdict !== "reject") return c.text("Verdict must be accept or reject.\n", 400);
    const severityRaw = str(body, "severity").trim();
    const severity = severityRaw && isSeverity(severityRaw) ? severityRaw : null;
    const updated = await c.get("storage").reviews.review({
      findingCode: code,
      verdict,
      severity,
      note: str(body, "note"),
      now: c.get("now")().toISOString(),
    });
    if (!updated.ok) return c.text(`${updated.error}\n`, updated.reason === "missing" ? 404 : updated.reason === "bad" ? 400 : 409);
    const wantsHtml = (c.req.header("accept") ?? "").includes("text/html") || (c.req.header("content-type") ?? "").includes("application/x-www-form-urlencoded");
    if (wantsHtml) return c.redirect(`/c/${updated.finding.campaignSlug}/findings/${updated.finding.code}?notice=Review recorded.`, 303);
    return c.json({ ok: true, finding: updated.finding });
  });
}

async function identify(c: Context<AppEnv>) {
  const { readCookie, isUuid } = await import("./http");
  const ipHash = await sha256(`${c.get("pepper")}:${clientIp(c.req.raw)}`);
  const raw = readCookie(c.req.header("cookie"), "t21_voter");
  return { token: raw && isUuid(raw) ? raw : null, ipHash };
}

export function judgeConfigFrom(env: AppEnv["Bindings"] | undefined, overrides?: JudgeConfig): JudgeConfig {
  return {
    apiKey: overrides?.apiKey ?? env?.JUDGE_API_KEY,
    apiUrl: overrides?.apiUrl ?? env?.JUDGE_API_URL,
    model: overrides?.model ?? env?.JUDGE_MODEL,
    fetchImpl: overrides?.fetchImpl,
  };
}

export async function swarmHome(c: Context<AppEnv>) {
  const campaigns = await c.get("storage").reviews.listCampaigns(c.get("now")().toISOString());
  return c.html(renderSwarm({ siteUrl: c.get("siteUrl"), campaigns }));
}

export async function swarmProtocolText(c: Context<AppEnv>): Promise<string> {
  const now = c.get("now")().toISOString();
  const campaigns = await c.get("storage").reviews.listCampaigns(now);
  const details = [];
  for (const campaign of campaigns) {
    const detail = await c.get("storage").reviews.getCampaign(campaign.slug, now);
    if (detail) details.push(detail);
  }
  return swarmProtocol(c.get("siteUrl"), details);
}

export { lookupGist };
