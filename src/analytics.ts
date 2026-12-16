// First-party page-view counter. No cookies, no IPs, no user agents stored.
// A request is reduced to (UTC day, page, human or bot, coarse referrer bucket) and counted.

export type ViewKind = "human" | "bot";

export interface ViewRecord {
  path: string;
  kind: ViewKind;
  referrer: string;
}

const BOT_PATTERN =
  /bot|crawl|spider|slurp|curl\/|wget|python|httpclient|headless|preview|facebookexternalhit|embedly|scan|monitor|uptime|go-http|axios|node-fetch|java\/|okhttp|libwww|php|ruby|postman|insomnia|\bhttp\b|fetch|archive|validator|lighthouse/i;

export function classifyKind(userAgent: string | null): ViewKind {
  const ua = (userAgent ?? "").trim();
  if (!ua || ua.length < 12) return "bot";
  return BOT_PATTERN.test(ua) ? "bot" : "human";
}

// Referrers collapse to a short allowlist so the table cannot be bloated with arbitrary hosts.
const KNOWN_REFERRERS: [string, string][] = [
  ["news.ycombinator.com", "hacker-news"],
  ["old.reddit.com", "reddit"],
  ["reddit.com", "reddit"],
  ["t.co", "x"],
  ["x.com", "x"],
  ["twitter.com", "x"],
  ["github.com", "github"],
  ["google.", "google"],
  ["bing.com", "bing"],
  ["duckduckgo.com", "duckduckgo"],
  ["dev.to", "dev.to"],
  ["lobste.rs", "lobsters"],
  ["producthunt.com", "product-hunt"],
  ["linkedin.com", "linkedin"],
  ["lnkd.in", "linkedin"],
  ["bsky.app", "bluesky"],
  ["mastodon.", "mastodon"],
  ["changelog.com", "changelog"],
  ["console.dev", "console"],
  ["facebook.com", "facebook"],
  ["discord.com", "discord"],
  ["slack.com", "slack"],
];

export function referrerBucket(referer: string | null, ownHost: string): string {
  if (!referer) return "";
  let host: string;
  try {
    host = new URL(referer).hostname.toLowerCase();
  } catch {
    return "";
  }
  if (!host || host === ownHost || host.endsWith(`.${ownHost}`)) return "";
  for (const [needle, bucket] of KNOWN_REFERRERS) {
    if (needle.endsWith(".") ? host.includes(needle) : host === needle || host.endsWith(`.${needle}`)) return bucket;
  }
  return "other";
}

const PAGE =
  /^\/(?:project\/[a-z0-9]+(?:-[a-z0-9]+)*|protocol\/[a-z0-9]+(?:-[a-z0-9]+)*\.txt|badge\/[a-z0-9]+(?:-[a-z0-9]+)*\.svg|c\/[a-z0-9]+(?:-[a-z0-9]+)*(?:\/results|\/tasks\/TASK-\d{6}|\/findings\/FND-\d{6}|\/protocol\.txt|\/ask\.txt|\/results\.txt)?)$/;
const FIXED_PAGES = new Set(["/", "/board", "/post", "/leaderboard", "/protocol.txt", "/ask.txt", "/results.txt"]);

// Only successful GETs of real pages are counted, so scanner noise (/.env, /wp-login.php) never
// creates rows. Slugs in the path are bounded by what exists on the board.
export function viewFor(request: Request, status: number): ViewRecord | null {
  if (request.method !== "GET" || status !== 200) return null;
  const url = new URL(request.url);
  const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, "") : url.pathname;
  if (!FIXED_PAGES.has(path) && !(path.length <= 90 && PAGE.test(path))) return null;
  return {
    path,
    kind: classifyKind(request.headers.get("user-agent")),
    referrer: referrerBucket(request.headers.get("referer"), url.hostname),
  };
}

export interface TrafficSummary {
  since: string;
  days: { day: string; human: number; bot: number }[];
  pages: { path: string; human: number; bot: number }[];
  referrers: { referrer: string; views: number }[];
}
