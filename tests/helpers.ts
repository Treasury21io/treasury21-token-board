import { createApp, type AppOverrides } from "../src/app";
import { MemoryStorage } from "../src/memory-storage";
import { SEED } from "../src/seed";

export const ORIGIN = "https://treasury21.co";

export function testApp(overrides: AppOverrides = {}) {
  const storage = new MemoryStorage();
  storage.loadSeed(SEED);
  storage.loadReviewSeed();
  let now = new Date("2026-12-12T18:00:00.000Z");
  const app = createApp({
    storage,
    now: () => now,
    siteUrl: ORIGIN,
    pepper: "test-pepper",
    github: async () => ({ ok: true, licenseSpdx: "MIT" }),
    ...overrides,
  });
  return {
    app,
    storage,
    setNow(date: Date) {
      now = date;
    },
  };
}

export function headers(ip = "203.0.113.10", extra: Record<string, string> = {}): Record<string, string> {
  return {
    origin: ORIGIN,
    "cf-connecting-ip": ip,
    ...extra,
  };
}

export function postJson(app: ReturnType<typeof testApp>["app"], path: string, body: unknown, ip = "203.0.113.20") {
  return app.request(`${ORIGIN}${path}`, {
    method: "POST",
    headers: headers(ip, {
      "content-type": "application/json",
      accept: "application/json",
    }),
    body: JSON.stringify(body),
  });
}

export function projectBody(overrides: Record<string, unknown> = {}) {
  return {
    title: "Harbor Notes",
    category: "productivity",
    pitch: "A local notebook with a public file format and tests.",
    replaces: "",
    repoUrl: "https://github.com/example-org/harbor-notes",
    testCommand: "npm test",
    spec: `${"Build a local notebook from public file-format notes. ".repeat(3)}Do not copy a commercial product.`,
    cleanRoom: true,
    tasks: [{ title: "Write the storage test", acceptance: "npm test covers save and reload of one note." }],
    ...overrides,
  };
}

export function voterToken(response: Response): string {
  const cookies = typeof response.headers.getSetCookie === "function" ? response.headers.getSetCookie() : [];
  const line = cookies.find((cookie) => cookie.includes("t21_voter=")) ?? "";
  const match = /t21_voter=([^;]+)/.exec(line);
  return match?.[1] ? decodeURIComponent(match[1]) : "";
}

export function listingSlugs(html: string): string[] {
  return [...html.matchAll(/class="listing-title" href="\/project\/([a-z0-9-]+)"/g)].map((match) => match[1] ?? "");
}
