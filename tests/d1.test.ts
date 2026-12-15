import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import { D1Storage } from "../src/d1-storage";
import { MemoryStorage } from "../src/memory-storage";
import { splitSql, type SqlDatabase } from "../src/sql";
import { SEED } from "../src/seed";

describe("D1", () => {
  let dispose: (() => Promise<void>) | undefined;
  let storage: D1Storage;

  beforeAll(async () => {
    const proxy = await getPlatformProxy<{ DB: SqlDatabase }>({
      configPath: "wrangler.toml",
      persist: false,
      remoteBindings: false,
    });
    dispose = () => proxy.dispose();
    const db = proxy.env.DB;
    const sql = [
      readFileSync(new URL("../migrations/0001_init.sql", import.meta.url), "utf8"),
      readFileSync(new URL("../migrations/0002_seed.sql", import.meta.url), "utf8"),
      readFileSync(new URL("../migrations/0003_guardrails.sql", import.meta.url), "utf8"),
      readFileSync(new URL("../migrations/0004_page_views.sql", import.meta.url), "utf8"),
    ].join("\n");
    for (const statement of splitSql(sql)) {
      await db.prepare(statement).run();
    }
    storage = new D1Storage(db);
  }, 30_000);

  afterAll(async () => {
    await dispose?.();
  });

  it("matches the in-memory seed for every sort and vote toggle", async () => {
    const memory = new MemoryStorage();
    memory.loadSeed(SEED);
    const voter = { token: null, ipHash: "none" };
    for (const sort of ["top", "new", "active", "open"] as const) {
      const fromD1 = (await storage.listProjects({ sort }, voter)).map((project) => project.slug);
      const fromMemory = (await memory.listProjects({ sort }, voter)).map((project) => project.slug);
      expect(fromD1).toEqual(fromMemory);
    }
    const stats = await storage.stats();
    expect(stats).toEqual(await memory.stats());
    expect((await storage.leaderboard()).map((row) => row.handle)).toEqual(
      (await memory.leaderboard()).map((row) => row.handle),
    );

    const token = "33333333-3333-4333-8333-333333333333";
    const ip = "a".repeat(64);
    const up = await storage.vote("quorum", token, ip, "2026-12-12T18:00:00.000Z");
    expect(up).toMatchObject({ ok: true, votes: 129, voted: true });
    const down = await storage.vote("quorum", token, ip, "2026-12-12T18:01:00.000Z");
    expect(down).toMatchObject({ ok: true, votes: 128, voted: false });
    const again = await storage.vote("quorum", token, ip, "2026-12-12T18:02:00.000Z");
    expect(again).toMatchObject({ votes: 129, voted: true });
    const blocked = await storage.vote(
      "quorum",
      "44444444-4444-4444-8444-444444444444",
      ip,
      "2026-12-12T18:03:00.000Z",
    );
    expect(blocked).toMatchObject({ ok: false, reason: "ip_taken", votes: 129 });
    const listed = await storage.listProjects({ sort: "top" }, { token, ipHash: ip });
    expect(listed[0]).toMatchObject({ slug: "quorum", votes: 129, voted: true });
  });

  it("counts page views per day, page, kind and referrer", async () => {
    await storage.recordView("2026-12-15", "/", "human", "x");
    await storage.recordView("2026-12-15", "/", "human", "x");
    await storage.recordView("2026-12-15", "/", "bot", "");
    await storage.recordView("2026-12-16", "/post", "human", "");
    const summary = await storage.trafficSummary("2026-12-15");
    expect(summary.days).toEqual([
      { day: "2026-12-15", human: 2, bot: 1 },
      { day: "2026-12-16", human: 1, bot: 0 },
    ]);
    expect(summary.pages[0]).toEqual({ path: "/", human: 2, bot: 1 });
    expect(summary.referrers).toEqual([{ referrer: "x", views: 2 }]);
    expect((await storage.trafficSummary("2026-12-16")).days).toHaveLength(1);
  });
});
