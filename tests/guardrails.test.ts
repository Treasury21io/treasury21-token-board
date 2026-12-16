import { describe, expect, it } from "vitest";
import { GITHUB_MESSAGES, GITHUB_USER_AGENT, verifyGithubRepo } from "../src/github";
import { infringementTerm, trademarkInTitle } from "../src/guardrails";
import { headers, ORIGIN, postJson, projectBody, testApp, voterToken } from "./helpers";
import { readFileSync } from "node:fs";

describe("submission guardrails", () => {
  it("recognizes an OSI license from the GitHub API and stores it", async () => {
    const calls: { url: string; userAgent: string }[] = [];
    const { app } = testApp({
      github: async (repoUrl) => {
        const checked = await verifyGithubRepo(repoUrl, async (input, init) => {
          const url = String(input);
          const headers = new Headers(init?.headers);
          calls.push({ url, userAgent: headers.get("User-Agent") ?? "" });
          return new Response(JSON.stringify({ license: { spdx_id: "MPL-2.0" } }), { status: 200 });
        });
        return checked;
      },
    });
    const created = await postJson(app, "/api/projects", projectBody({ title: "Harbor Notes" }));
    expect(created.status).toBe(201);
    const body = await created.json();
    expect(body.project.licenseSpdx).toBe("MPL-2.0");
    expect(calls[0]?.userAgent).toBe(GITHUB_USER_AGENT);
    expect(calls[0]?.url).toBe("https://api.github.com/repos/example-org/harbor-notes");
    const page = await (await app.request(`${ORIGIN}/project/${body.project.slug}`)).text();
    expect(page).toContain('class="badge license">MPL-2.0');
    const home = await (await app.request(`${ORIGIN}/board?q=Harbor`)).text();
    expect(home).toContain('class="badge license">MPL-2.0');
  });

  it("rejects a missing repo, a repo without an OSI license, and handles GitHub rate limits", async () => {
    const missing = testApp({
      github: async () => ({ ok: false, reason: "missing", message: GITHUB_MESSAGES.missing }),
    });
    const rejected = await postJson(missing.app, "/api/projects", projectBody({ title: "Missing Repo Tool" }));
    expect(rejected.status).toBe(400);
    expect((await rejected.json()).errors[0]).toMatch(/missing or private/);

    const unlicensed = testApp({
      github: async () => ({ ok: false, reason: "unlicensed", message: GITHUB_MESSAGES.unlicensed }),
    });
    const noLicense = await postJson(unlicensed.app, "/api/projects", projectBody({ title: "Unlicensed Tool" }));
    expect(noLicense.status).toBe(400);
    expect((await noLicense.json()).errors[0]).toMatch(/OSI open-source license/);

    const limited = testApp({
      github: async () => ({ ok: false, reason: "rate_limit", message: GITHUB_MESSAGES.rate_limit }),
    });
    const slow = await postJson(limited.app, "/api/projects", projectBody({ title: "Rate Limited Tool" }));
    expect(slow.status).toBe(503);
    const slowBody = await slow.json();
    expect(slowBody.errors[0]).toMatch(/rate-limiting/);
    expect(slowBody.errors[0]).not.toMatch(/missing or private/);

    const fetched = await verifyGithubRepo("https://github.com/example-org/harbor-notes", async () => {
      return new Response("API rate limit exceeded", {
        status: 403,
        headers: { "x-ratelimit-remaining": "0" },
      });
    });
    expect(fetched).toMatchObject({ ok: false, reason: "rate_limit" });

    const absent = await verifyGithubRepo("https://github.com/example-org/harbor-notes", async () => {
      return new Response("Not Found", { status: 404 });
    });
    expect(absent).toMatchObject({ ok: false, reason: "missing" });

    const gpl = await verifyGithubRepo("https://github.com/example-org/harbor-notes", async () => {
      return new Response(JSON.stringify({ license: { spdx_id: "GPL-3.0-only" } }), { status: 200 });
    });
    expect(gpl).toMatchObject({ ok: true, licenseSpdx: "GPL-3.0-only" });
  });

  it("rejects piracy terms and proprietary names used as the project title", async () => {
    expect(trademarkInTitle("A Photoshop replacement")).toBe("Photoshop");
    expect(trademarkInTitle("Lumen")).toBeNull();
    expect(infringementTerm("a cracked build")).toBe("cracked");

    const { app } = testApp();
    const branded = await postJson(app, "/api/projects", projectBody({ title: "Photoshop" }));
    expect(branded.status).toBe(400);
    const brandedBody = await branded.json();
    expect(brandedBody.errors[0]).toMatch(/original name/);
    expect(brandedBody.errors[0]).toMatch(/Replaces \/ Alternative to/);

    const pirated = await postJson(
      app,
      "/api/projects",
      projectBody({ title: "Night Ledger", pitch: "A local notebook. No warez, just tests and a file format." }),
      "203.0.113.77",
    );
    expect(pirated.status).toBe(400);
    expect((await pirated.json()).errors[0]).toMatch(/warez/);

    const allowed = await postJson(
      app,
      "/api/projects",
      projectBody({ title: "Night Ledger", replaces: "QuickBooks", pitch: "A local notebook with a public file format and tests." }),
      "203.0.113.78",
    );
    expect(allowed.status).toBe(201);
  });

  it("hides a project after three distinct reports and ignores duplicates", async () => {
    const { app } = testApp();
    const created = await postJson(app, "/api/projects", projectBody({ title: "Flagship Notes" }), "203.0.113.80");
    const slug = (await created.json()).project.slug;
    const reporters = [
      ["203.0.113.81", "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"],
      ["203.0.113.82", "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"],
      ["203.0.113.83", "cccccccc-cccc-4ccc-8ccc-cccccccccccc"],
    ] as const;
    const flags = [];
    for (const [ip, token] of reporters) {
      const response = await app.request(`${ORIGIN}/api/projects/${slug}/flag`, {
        method: "POST",
        headers: headers(ip, {
          accept: "application/json",
          "content-type": "application/json",
          cookie: `t21_voter=${token}`,
        }),
        body: JSON.stringify({ reason: "copyright_ip" }),
      });
      flags.push(await response.json());
    }
    expect(flags[0]).toMatchObject({ ok: true, flags: 1, hidden: false, duplicate: false });
    expect(flags[2]).toMatchObject({ ok: true, flags: 3, hidden: true });

    const again = await app.request(`${ORIGIN}/api/projects/${slug}/flag`, {
      method: "POST",
      headers: headers(reporters[0][0], {
        accept: "application/json",
        "content-type": "application/json",
        cookie: `t21_voter=${reporters[0][1]}`,
      }),
      body: JSON.stringify({ reason: "malware_spam" }),
    });
    expect(again.status).toBe(404);

    const sameNetwork = await app.request(`${ORIGIN}/api/projects/quorum/flag`, {
      method: "POST",
      headers: headers("203.0.113.90", { accept: "application/json", "content-type": "application/json" }),
      body: JSON.stringify({ reason: "broken_repo" }),
    });
    const firstToken = voterToken(sameNetwork);
    const duplicate = await app.request(`${ORIGIN}/api/projects/quorum/flag`, {
      method: "POST",
      headers: headers("203.0.113.90", {
        accept: "application/json",
        "content-type": "application/json",
        cookie: `t21_voter=${firstToken}`,
      }),
      body: JSON.stringify({ reason: "broken_repo" }),
    });
    expect(await duplicate.json()).toMatchObject({ duplicate: true, flags: 1, hidden: false });

    const listed = await (await app.request(`${ORIGIN}/api/projects?q=Flagship`)).json();
    expect(listed.projects).toHaveLength(0);
    expect((await app.request(`${ORIGIN}/project/${slug}`)).status).toBe(404);
    const home = await (await app.request(`${ORIGIN}/`)).text();
    expect(home).toContain("takedown@treasury21.co");
    expect(home).toContain("does not host code");
    const detail = await (await app.request(`${ORIGIN}/project/quorum`)).text();
    expect(detail).toContain("Flag / Report");
    expect(detail).toContain("/api/projects/quorum/flag");
  });
});

describe("guardrail migration", () => {
  it("adds project_flags and the hidden column", () => {
    const sql = readFileSync(new URL("../migrations/0003_guardrails.sql", import.meta.url), "utf8");
    expect(sql).toContain("CREATE TABLE project_flags");
    expect(sql).toContain("license_spdx");
    expect(sql).toContain("hidden INTEGER NOT NULL DEFAULT 0");
    expect(sql).toContain("flag_count INTEGER NOT NULL DEFAULT 0");
    expect(sql).toContain("UNIQUE (project_id, voter_token)");
    expect(sql).toContain("UNIQUE (project_id, ip_hash)");
    expect(sql.indexOf("0003") === -1 || sql.includes("copyright_ip")).toBe(true);
  });
});
