import { normalizeRepoUrl } from "./text";

export const GITHUB_USER_AGENT = "treasury21-board";

export const OSI_LICENSES = [
  "MIT",
  "Apache-2.0",
  "GPL-2.0",
  "GPL-2.0-only",
  "GPL-2.0-or-later",
  "GPL-3.0",
  "GPL-3.0-only",
  "GPL-3.0-or-later",
  "AGPL-3.0",
  "AGPL-3.0-only",
  "AGPL-3.0-or-later",
  "LGPL-2.1",
  "LGPL-2.1-only",
  "LGPL-2.1-or-later",
  "LGPL-3.0",
  "LGPL-3.0-only",
  "LGPL-3.0-or-later",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "MPL-2.0",
  "ISC",
  "Unlicense",
  "CC0-1.0",
  "Zlib",
  "BSL-1.0",
] as const;

const OSI = new Set<string>(OSI_LICENSES);

export function isOsiLicense(spdx: string): boolean {
  return OSI.has(spdx);
}

export type RepoCheck =
  | { ok: true; licenseSpdx: string }
  | { ok: false; reason: "missing" | "unlicensed" | "rate_limit" | "unavailable"; message: string };

export type GithubVerifier = (repoUrl: string) => Promise<RepoCheck>;

export const GITHUB_MESSAGES = {
  missing: "That GitHub repository is missing or private. Post a public repo.",
  unlicensed:
    "That repository needs a recognized OSI open-source license, such as MIT, Apache-2.0, GPL-3.0, or MPL-2.0.",
  rate_limit: "GitHub is rate-limiting license checks right now. Try again in a few minutes.",
  unavailable: "Could not reach GitHub to verify that repository. Try again.",
} as const;

export async function verifyGithubRepo(repoUrl: string, fetchImpl: typeof fetch = fetch): Promise<RepoCheck> {
  const normalized = normalizeRepoUrl(repoUrl);
  if (!normalized) return { ok: false, reason: "missing", message: GITHUB_MESSAGES.missing };
  const parts = new URL(normalized).pathname.split("/").filter(Boolean);
  const owner = parts[0];
  const repo = parts[1];
  if (!owner || !repo) return { ok: false, reason: "missing", message: GITHUB_MESSAGES.missing };

  let response: Response;
  try {
    response = await fetchImpl(`https://api.github.com/repos/${owner}/${repo}`, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": GITHUB_USER_AGENT,
      },
    });
  } catch {
    return { ok: false, reason: "unavailable", message: GITHUB_MESSAGES.unavailable };
  }

  if (response.status === 404) return { ok: false, reason: "missing", message: GITHUB_MESSAGES.missing };
  if (response.status === 403 || response.status === 429) {
    const remaining = response.headers.get("x-ratelimit-remaining");
    const body = await response.text();
    if (response.status === 429 || remaining === "0" || /rate limit/i.test(body)) {
      return { ok: false, reason: "rate_limit", message: GITHUB_MESSAGES.rate_limit };
    }
    return { ok: false, reason: "unavailable", message: GITHUB_MESSAGES.unavailable };
  }
  if (!response.ok) return { ok: false, reason: "unavailable", message: GITHUB_MESSAGES.unavailable };

  let license = "";
  try {
    const payload = (await response.json()) as { license?: { spdx_id?: string | null } | null };
    license = payload.license?.spdx_id ?? "";
  } catch {
    return { ok: false, reason: "unavailable", message: GITHUB_MESSAGES.unavailable };
  }
  if (!license || license === "NOASSERTION" || !isOsiLicense(license)) {
    return { ok: false, reason: "unlicensed", message: GITHUB_MESSAGES.unlicensed };
  }
  return { ok: true, licenseSpdx: license };
}
