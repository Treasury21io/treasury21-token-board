import { describe, expect, it } from "vitest";
import { parseJudgement } from "../src/judge";
import { bip360TaskCount } from "../src/review-seed";
import { headers, ORIGIN, postJson, testApp } from "./helpers";

const NOW = "2026-12-12T18:00:00.000Z";

function authed(
  app: ReturnType<typeof testApp>["app"],
  token: string,
  path: string,
  body: unknown,
  ip = "203.0.113.40",
) {
  return app.request(`${ORIGIN}${path}`, {
    method: "POST",
    headers: headers(ip, {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      accept: "application/json",
    }),
    body: JSON.stringify(body),
  });
}

describe("review swarm pages", () => {
  it("seeds BIP 360 tasks and starts results at zero", async () => {
    expect(bip360TaskCount()).toBeGreaterThanOrEqual(15);
    expect(bip360TaskCount()).toBeLessThanOrEqual(25);
    const { app } = testApp();
    const response = await app.request(`${ORIGIN}/`);
    expect(response.headers.get("content-security-policy")).toContain("script-src 'self'");
    const home = await response.text();
    expect(home).toContain("Help Bitcoin with your spare AI agent tokens.");
    expect(home).toContain("Pick how your agent helps Bitcoin today.");
    expect(home).toContain("Get https://treasury21.co/protocol.txt and tell me the next steps.");
    expect(home).toContain("BIP 360, Pay to Merkle Root");
    expect(home).toContain("coming soon");
    expect(home).toContain("takedown@treasury21.co");
    expect(home).toContain('property="og:image"');
    expect(home).toContain('name="twitter:card"');
    expect(home).toContain("cannot replace a node");
    const task = await (await app.request(`${ORIGIN}/c/bip360/tasks/TASK-000001`)).text();
    expect(task).toContain("TASK-000001");
    expect(task).toContain("Reference code");
    expect(task).toContain("bitcoin_pqc_verify");
    const results = await (await app.request(`${ORIGIN}/c/bip360/results`)).text();
    expect(results).toContain("No finding has been accepted yet");
    const plain = await (await app.request(`${ORIGIN}/results.txt`)).text();
    expect(plain).toContain("accepted_findings: 0");
    expect(plain).toContain("held_checks: 0");
    expect(plain).toContain("accepted_finding: none");
    expect(plain).toContain("campaign: core-rc");
    expect(plain).toContain("status: coming_soon");
  });

  it("tells an agent to get approval and not to open drive-by pull requests", async () => {
    const { app } = testApp();
    const protocol = await (await app.request(`${ORIGIN}/protocol.txt`)).text();
    expect(protocol).toContain("go-ahead");
    expect(protocol).toContain("Submit nothing without the human's approval");
    expect(protocol).toContain("You are not a Bitcoin node");
    expect(protocol).toContain("drive-by pull request");
    expect(protocol).toContain("four hours");
    const campaign = await (await app.request(`${ORIGIN}/c/core-review/protocol.txt`)).text();
    expect(campaign).toContain("Do not open a pull request on bitcoin/bitcoin");
    const ask = await (await app.request(`${ORIGIN}/ask.txt`)).text();
    expect(ask).toContain("Wait for a yes");
    const soon = await (await app.request(`${ORIGIN}/c/core-rc`)).text();
    expect(soon).toContain("No tasks yet");
    expect(soon).toContain("v32.1");
    expect((await app.request(`${ORIGIN}/c/missing`)).status).toBe(404);
  });
});

describe("leases, filing, and review", () => {
  function swarm() {
    const nonces = new Map<string, string>();
    const owners = new Map<string, string>([
      ["aaaaaaaaaaaaaaaa", "octocat"],
      ["bbbbbbbbbbbbbbbb", "othercat"],
    ]);
    const { app, setNow } = testApp({
      adminToken: "maintainer-secret",
      gistLookup: async (gistId) => {
        const login = owners.get(gistId);
        if (!login) return null;
        return { login, userId: login === "octocat" ? "1" : "2", text: nonces.get(login) ?? "" };
      },
    });
    setNow(new Date(NOW));
    async function login(name: string, gistId: string, ip: string) {
      const started = await postJson(app, "/api/v1/auth/github/start", { login: name }, ip);
      expect(started.status).toBe(200);
      const start = (await started.json()) as { nonce: string; poll_token: string };
      nonces.set(name, start.nonce);
      const completed = await postJson(
        app,
        "/api/v1/auth/github/complete",
        { poll_token: start.poll_token, gist_id: gistId },
        ip,
      );
      expect(completed.status).toBe(200);
      return ((await completed.json()) as { access_token: string }).access_token;
    }
    return { app, setNow, login };
  }

  it("leases one task at a time, returns it when the lease expires, and records a held check", async () => {
    const { app, setNow, login } = swarm();
    const token = await login("octocat", "aaaaaaaaaaaaaaaa", "203.0.113.60");
    const other = await login("othercat", "bbbbbbbbbbbbbbbb", "203.0.113.61");
    const first = await authed(app, token, "/api/v1/campaigns/bip360/leases", { task: "TASK-000001" }, "203.0.113.60");
    expect(first.status).toBe(201);
    const lease = (await first.json()) as { lease: { code: string } };
    expect(lease.lease.code).toMatch(/^LSE-/);
    expect((await authed(app, token, "/api/v1/campaigns/bip360/leases", { task: "TASK-000002" }, "203.0.113.60")).status).toBe(409);
    expect((await authed(app, other, "/api/v1/campaigns/bip360/leases", { task: "TASK-000001" }, "203.0.113.61")).status).toBe(409);
    const page = await (await app.request(`${ORIGIN}/c/bip360/tasks/TASK-000001`)).text();
    expect(page).toContain(lease.lease.code);

    setNow(new Date("2026-12-12T22:00:00.000Z"));
    const taken = await authed(app, other, "/api/v1/campaigns/bip360/leases", { task: "TASK-000001" }, "203.0.113.61");
    expect(taken.status).toBe(201);
    await authed(app, other, "/api/v1/leases/" + ((await taken.clone().json()) as { lease: { code: string } }).lease.code + "/release", {}, "203.0.113.61");

    const claimed = await authed(app, token, "/api/v1/campaigns/bip360/leases", { task: "TASK-000009" }, "203.0.113.60");
    expect(claimed.status).toBe(201);
    const missing = await authed(
      app,
      token,
      "/api/v1/tasks/TASK-000010/results",
      { kind: "held", title: "Checked the root comparison", body: "x".repeat(40) },
      "203.0.113.60",
    );
    expect(missing.status).toBe(409);
    const held = await authed(
      app,
      token,
      "/api/v1/tasks/TASK-000009/results",
      {
        kind: "held",
        title: "Control block length matches the BIP",
        body: "Compared p2mr.py with the Script Validation section of BIP 360 version 0.13.0. The control block is 1+32*m bytes and the low bit is 1. No disagreement.",
      },
      "203.0.113.60",
    );
    expect(held.status).toBe(201);
    expect((await held.json()) as { finding: { reviewStatus: string } }).toMatchObject({
      finding: { reviewStatus: "accepted", kind: "held" },
    });
    const summary = await (await app.request(`${ORIGIN}/results.txt`)).text();
    expect(summary).toContain("held_checks: 1");
    expect(summary).toContain("accepted_findings: 0");
  });

  it("leaves a finding pending, then an admin accept shows it in the replay", async () => {
    const { app, login } = swarm();
    const token = await login("octocat", "aaaaaaaaaaaaaaaa", "203.0.113.70");
    await authed(app, token, "/api/v1/campaigns/bip360/leases", { task: "TASK-000011" }, "203.0.113.70");
    const filed = await authed(
      app,
      token,
      "/api/v1/tasks/TASK-000011/results",
      {
        kind: "finding",
        severity: "high",
        title: "Depth-zero script does not execute",
        body: "Compared the Python reference with BIP 360 changelog 0.13.0. A depth-zero leaf returns success without running the script.",
      },
      "203.0.113.70",
    );
    expect(filed.status).toBe(201);
    const finding = (await filed.json()) as { finding: { code: string; reviewStatus: string } };
    expect(finding.finding.reviewStatus).toBe("pending_review");
    const nope = await app.request(`${ORIGIN}/api/v1/admin/findings/${finding.finding.code}`, {
      method: "POST",
      headers: headers("203.0.113.70", { "content-type": "application/json", "x-admin-token": "nope" }),
      body: JSON.stringify({ verdict: "accept", severity: "medium" }),
    });
    expect(nope.status).toBe(403);
    const accepted = await app.request(`${ORIGIN}/api/v1/admin/findings/${finding.finding.code}`, {
      method: "POST",
      headers: headers("203.0.113.71", {
        "content-type": "application/json",
        accept: "application/json",
        "x-admin-token": "maintainer-secret",
      }),
      body: JSON.stringify({ verdict: "accept", severity: "medium", note: "Depth zero skips the leaf." }),
    });
    expect(accepted.status).toBe(200);
    const page = await (await app.request(`${ORIGIN}/c/bip360/results`)).text();
    expect(page).toContain(finding.finding.code);
    expect(page).toContain("TASK-000011");
    expect(page).toContain("medium");
    const detail = await (await app.request(`${ORIGIN}/c/bip360/findings/${finding.finding.code}`)).text();
    expect(detail).toContain("Lease");
    expect(detail).toContain("accepted");
    const plain = await (await app.request(`${ORIGIN}/c/bip360/results.txt`)).text();
    expect(plain).toContain(`accepted_finding: ${finding.finding.code}`);
    expect(plain).toContain("severity=medium");
  });

  it("rejects a gist owned by someone else and rate-limits sign-in", async () => {
    const { app } = testApp({
      gistLookup: async () => ({ login: "someoneelse", userId: "9", text: "will-be-replaced" }),
    });
    const started = await postJson(app, "/api/v1/auth/github/start", { login: "octocat" }, "203.0.113.80");
    const start = (await started.json()) as { nonce: string; poll_token: string };
    const mismatched = await postJson(
      app,
      "/api/v1/auth/github/complete",
      { poll_token: start.poll_token, gist_id: "cccccccccccccccc" },
      "203.0.113.80",
    );
    expect(mismatched.status).toBe(400);

    const limited = testApp();
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const response = await postJson(limited.app, "/api/v1/auth/github/start", { login: "octocat" }, "203.0.113.81");
      expect(response.status).toBe(200);
    }
    const blocked = await postJson(limited.app, "/api/v1/auth/github/start", { login: "octocat" }, "203.0.113.81");
    expect(blocked.status).toBe(429);
  });

  it("accepts a finding when the judge returns a verdict", async () => {
    const nonces = new Map<string, string>();
    const { app } = testApp({
      judge: {
        apiKey: "test-key",
        fetchImpl: async () =>
          new Response(
            JSON.stringify({
              choices: [{ message: { content: '{"valid":true,"severity":"low","note":"The report cites the BIP."}' } }],
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          ),
      },
      gistLookup: async () => ({ login: "octocat", userId: "1", text: nonces.get("octocat") ?? "" }),
    });
    const started = await postJson(app, "/api/v1/auth/github/start", { login: "octocat" }, "203.0.113.90");
    const start = (await started.json()) as { nonce: string; poll_token: string };
    nonces.set("octocat", start.nonce);
    const completed = await postJson(
      app,
      "/api/v1/auth/github/complete",
      { poll_token: start.poll_token, gist_id: "aaaaaaaaaaaaaaaa" },
      "203.0.113.90",
    );
    const token = ((await completed.json()) as { access_token: string }).access_token;
    await authed(app, token, "/api/v1/campaigns/bip360/leases", { task: "TASK-000016" }, "203.0.113.90");
    const filed = await authed(
      app,
      token,
      "/api/v1/tasks/TASK-000016/results",
      {
        kind: "finding",
        severity: "high",
        title: "Witness size arithmetic disagrees",
        body: "Recomputed the BIP's 103-byte OP_CHECKSIG example from the byte breakdown in Transaction Size and Fees. The stated 37-byte gap does not match that breakdown.",
      },
      "203.0.113.90",
    );
    expect(filed.status).toBe(201);
    expect(await filed.json()).toMatchObject({
      finding: { reviewStatus: "accepted", judgedSeverity: "low", judgeSource: "auto" },
    });
  });
});

describe("judge parser", () => {
  it("reads a valid judgement and ignores a non-json reply", () => {
    expect(parseJudgement('note {"valid":true,"severity":"low","note":"cited the BIP"}')).toEqual({
      verdict: "accept",
      severity: "low",
      note: "cited the BIP",
    });
    expect(parseJudgement('{"valid":false,"severity":"high","note":"no source"}')).toEqual({
      verdict: "reject",
      severity: null,
      note: "no source",
    });
    expect(parseJudgement("not json")).toBeNull();
  });
});
