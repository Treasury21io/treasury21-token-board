export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function cleanLine(input: string): string {
  return input
    .normalize("NFKC")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/[ \t\f\v]+/g, " ")
    .trim();
}

export function cleanBlock(input: string): string {
  return input
    .normalize("NFKC")
    .replace(/\r\n?/g, "\n")
    .replace(/\u0000/g, "")
    .replace(/[\u0001-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{4,}/g, "\n\n\n")
    .trim();
}

export function slugify(title: string): string {
  const slug = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/g, "");
  return slug || "project";
}

export function isSlug(value: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && value.length <= 60;
}

const HANDLE = /^[a-z0-9](?:[a-z0-9]|-(?!-)){0,37}[a-z0-9]$|^[a-z0-9]$/;

export function normalizeHandle(input: string): string | null {
  const handle = cleanLine(input).toLowerCase();
  if (!HANDLE.test(handle) || handle.includes("--")) return null;
  return handle;
}

function isRepoName(value: string): boolean {
  return /^[A-Za-z0-9._-]{1,100}$/.test(value) && !value.startsWith(".") && value !== "." && value !== "..";
}

export function normalizeRepoUrl(input: string): string | null {
  let url: URL;
  try {
    url = new URL(cleanLine(input));
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
  const host = url.hostname.toLowerCase();
  if (host !== "github.com" && host !== "www.github.com") return null;
  if (url.search || url.hash) return null;
  const parts = url.pathname.split("/").filter(Boolean);
  if (parts.length !== 2) return null;
  const owner = parts[0];
  let repo = parts[1];
  if (!owner || !repo) return null;
  repo = repo.replace(/\.git$/i, "");
  if (!normalizeHandle(owner) || !isRepoName(repo)) return null;
  return `https://github.com/${owner}/${repo}`;
}

export function normalizePrUrl(input: string, repoUrl: string): string | null {
  let url: URL;
  try {
    url = new URL(cleanLine(input));
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
  const host = url.hostname.toLowerCase();
  if (host !== "github.com" && host !== "www.github.com") return null;
  if (url.search || url.hash) return null;
  const parts = url.pathname.replace(/\/+$/, "").split("/").filter(Boolean);
  if (parts.length !== 4 || parts[2]?.toLowerCase() !== "pull") return null;
  const owner = parts[0];
  const repo = parts[1];
  const number = parts[3];
  if (!owner || !repo || !number || !/^\d{1,10}$/.test(number)) return null;
  if (!normalizeHandle(owner) || !isRepoName(repo)) return null;
  let project: URL;
  try {
    project = new URL(repoUrl);
  } catch {
    return null;
  }
  const projectParts = project.pathname.split("/").filter(Boolean);
  if (owner.toLowerCase() !== projectParts[0]?.toLowerCase()) return null;
  if (repo.toLowerCase() !== projectParts[1]?.toLowerCase()) return null;
  return `https://github.com/${owner}/${repo}/pull/${number}`;
}

export function normalizeTestCommand(input: string): string | null {
  const command = cleanLine(input);
  if (command.length < 2 || command.length > 120) return null;
  if (!/^[A-Za-z0-9 ._/:=@+-]+$/.test(command)) return null;
  return command;
}

export function likeContains(query: string): string {
  const escaped = query.toLowerCase().replace(/[\\%_]/g, (character) => `\\${character}`);
  return `%${escaped}%`;
}

export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function repoLabel(url: string): string {
  try {
    const parts = new URL(url).pathname.split("/").filter(Boolean);
    if (parts[0] && parts[1]) return `${parts[0]}/${parts[1]}`;
  } catch {
    return url;
  }
  return url;
}

export function progressTenths(merged: number, total: number): number {
  if (total <= 0) return 0;
  return Math.max(0, Math.min(10, Math.round((merged / total) * 10)));
}
