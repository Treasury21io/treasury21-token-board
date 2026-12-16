import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { classifyKind, referrerBucket, viewFor } from "../src/analytics";
import { CACHE_SECONDS, cacheKeyFor, handleEdge, type CacheLike } from "../src/edge";
import { buildPrefillDraft, fetchRepoPrefill, guessCategory, type PrefillResult } from "../src/prefill";
import { MemoryStorage } from "../src/memory-storage";
import { SEED } from "../src/seed";
import { createApp } from "../src/app";
import { headers, ORIGIN, postJson, projectBody, testApp } from "./helpers";

const BROWSER =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15";

const GOOD: PrefillResult = {
  ok: true,
  repoUrl: "https://github.com/example-org/harbor-notes",
  name: "harbor-notes",
  description: "A local notebook with a public file format and a very small test suite.",
  licenseSpdx: "MIT",
  language: "TypeScript",
  topics: ["notes"],
  issues: [
    { number: 7, title: "Add export to Markdown", url: "https://github.com/example-org/harbor-notes/issues/7" },
    { number: 9, title: "Fix", url: "https://github.com/example-org/harbor-notes/issues/9" },
  ],
  issuesLabel: "good first issue",
};

function json(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" }, ...init });
}

describe("hero and sitemap", () => {
  it("serves a dynamic sitemap of visible pages only", async () => {
    const { app, storage } = testApp();
    const first = await (await app.request(ORIGIN + "/sitemap.xml")).text();
    expect(first).toContain("<loc>https://treasury21.co/</loc>");
    expect(first).toContain("<loc>https://treasury21.co/post</loc>");
    expect(first).toContain("<loc>https://treasury21.co/leaderboard</loc>");
    expect(first).toContain("<loc>https://treasury21.co/project/quorum</loc>");
    const response = await app.request(ORIGIN + "/sitemap.xml");
    expect(response.headers.get("content-type")).toContain("application/xml");

    for (const token of ["a", "b", "c"]) {
      await storage.flag("quorum", "00000000-0000-4000-8000-00000000000" + (token === "a" ? 1 : token === "b" ? 2 : 3), token.repeat(64), "broken_repo", "2026-12-12T18:00:00.000Z");
    }
    const after = await (await app.request(ORIGIN + "/sitemap.xml")).text();
    expect(after).not.toContain("/project/quorum<");
    expect(after).toContain("/project/ledgerline<");
  });

  it("points robots.txt at the real sitemap", () => {
    const robots = readFileSync(new URL("../public/robots.txt", import.meta.url), "utf8");
    expect(robots).toContain("Sitemap: https://treasury21.co/sitemap.xml");
    expect(robots).not.toMatch(/Sitemap: https:\/\/treasury21\.co\/\s*$/m);
  });
});

describe("paste a GitHub URL", () => {
  it("fills the form from the repo and leaves the clean-room box unchecked", async () => {
    const { app } = testApp({ prefill: async () => GOOD });
    const response = await app.request(ORIGIN + "/post?repo=" + encodeURIComponent("https://github.com/example-org/harbor-notes"), {
      headers: headers(),
    });
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('value="harbor-notes"');
    expect(html).toContain("A local notebook with a public file format");
    expect(html).toContain('value="https://github.com/example-org/harbor-notes"');
    expect(html).toContain("Add export to Markdown");
    expect(html).toContain("issues/7");
    expect(html).toContain("license MIT");
    expect(html).not.toMatch(/name="clean_room"[^>]*checked/);
    expect(html).toContain('name="company_url"');
  });

  it("shows the license error and does not prefill unlicensed repos", async () => {
    const { app } = testApp({
      prefill: async () => ({ ok: false, reason: "unlicensed", message: "That repository needs a recognized OSI open-source license, such as MIT." }),
    });
    const html = await (await app.request(ORIGIN + "/post?repo=https://github.com/example-org/closed", { headers: headers() })).text();
    expect(html).toContain("needs a recognized OSI open-source license");
    expect(html).not.toContain("Filled in from");
  });

  it("rate limits prefill lookups", async () => {
    const { app } = testApp({ prefill: async () => GOOD });
    let last = 200;
    for (let index = 0; index < 31; index += 1) {
      last = (await app.request(ORIGIN + "/post?repo=https://github.com/example-org/harbor-notes", { headers: headers("203.0.113.77") })).status;
    }
    expect(last).toBe(429);
  });

  it("flags repos that are already listed", async () => {
    const { app } = testApp({ prefill: async () => ({ ...GOOD, repoUrl: "https://github.com/" + "quorum-org/quorum" }) });
    const listed = new MemoryStorage();
    listed.loadSeed(SEED);
    const quorum = (await listed.listProjects({ sort: "top" }, { token: null, ipHash: "x" })).find((project) => project.slug === "quorum");
    const url = quorum?.repoUrl ?? "";
    const { app: app2 } = testApp({ prefill: async () => ({ ...GOOD, repoUrl: url }) });
    const html = await (await app2.request(ORIGIN + "/post?repo=" + encodeURIComponent(url), { headers: headers() })).text();
    expect(html).toContain("already listed");
    expect(app).toBeTruthy();
  });

  it("keeps the submit guardrails: brand titles, license check and clean-room are still enforced", async () => {
    const draft = buildPrefillDraft({ ...GOOD, name: "figma-clone" }, "x");
    expect(draft.errors.join(" ")).toContain("Figma");
    const { app } = testApp({ github: async () => ({ ok: false, reason: "unlicensed", message: "needs license" }) });
    const unlicensed = await postJson(app, "/api/projects", projectBody());
    expect(unlicensed.status).toBe(400);
    const { app: open } = testApp();
    const noClean = await postJson(open, "/api/projects", projectBody({ cleanRoom: false }));
    expect(noClean.status).toBe(400);
    const piracy = await postJson(open, "/api/projects", projectBody({ spec: projectBody().spec + " cracked keygen" }));
    expect(piracy.status).toBe(400);
  });

  it("builds a draft within the validator's limits", () => {
    const draft = buildPrefillDraft(GOOD, "x");
    expect(draft.pitch.length).toBeGreaterThanOrEqual(12);
    expect(draft.spec.length).toBeGreaterThanOrEqual(80);
    expect(draft.tasks[1]?.title).toBe("Issue #9");
    expect(draft.testCommand).toBe("");
    expect(guessCategory("a bitcoin wallet")).toBe("crypto");
    expect(guessCategory("budgeting app")).toBe("finance");
    expect(guessCategory("something else entirely")).toBe("utilities");
  });

  it("reads repo, license and good-first-issues from GitHub and skips pull requests", async () => {
    const calls: string[] = [];
    const fake = (async (input: RequestInfo | URL) => {
      const url = String(input);
      calls.push(url);
      if (url.endsWith("/repos/example-org/harbor-notes")) {
        return json({ name: "harbor-notes", description: "Notes", license: { spdx_id: "MIT" }, language: "Go", topics: [], has_issues: true });
      }
      if (url.includes("labels=good%20first%20issue")) return json([]);
      return json([
        { number: 1, title: "A real issue", html_url: "https://github.com/example-org/harbor-notes/issues/1" },
        { number: 2, title: "A pull request", html_url: "https://github.com/example-org/harbor-notes/pull/2", pull_request: {} },
      ]);
    }) as typeof fetch;
    const result = await fetchRepoPrefill("https://github.com/example-org/harbor-notes", fake);
    expect(result).toMatchObject({ ok: true, licenseSpdx: "MIT", issuesLabel: "help wanted" });
    if (result.ok) expect(result.issues.map((issue) => issue.number)).toEqual([1]);
    expect(calls).toHaveLength(3);
  });

  it("rejects non-OSI licenses, missing and archived repos, and non-GitHub URLs", async () => {
    const respond = (payload: unknown, status = 200) => (async () => json(payload, { status })) as unknown as typeof fetch;
    expect(await fetchRepoPrefill("https://example.com/a/b", respond({}))).toMatchObject({ ok: false, reason: "invalid" });
    expect(await fetchRepoPrefill("https://github.com/a/b", respond({}, 404))).toMatchObject({ ok: false, reason: "missing" });
    expect(await fetchRepoPrefill("https://github.com/a/b", respond({ license: { spdx_id: "NOASSERTION" } }))).toMatchObject({ ok: false, reason: "unlicensed" });
    expect(await fetchRepoPrefill("https://github.com/a/b", respond({ license: { spdx_id: "Proprietary" } }))).toMatchObject({ ok: false, reason: "unlicensed" });
    expect(await fetchRepoPrefill("https://github.com/a/b", respond({ license: { spdx_id: "MIT" }, archived: true }))).toMatchObject({ ok: false, reason: "archived" });
  });
});

describe("analytics", () => {
  it("separates humans from bots and buckets referrers", () => {
    expect(classifyKind(BROWSER)).toBe("human");
    expect(classifyKind("curl/8.5.0")).toBe("bot");
    expect(classifyKind("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)")).toBe("bot");
    expect(classifyKind(null)).toBe("bot");
    expect(referrerBucket("https://news.ycombinator.com/item?id=1", "treasury21.co")).toBe("hacker-news");
    expect(referrerBucket("https://t.co/abc", "treasury21.co")).toBe("x");
    expect(referrerBucket("https://www.google.de/", "treasury21.co")).toBe("google");
    expect(referrerBucket("https://random-blog.example/post", "treasury21.co")).toBe("other");
    expect(referrerBucket("https://treasury21.co/", "treasury21.co")).toBe("");
    expect(referrerBucket(null, "treasury21.co")).toBe("");
  });

  it("only counts successful page GETs, never scanner noise or POSTs", () => {
    const req = (path: string, method = "GET") => new Request(ORIGIN + path, { method, headers: { "user-agent": BROWSER } });
    expect(viewFor(req("/"), 200)?.path).toBe("/");
    expect(viewFor(req("/project/quorum"), 200)?.path).toBe("/project/quorum");
    expect(viewFor(req("/protocol/quorum.txt"), 200)?.path).toBe("/protocol/quorum.txt");
    expect(viewFor(req("/badge/quorum.svg"), 200)?.path).toBe("/badge/quorum.svg");
    expect(viewFor(req("/.env"), 404)).toBeNull();
    expect(viewFor(req("/.env"), 200)).toBeNull();
    expect(viewFor(req("/wp-login.php"), 200)).toBeNull();
    expect(viewFor(req("/project/nope"), 404)).toBeNull();
    expect(viewFor(req("/api/projects/quorum/vote", "POST"), 200)).toBeNull();
  });
});

function memoryCache(): CacheLike & { size(): number } {
  const map = new Map<string, Response>();
  return {
    async match(request) {
      return map.get(request.url)?.clone();
    },
    async put(request, response) {
      map.set(request.url, response.clone());
    },
    size: () => map.size,
  };
}

function ctx() {
  const pending: Promise<unknown>[] = [];
  return { waitUntil: (p: Promise<unknown>) => void pending.push(p), flush: () => Promise.all(pending) };
}

describe("edge cache and counter", () => {
  it("decides what may be cached", () => {
    const key = (path: string, extra: Record<string, string> = {}) => cacheKeyFor(new Request(ORIGIN + path, { headers: extra }));
    expect(key("/")?.url).toBe(ORIGIN + "/");
    expect(key("/?utm_source=x&ref=hn")?.url).toBe(ORIGIN + "/");
    expect(key("/project/quorum")).not.toBeNull();
    expect(key("/leaderboard")).not.toBeNull();
    expect(key("/sitemap.xml")).not.toBeNull();
    expect(key("/?notice=flagged")).toBeNull();
    expect(key("/?sort=new")).toBeNull();
    expect(key("/post?repo=https://github.com/a/b")).toBeNull();
    expect(key("/project/quorum?new=1")).toBeNull();
    expect(key("/", { cookie: "t21_voter=11111111-1111-4111-8111-111111111111" })).toBeNull();
    expect(key("/c/bip360", { cookie: "t21_session=abc" })).toBeNull();
    expect(key("/board")).not.toBeNull();
    expect(key("/c/bip360")).not.toBeNull();
    expect(key("/api/projects")).toBeNull();
    expect(key("/protocol.txt")).toBeNull();
    expect(cacheKeyFor(new Request(ORIGIN + "/", { method: "POST" }))).toBeNull();
  });

  it("serves anonymous pages from cache for a minute, counts every view, and bypasses voters", async () => {
    const storage = new MemoryStorage();
    storage.loadSeed(SEED);
    storage.loadReviewSeed();
    let calls = 0;
    const app = createApp({ storage, siteUrl: ORIGIN, pepper: "p", github: async () => ({ ok: true, licenseSpdx: "MIT" }) });
    const counted = { fetch: (r: Request, e: unknown, c: { waitUntil(p: Promise<unknown>): void }) => ((calls += 1), app.fetch(r, e, c as never)) };
    const cache = memoryCache();
    const c = ctx();
    const request = () =>
      new Request(ORIGIN + "/?utm_source=x", { headers: { "user-agent": BROWSER, referer: "https://news.ycombinator.com/" } });
    const options = { cache, storage, now: () => new Date("2026-12-15T20:00:00.000Z") };

    const first = await handleEdge(request(), {}, c, counted, options);
    expect(first.status).toBe(200);
    expect(first.headers.get("x-t21-cache")).toBe("MISS");
    expect(first.headers.get("cache-control")).toBe("public, max-age=0, s-maxage=" + CACHE_SECONDS);
    const second = await handleEdge(request(), {}, c, counted, options);
    expect(second.headers.get("x-t21-cache")).toBe("HIT");
    expect(await second.text()).toContain("Pick how your agent helps Bitcoin today.");
    expect(calls).toBe(1);
    await c.flush();

    const voter = new Request(ORIGIN + "/", { headers: { "user-agent": BROWSER, cookie: "t21_voter=11111111-1111-4111-8111-111111111111" } });
    const personal = await handleEdge(voter, {}, c, counted, options);
    expect(calls).toBe(2);
    expect(personal.headers.get("cache-control")).toBe("no-store");

    const vote = new Request(ORIGIN + "/api/projects/quorum/vote", {
      method: "POST",
      headers: { origin: ORIGIN, "content-type": "application/json", accept: "application/json", "cf-connecting-ip": "203.0.113.9" },
    });
    const voted = await handleEdge(vote, {}, c, counted, options);
    expect(voted.status).toBe(200);
    expect(voted.headers.get("cache-control")).toBe("no-store");
    expect(cache.size()).toBe(1);
    await c.flush();

    const summary = await storage.trafficSummary("2026-12-15");
    expect(summary.days).toEqual([{ day: "2026-12-15", human: 3, bot: 0 }]);
    expect(summary.pages).toEqual([{ path: "/", human: 3, bot: 0 }]);
    expect(summary.referrers).toEqual([{ referrer: "hacker-news", views: 2 }]);
  });

  it("never caches a response that sets a cookie, and counts curl as a bot", async () => {
    const storage = new MemoryStorage();
    storage.loadSeed(SEED);
    const cache = memoryCache();
    const c = ctx();
    const cookieApp = {
      fetch: () => new Response("<html>x</html>", { status: 200, headers: { "content-type": "text/html", "set-cookie": "a=b" } }),
    };
    await handleEdge(new Request(ORIGIN + "/", { headers: { "user-agent": "curl/8.5.0" } }), {}, c, cookieApp, {
      cache,
      storage,
      now: () => new Date("2026-12-15T20:00:00.000Z"),
    });
    await c.flush();
    expect(cache.size()).toBe(0);
    expect((await storage.trafficSummary("2026-12-15")).days).toEqual([{ day: "2026-12-15", human: 0, bot: 1 }]);
  });

  it("exposes aggregated traffic at /api/traffic without anything per-visitor", async () => {
    const { app, storage } = testApp();
    await storage.recordView("2026-12-12", "/", "human", "x");
    const body = (await (await app.request(ORIGIN + "/api/traffic?days=7")).json()) as { days: unknown[]; pages: unknown[] };
    expect(body.days).toEqual([{ day: "2026-12-12", human: 1, bot: 0 }]);
    expect(JSON.stringify(body)).not.toMatch(/ip|agent|cookie/i);
  });
});
