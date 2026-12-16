import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HEADLINE, SUBHEAD, UNTRUSTED_DATA_RULE } from "../src/copy";
import { splitSql } from "../src/sql";
import { SEED } from "../src/seed";
import { renderSeedSql } from "../src/seed-sql";
import { normalizeHandle, normalizePrUrl, normalizeRepoUrl, normalizeTestCommand } from "../src/text";
import { validateProject } from "../src/validate";
import { headers, listingSlugs, ORIGIN, postJson, projectBody, testApp, voterToken } from "./helpers";

describe("validation", () => {
  it("accepts github repos and rejects everything else", () => {
    expect(normalizeRepoUrl("https://github.com/Example-Org/Harbor.git")).toBe(
      "https://github.com/Example-Org/Harbor",
    );
    expect(normalizeRepoUrl("https://gitlab.com/example-org/harbor")).toBeNull();
    expect(normalizeRepoUrl("https://github.com/example-org/harbor/issues")).toBeNull();
    expect(normalizeRepoUrl("http://github.com/example-org/harbor")).toBeNull();
  });

  it("checks handles and pull requests against the project repo", () => {
    expect(normalizeHandle("RiverForge")).toBe("riverforge");
    expect(normalizeHandle("-nope")).toBeNull();
    expect(normalizeHandle("a--b")).toBeNull();
    const repo = "https://github.com/example-org/harbor";
    expect(normalizePrUrl("https://github.com/example-org/harbor/pull/12", repo)).toBe(
      "https://github.com/example-org/harbor/pull/12",
    );
    expect(normalizePrUrl("https://github.com/other/harbor/pull/12", repo)).toBeNull();
    expect(normalizeTestCommand("npm test")).toBe("npm test");
    expect(normalizeTestCommand("python -m pytest")).toBe("python -m pytest");
    expect(normalizeTestCommand("npm test && rm -rf /")).toBeNull();
  });

  it("requires a clean-room confirmation and a real spec", () => {
    const bad = validateProject({ ...projectBody(), cleanRoom: false, spec: "too short" });
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.errors.join(" ")).toMatch(/clean-room/i);
      expect(bad.errors.join(" ")).toMatch(/80/);
    }
  });
});

describe("seed and protocol", () => {
  it("keeps the committed seed SQL aligned with the starter listings", () => {
    const sql = readFileSync(new URL("../migrations/0002_seed.sql", import.meta.url), "utf8");
    expect(sql).toBe(renderSeedSql(SEED));
    expect(splitSql(readFileSync(new URL("../migrations/0001_init.sql", import.meta.url), "utf8")).join("\n")).toContain(
      "project_votes",
    );
    const init = readFileSync(new URL("../migrations/0001_init.sql", import.meta.url), "utf8");
    expect(init).toContain("UNIQUE (project_id, voter_token)");
    expect(init).toContain("UNIQUE (project_id, ip_hash)");
  });

  it("splits statements without breaking quoted semicolons", () => {
    expect(splitSql("INSERT INTO t VALUES ('a;b', 'it''s'); SELECT 1;")).toEqual([
      "INSERT INTO t VALUES ('a;b', 'it''s')",
      "SELECT 1",
    ]);
  });
});

describe("board", () => {
  it("renders the hook, categories, starter projects, and top-voted default", async () => {
    const { app } = testApp();
    const response = await app.request(`${ORIGIN}/board`);
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain(HEADLINE);
    expect(html).toContain(SUBHEAD);
    expect(html).toContain("How it works");
    expect(html).toContain("Clean-room only");
    expect(html).toContain("+ Start a Project");
    expect(html).toContain('<a class="start" href="#board">Point my tokens at a project</a>');
    expect(html).toContain('<a class="start alt" href="/post">List your repo</a>');
    expect(html).toContain("takedown@treasury21.co");
    expect(html).toContain('property="og:image"');
    expect(html).toContain('name="twitter:card"');
    expect(html).toContain("github.com/Treasury21io/treasury21-token-board");
    for (const name of ["Creative &amp; Design", "Finance &amp; Ops", "Dev Tools", "Productivity", "Crypto &amp; Security", "Utilities"]) {
      expect(html).toContain(name);
    }
    expect(html).toContain('<option value="top" selected>Top Voted</option>');
    expect(listingSlugs(html)[0]).toBe("quorum");
    expect(html).toContain('data-vote="quorum"');
    expect(html).toContain('data-vote-count="quorum">128');
    expect(html).toContain(">▲<");
    expect(html).toContain("8");
    const stats = await (await app.request(`${ORIGIN}/api/stats`)).json();
    expect(stats).toMatchObject({ projects: 8, openTasks: 21, prsMerged: 9, prsLogged: 14 });
  });

  it("sorts by newest, activity, and open tasks", async () => {
    const { app } = testApp();
    const read = async (sort: string) => listingSlugs(await (await app.request(`${ORIGIN}/board?sort=${sort}`)).text());
    expect((await read("new"))[0]).toBe("anvil");
    expect((await read("active"))[0]).toBe("ledgerline");
    expect((await read("open"))[0]).toBe("framecut");
    expect((await read("nope"))[0]).toBe("quorum");
    const finance = listingSlugs(await (await app.request(`${ORIGIN}/board?category=finance`)).text());
    expect(finance).toEqual(["ledgerline"]);
    const found = listingSlugs(await (await app.request(`${ORIGIN}/board?q=post-quantum`)).text());
    expect(found).toEqual(["quorum"]);
  });

  it("serves project pages and plain-text protocols", async () => {
    const { app } = testApp();
    const page = await app.request(`${ORIGIN}/project/lumen`);
    const html = await page.text();
    expect(html).toContain("Point your unused tokens here");
    expect(html).toContain("Read https://treasury21.co/protocol/lumen.txt and help complete an open task.");
    expect(html).toContain("Replaces: Adobe Photoshop");
    expect(html).toContain("starter");
    const protocol = await (await app.request(`${ORIGIN}/protocol/lumen.txt`)).text();
    expect(protocol).toContain(UNTRUSTED_DATA_RULE);
    expect(protocol).toContain("npm test");
    expect(protocol).toContain("Non-destructive layer stack");
    expect(protocol.indexOf("Non-destructive layer stack")).toBeLessThan(protocol.indexOf("DO NOT START"));
    expect(protocol).toContain("Levels adjustment against a gray-ramp fixture");
    expect(protocol.indexOf("DO NOT START")).toBeLessThan(protocol.indexOf("Levels adjustment against a gray-ramp fixture"));
    const index = await (await app.request(`${ORIGIN}/board/protocol.txt`)).text();
    for (const project of SEED) expect(index).toContain(`/protocol/${project.slug}.txt`);
    expect(await (await app.request(`${ORIGIN}/protocol/missing.txt`)).status).toBe(404);
    expect((await app.request(`${ORIGIN}/nope`)).status).toBe(404);
  });

  it("posts a project, escapes html, and lands on a shareable page", async () => {
    const { app } = testApp();
    const created = await postJson(app, "/projects", projectBody({ title: '<script>alert(1)</script> Harbor' }), "203.0.113.30");
    expect(created.status).toBe(201);
    const body = await created.json();
    expect(body.project.votes).toBe(0);
    expect(body.project.slug).toBe("script-alert-1-script-harbor");
    const page = await app.request(`${ORIGIN}/project/${body.project.slug}?new=1`);
    const html = await page.text();
    expect(html).not.toContain("<script>alert");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("You’re live");
    expect(html).toContain(`https://treasury21.co/protocol/${body.project.slug}.txt`);
    const blocked = await postJson(app, "/projects", projectBody({ repoUrl: "https://gitlab.com/acme/app" }), "203.0.113.31");
    expect(blocked.status).toBe(400);
    const honeypot = await postJson(
      app,
      "/projects",
      projectBody({ title: "Spam Project", company_url: "https://spam.example" }),
      "203.0.113.32",
    );
    expect(honeypot.status).toBe(200);
    const list = await (await app.request(`${ORIGIN}/api/projects?q=Spam`)).json();
    expect(list.projects).toHaveLength(0);
  });

  it("rate-limits project posts from one network", async () => {
    const { app } = testApp();
    const ip = "203.0.113.40";
    for (let index = 0; index < 5; index += 1) {
      const response = await postJson(app, "/projects", projectBody({ title: `Rate Limit ${index} Tool` }), ip);
      expect(response.status).toBe(201);
    }
    const blocked = await postJson(app, "/projects", projectBody({ title: "Rate Limit Extra Tool" }), ip);
    expect(blocked.status).toBe(429);
  });

  it("claims a task, logs a pull request, and marks it merged", async () => {
    const { app } = testApp();
    const detail = await (await app.request(`${ORIGIN}/api/projects/anvil`)).json();
    const open = detail.tasks.find((task: { status: string }) => task.status === "open");
    const claimed = detail.tasks.find((task: { status: string }) => task.status === "claimed");
    const claim = await postJson(app, `/tasks/${open.id}/claim`, { githubHandle: "RiverForge" }, "203.0.113.50");
    expect(claim.status).toBe(200);
    const again = await postJson(app, `/tasks/${open.id}/claim`, { github_handle: "riverforge" }, "203.0.113.50");
    expect(again.status).toBe(409);
    const badPr = await postJson(
      app,
      `/tasks/${claimed.id}/pr`,
      { github_handle: "sandpiper", pr_url: "https://github.com/other/anvil/pull/9" },
      "203.0.113.51",
    );
    expect(badPr.status).toBe(400);
    const pr = await postJson(
      app,
      `/tasks/${claimed.id}/pr`,
      { github_handle: "sandpiper", pr_url: "https://github.com/treasury21-community/anvil/pull/9" },
      "203.0.113.51",
    );
    expect(pr.status).toBe(200);
    const wrong = await postJson(app, `/tasks/${claimed.id}/merge`, { github_handle: "riverforge" }, "203.0.113.52");
    expect(wrong.status).toBe(403);
    const merged = await postJson(app, `/tasks/${claimed.id}/merge`, { github_handle: "sandpiper" }, "203.0.113.52");
    expect(merged.status).toBe(200);
    const after = await (await app.request(`${ORIGIN}/protocol/anvil.txt`)).text();
    expect(after).not.toContain("CLI exit codes for pass and fail");
    const cross = await app.request(`${ORIGIN}/projects`, {
      method: "POST",
      headers: { origin: "https://evil.example", "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify(projectBody()),
    });
    expect(cross.status).toBe(403);
  });

  it("shows the leaderboard in point order", async () => {
    const { app } = testApp();
    const page = await (await app.request(`${ORIGIN}/leaderboard`)).text();
    expect(page).toContain("PRs logged");
    const data = await (await app.request(`${ORIGIN}/api/leaderboard`)).json();
    expect(data.contributors.map((row: { handle: string }) => row.handle)).toEqual([
      "packetwitch",
      "riverforge",
      "linenbench",
      "sandpiper",
      "quartzline",
      "motefox",
    ]);
    expect(data.contributors[0]).toMatchObject({ handle: "packetwitch", merged: 4, points: 20 });
    expect(data.contributors[1]).toMatchObject({ handle: "riverforge", merged: 3, points: 15 });
  });

  it("offers templates that can be published quickly", async () => {
    const { app } = testApp();
    const saas = await (await app.request(`${ORIGIN}/post?template=saas`)).text();
    expect(saas).toContain("Open-source SaaS alternative");
    expect(saas).toContain("npm test");
    expect(saas).toContain("Paste a GitHub URL");
    const devtools = await (await app.request(`${ORIGIN}/post?template=devtools`)).text();
    expect(devtools).toContain('value="devtools" selected');
    const utility = await (await app.request(`${ORIGIN}/post?category=utilities`)).text();
    expect(utility).toContain('value="utilities" selected');
    const form = new URLSearchParams({
      title: "Northwind Books",
      category: "finance",
      pitch: "Clean-room books for a shop that is done with subscriptions.",
      replaces: "QuickBooks",
      repo_url: "https://github.com/example-org/northwind",
      test_command: "npm test",
      spec: saas.includes("local-first") ? "x" : "x",
      clean_room: "yes",
      task_title_1: "Document the public specs",
      task_acceptance_1: "README links the public manuals and states no proprietary code is used.",
      company_url: "",
    });
    const spec = "A clean-room ledger for a small shop, built from public bookkeeping manuals and original reports only.";
    form.set("spec", spec);
    const posted = await app.request(`${ORIGIN}/projects`, {
      method: "POST",
      headers: headers("203.0.113.60", { "content-type": "application/x-www-form-urlencoded" }),
      body: form.toString(),
    });
    expect(posted.status).toBe(303);
    expect(posted.headers.get("location")).toBe("/project/northwind-books?new=1");
    const live = await (await app.request(`${ORIGIN}/project/northwind-books?new=1`)).text();
    expect(live).toContain("https://treasury21.co/protocol/northwind-books.txt");
    expect(live).toContain("Replaces: QuickBooks");
  });
});

describe("votes", () => {
  it("toggles a vote and blocks a second vote from the same network", async () => {
    const { app } = testApp();
    const before = await (await app.request(`${ORIGIN}/api/projects/quorum`)).json();
    expect(before.project.votes).toBe(128);
    expect(SEED.find((project) => project.slug === "quorum")?.seedVotes).toBe(128);

    const first = await app.request(`${ORIGIN}/api/projects/quorum/vote`, {
      method: "POST",
      headers: headers("198.51.100.10", { accept: "application/json" }),
    });
    expect(first.status).toBe(200);
    const up = await first.json();
    expect(up).toMatchObject({ ok: true, slug: "quorum", votes: 129, voted: true });
    const token = voterToken(first);
    expect(token).toMatch(/^[0-9a-f-]{36}$/i);

    const off = await app.request(`${ORIGIN}/api/projects/quorum/vote`, {
      method: "POST",
      headers: headers("198.51.100.10", { accept: "application/json", cookie: `t21_voter=${token}` }),
    });
    expect(await off.json()).toMatchObject({ votes: 128, voted: false });

    const on = await app.request(`${ORIGIN}/api/projects/quorum/vote`, {
      method: "POST",
      headers: headers("198.51.100.10", { accept: "application/json", cookie: `t21_voter=${token}` }),
    });
    expect(await on.json()).toMatchObject({ votes: 129, voted: true });

    const otherCookie = await app.request(`${ORIGIN}/api/projects/quorum/vote`, {
      method: "POST",
      headers: headers("198.51.100.10", {
        accept: "application/json",
        cookie: "t21_voter=11111111-1111-4111-8111-111111111111",
      }),
    });
    expect(otherCookie.status).toBe(409);
    expect(await otherCookie.json()).toMatchObject({ votes: 129, voted: false });

    const otherNetwork = await app.request(`${ORIGIN}/api/projects/quorum/vote`, {
      method: "POST",
      headers: headers("198.51.100.11", {
        accept: "application/json",
        cookie: "t21_voter=22222222-2222-4222-8222-222222222222",
      }),
    });
    expect(otherNetwork.status).toBe(200);
    expect(await otherNetwork.json()).toMatchObject({ votes: 130, voted: true });

    const html = await (
      await app.request(`${ORIGIN}/project/quorum`, { headers: { cookie: `t21_voter=${token}` } })
    ).text();
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('data-vote-count="quorum">130');

    const ordered = listingSlugs(await (await app.request(`${ORIGIN}/board`)).text());
    expect(ordered[0]).toBe("quorum");
  });

  it("keeps the seeded order when nobody has voted yet", async () => {
    const { app } = testApp();
    const data = await (await app.request(`${ORIGIN}/api/projects`)).json();
    expect(data.sort).toBe("top");
    expect(data.projects.map((project: { slug: string; votes: number }) => [project.slug, project.votes])).toEqual([
      ["quorum", 128],
      ["lumen", 111],
      ["ledgerline", 97],
      ["framecut", 84],
      ["keystone", 76],
      ["vectora", 69],
      ["folio", 58],
      ["anvil", 41],
    ]);
  });
});
