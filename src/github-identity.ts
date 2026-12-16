import type { GistOwner } from "./review-service";

const GIST_ID = /^[a-f0-9]{8,64}$/i;

export function isGistId(value: string): boolean {
  return GIST_ID.test(value);
}

export async function lookupGist(
  gistId: string,
  token: string | undefined,
  fetchImpl: typeof fetch = fetch,
): Promise<GistOwner | null> {
  if (!isGistId(gistId)) return null;
  const headers: Record<string, string> = {
    accept: "application/vnd.github+json",
    "user-agent": "treasury21-review",
    "x-github-api-version": "2022-11-28",
  };
  if (token) headers.authorization = `Bearer ${token}`;
  let response: Response;
  try {
    response = await fetchImpl(`https://api.github.com/gists/${gistId}`, { headers });
  } catch {
    return null;
  }
  if (!response.ok) return null;
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return null;
  }
  if (!payload || typeof payload !== "object") return null;
  const record = payload as { owner?: { login?: unknown; id?: unknown }; files?: unknown };
  const login = record.owner && typeof record.owner.login === "string" ? record.owner.login : "";
  const userId = record.owner && (typeof record.owner.id === "number" || typeof record.owner.id === "string") ? String(record.owner.id) : "";
  if (!login || !userId || !record.files || typeof record.files !== "object") return null;
  const parts: string[] = [];
  for (const file of Object.values(record.files as Record<string, unknown>)) {
    if (!file || typeof file !== "object") continue;
    const content = (file as { content?: unknown }).content;
    if (typeof content === "string") parts.push(content.slice(0, 20_000));
  }
  return { login, userId, text: parts.join("\n").slice(0, 40_000) };
}
