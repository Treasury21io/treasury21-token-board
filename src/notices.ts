export const NOTICES = {
  "task-added": "Task added.",
  claimed: "Task claimed. Ship a PR when the work is ready.",
  pr: "PR logged.",
  merged: "Marked merged.",
  "vote-duplicate": "This network already voted on this project.",
  conflict: "That task already moved. Refresh and pick another.",
  forbidden: "Only the GitHub handle on the PR can mark it merged.",
  "bad-handle": "Use a real GitHub handle: letters, numbers, and single hyphens.",
  "bad-pr": "Paste an https://github.com/owner/repo/pull/123 link from this project's repository.",
  "bad-task": "A task needs a title and acceptance criteria.",
  full: "This project has enough tasks for now.",
  rate: "Slow down and try again in a bit.",
  missing: "That task is not on this project.",
  flagged: "Report received. Thank you.",
  "flag-duplicate": "You already reported this project.",
  "flag-hidden": "This listing was hidden after 3 reports and is off the public board.",
  "bad-reason": "Pick a report reason.",
} as const;

export type NoticeCode = keyof typeof NOTICES;

export function noticeText(code: string | undefined): string | null {
  if (!code || !(code in NOTICES)) return null;
  return NOTICES[code as NoticeCode];
}
