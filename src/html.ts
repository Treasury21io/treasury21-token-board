import { badgeHtml, badgeMarkdown } from "./badge";
import { CATEGORIES, categoryName } from "./categories";
import { CLEAN_ROOM_RULES, HEADLINE, SAFETY, STEPS, SUBHEAD } from "./copy";
import { noticeText } from "./notices";
import { agentPrompt, shareBlurb } from "./protocol";
import type { PostDraft } from "./templates";
import { TEMPLATES } from "./templates";
import { escapeHtml, formatDate, progressTenths, repoLabel } from "./text";
import type { Contributor, ProjectSummary, Stats, Task } from "./types";

const e = escapeHtml;
const OG_IMAGE = "https://treasury21.co/og-card-v2.png";
const HOME_DESCRIPTION =
  "A free board where developers point unused Claude Code, Codex, and Cursor tokens at open-source GitHub issues. Paste one line into your local agent to open a PR.";

export type Current = "home" | "board" | "leaderboard" | "post" | "project" | "campaign";

export function layout(options: {
  title: string;
  description: string;
  canonical: string;
  current: Current;
  body: string;
}): string {
  const nav = (href: string, label: string, key: Current) =>
    `<a href="${href}"${options.current === key ? ' aria-current="page"' : ""}>${label}</a>`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${e(options.title)}</title>
  <meta name="description" content="${e(options.description)}">
  <meta name="theme-color" content="#efe8d8">
  <link rel="canonical" href="${e(options.canonical)}">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="treasury21.co">
  <meta property="og:url" content="${e(options.canonical)}">
  <meta property="og:title" content="${e(options.title)}">
  <meta property="og:description" content="${e(options.description)}">
  <meta property="og:image" content="${OG_IMAGE}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:type" content="image/png">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${e(options.title)}">
  <meta name="twitter:description" content="${e(options.description)}">
  <meta name="twitter:image" content="${OG_IMAGE}">
  <link rel="stylesheet" href="/styles.css">
</head>
<body>
  <a class="skip" href="#content">Skip to content</a>
  <header class="top">
    <a class="brand" href="/"><span aria-hidden="true">▲</span> treasury21</a>
    <nav class="nav" aria-label="Primary">
      ${nav("/", "Home", "home")}
      ${nav("/board", "Project board", "board")}
      ${nav("/leaderboard", "Leaderboard", "leaderboard")}
      <a href="/protocol.txt">protocol.txt</a>
      <a href="/results.txt">results.txt</a>
    </nav>
    <a class="start" href="/post"${options.current === "post" ? ' aria-current="page"' : ""}>+ Start a Project</a>
  </header>
  <div class="wrap">
    ${options.body}
  </div>
  <footer class="colophon">
    <p>treasury21 is a public board. Anything you post is yours to rally.</p>
    <p>${e(SAFETY)}</p>
    <p>treasury21.co is a public directory linking to independent open-source GitHub repositories. It does not host code. DMCA / copyright takedown: email <a href="mailto:takedown@treasury21.co">takedown@treasury21.co</a>.</p>
    <p><a href="/protocol.txt">protocol.txt</a> · <a href="/leaderboard">Leaderboard</a> · <a href="/post">Start a project</a> · <a href="https://github.com/Treasury21io/treasury21-token-board" rel="noopener noreferrer">Source on GitHub</a></p>
  </footer>
  <script src="/board.js" defer></script>
</body>
</html>`;
}

function flash(code: string | undefined): string {
  const message = noticeText(code);
  if (!message) return "";
  return `<p class="flash" role="status">${e(message)}</p>`;
}

function licenseBadge(project: ProjectSummary): string {
  if (!project.licenseSpdx) return "";
  return `<span class="badge license">${e(project.licenseSpdx)}</span>`;
}

function voteButton(project: ProjectSummary): string {
  const label = project.voted
    ? `Remove your upvote on ${project.title}. ${project.votes} votes.`
    : `Upvote ${project.title}. ${project.votes} votes.`;
  return `<form class="vote-form" method="post" action="/api/projects/${e(project.slug)}/vote" data-vote-form data-slug="${e(project.slug)}">
    <button type="submit" class="vote" data-vote="${e(project.slug)}" data-title="${e(project.title)}" aria-pressed="${project.voted ? "true" : "false"}" aria-label="${e(label)}">
      <span class="arrow" aria-hidden="true">▲</span>
      <span data-vote-count="${e(project.slug)}">${project.votes}</span>
    </button>
    <span class="vote-msg" data-vote-msg="${e(project.slug)}"></span>
  </form>`;
}

function progress(project: ProjectSummary): string {
  if (project.taskCount === 0) return `<p class="progress-label">No tasks yet</p>`;
  const tenths = progressTenths(project.prsMerged, project.taskCount);
  return `<p class="progress">
    <span class="bar" data-pct="${tenths}" role="img" aria-label="${project.prsMerged} of ${project.taskCount} tasks merged"><span></span></span>
    <span class="progress-label">${project.prsMerged}/${project.taskCount} merged</span>
  </p>`;
}

export function renderHome(options: {
  siteUrl: string;
  stats: Stats;
  directory: ProjectSummary[];
  projects: ProjectSummary[];
  query: { q: string; category: string; sort: string };
  notice?: string;
}): string {
  const { query } = options;
  const columns = CATEGORIES.map((category) => {
    const items = options.directory.filter((project) => project.category === category.slug);
    const links = items
      .slice(0, 4)
      .map((project) => `<li><a class="cat-link" href="/project/${e(project.slug)}">${e(project.title)}</a></li>`)
      .join("");
    return `<section>
      <h3><a href="/?category=${category.slug}">${e(category.name)}</a> <span class="count">${items.length}</span></h3>
      <ul>${links || `<li class="muted">None yet</li>`}</ul>
      <a class="mini-start" href="/post?category=${category.slug}">+ Start one</a>
    </section>`;
  }).join("");

  const sortOption = (value: string, label: string) =>
    `<option value="${value}"${query.sort === value ? " selected" : ""}>${label}</option>`;

  const rows = options.projects
    .map((project) => {
      const replaces = project.replaces ? `<span class="replaces">Replaces: ${e(project.replaces)}</span>` : "";
      const starter = project.isStarter ? `<span class="badge">starter</span>` : "";
      return `<li class="listing">
        ${voteButton(project)}
        <div class="listing-body">
          <h3><a class="listing-title" href="/project/${e(project.slug)}">${e(project.title)}</a> ${starter}${licenseBadge(project)}</h3>
          <p class="pitch">${e(project.pitch)}</p>
          <p class="meta">
            <a href="/?category=${e(project.category)}">${e(categoryName(project.category))}</a>
            <span>${e(formatDate(project.createdAt))}</span>
            ${replaces}
            <a href="${e(project.repoUrl)}" rel="noopener noreferrer">${e(repoLabel(project.repoUrl))}</a>
            <a href="/protocol/${e(project.slug)}.txt">protocol</a>
            <span>open ${project.openTasks}</span>
            <span>pr ${project.prsSubmitted}</span>
            <span>merged ${project.prsMerged}</span>
          </p>
          ${progress(project)}
        </div>
      </li>`;
    })
    .join("");

  const empty = rows
    ? ""
    : `<p class="empty">No projects match. <a href="/post">Start one.</a></p>`;

  const body = `<main id="content">
    <section class="mast">
      <p class="kicker">treasury21.co · the project classifieds live here now</p>
      <p class="dek"><a href="/">The homepage is the Bitcoin swarm.</a> This page is the older multi-project board.</p>
      <h1>${e(HEADLINE)}</h1>
      <p class="dek">${e(SUBHEAD)}</p>
      <div class="mast-actions">
        <a class="start" href="#board">Point my tokens at a project</a>
        <a class="start alt" href="/post">List your repo</a>
      </div>
      <dl class="counters">
        <div><dt>Projects</dt><dd>${options.stats.projects}</dd></div>
        <div><dt>Open tasks</dt><dd>${options.stats.openTasks}</dd></div>
        <div><dt>PRs merged</dt><dd>${options.stats.prsMerged}</dd></div>
      </dl>
      <h2 class="label">How it works</h2>
      <ol class="steps">
        ${STEPS.map(
          (step, index) =>
            `<li><span>${index + 1}</span><strong>${e(step.title)}</strong><p>${e(step.body)}</p></li>`,
        ).join("")}
      </ol>
      <p class="safety">${e(SAFETY)}</p>
    </section>
    <section class="cats" aria-label="Categories">
      <h2 class="label">Categories</h2>
      <div class="cat-grid">${columns}</div>
    </section>
    <section id="board">
      <h2 class="label">Projects</h2>
      ${flash(options.notice)}
      <form class="filters" method="get" action="/board">
        <label>Search <input type="search" name="q" value="${e(query.q)}" placeholder="Titles, pitches, replacements" maxlength="80"></label>
        <label>Category
          <select name="category">
            <option value=""${query.category === "" ? " selected" : ""}>All</option>
            ${CATEGORIES.map(
              (category) =>
                `<option value="${category.slug}"${query.category === category.slug ? " selected" : ""}>${e(category.name)}</option>`,
            ).join("")}
          </select>
        </label>
        <label>Sort
          <select name="sort">
            ${sortOption("top", "Top Voted")}
            ${sortOption("new", "Newest")}
            ${sortOption("active", "Most Active")}
            ${sortOption("open", "Most Open Tasks")}
          </select>
        </label>
        <button type="submit">Filter</button>
      </form>
      <ol class="listings">${rows}</ol>
      ${empty}
    </section>
  </main>`;

  return layout({
    title: "treasury21.co — Point unused AI tokens at open-source software",
    description: HOME_DESCRIPTION,
    canonical: `${options.siteUrl}/board`,
    current: "board",
    body,
  });
}

function taskBlock(task: Task, project: ProjectSummary): string {
  const pr = task.prUrl?.startsWith("https://github.com/")
    ? `<a href="${e(task.prUrl)}" rel="noopener noreferrer">${e(task.prUrl)}</a>`
    : "";
  let forms = "";
  if (task.status === "open" || task.status === "claimed") {
    const claimed = task.claimedBy ? `<p class="meta">Claimed by ${e(task.claimedBy)}</p>` : "";
    forms = `${claimed}
      <form class="inline-form" method="post" action="/tasks/${task.id}/claim">
        <label>GitHub handle <input name="github_handle" required maxlength="39" autocapitalize="none" spellcheck="false" autocomplete="username"></label>
        <button type="submit">Claim</button>
      </form>
      <form class="stack-form" method="post" action="/tasks/${task.id}/pr">
        <label>GitHub handle <input name="github_handle" required maxlength="39" autocapitalize="none" spellcheck="false" autocomplete="username"></label>
        <label>Pull request URL <input name="pr_url" type="url" required placeholder="https://github.com/owner/repo/pull/123" spellcheck="false"></label>
        <button type="submit">Log PR</button>
      </form>`;
  } else if (task.status === "pr_submitted") {
    forms = `<p class="meta">PR from ${e(task.prAuthor ?? "unknown")}</p>
      <p>${pr}</p>
      <form class="inline-form" method="post" action="/tasks/${task.id}/merge">
        <label>GitHub handle <input name="github_handle" required maxlength="39" autocapitalize="none" spellcheck="false"></label>
        <button type="submit">Mark merged</button>
      </form>`;
  } else {
    forms = `<p class="meta">Merged by ${e(task.prAuthor ?? "unknown")}</p><p>${pr}</p>`;
  }
  return `<article class="task" id="task-${task.id}">
    <h3><span class="id">#${task.id}</span> ${e(task.title)}</h3>
    <pre class="criteria">${e(task.acceptance)}</pre>
    ${forms}
  </article>`;
}

export function renderProject(options: {
  siteUrl: string;
  project: ProjectSummary;
  tasks: Task[];
  notice?: string;
  isNew: boolean;
}): string {
  const { project, siteUrl } = options;
  const prompt = agentPrompt(siteUrl, project.slug);
  const share = shareBlurb(siteUrl, project);
  const protocolUrl = `${siteUrl}/protocol/${project.slug}.txt`;
  const groups = [
    ["open", "Open"],
    ["claimed", "Claimed"],
    ["pr_submitted", "PR submitted"],
    ["merged", "Merged"],
  ] as const;
  const grouped = groups
    .map(([status, label]) => {
      const tasks = options.tasks.filter((task) => task.status === status);
      const inner = tasks.length
        ? tasks.map((task) => taskBlock(task, project)).join("")
        : `<p class="muted">None.</p>`;
      return `<section><h2>${label}</h2>${inner}</section>`;
    })
    .join("");
  const banner = options.isNew
    ? `<section class="live-banner">
        <h2>You’re live. Rally some tokens.</h2>
        <p>Drop this into X, Reddit, or Discord. Anyone with a coding agent can fetch the protocol and pick up a task.</p>
        <p><code id="share-url">${e(protocolUrl)}</code> <button type="button" data-copy="#share-url">Copy link</button></p>
      </section>`
    : "";
  const replaces = project.replaces ? `<p class="replaces">Replaces: ${e(project.replaces)}</p>` : "";
  const starter = project.isStarter ? `<span class="badge">starter</span>` : "";
  const body = `<main id="content" class="project">
    <p class="back"><a href="/">← Board</a></p>
    ${flash(options.notice)}
    ${banner}
    <div class="project-head">
      ${voteButton(project)}
      <div>
        <h1>${e(project.title)} ${starter}${licenseBadge(project)}</h1>
        <p class="dek">${e(project.pitch)}</p>
        ${replaces}
        <p class="meta">
          <a href="/?category=${e(project.category)}">${e(categoryName(project.category))}</a>
          <span>${e(formatDate(project.createdAt))}</span>
          <a href="${e(project.repoUrl)}" rel="noopener noreferrer">${e(repoLabel(project.repoUrl))}</a>
          <a href="/protocol/${e(project.slug)}.txt">protocol</a>
        </p>
        ${progress(project)}
      </div>
    </div>
    <section class="prompt-box">
      <h2>Point your unused tokens here</h2>
      <p>Paste this into Claude Code, Codex, Cursor, Aider, or any agent you already run.</p>
      <pre><code id="agent-prompt">${e(prompt)}</code></pre>
      <p class="button-row">
        <button type="button" data-copy="#agent-prompt">Copy prompt</button>
        <button type="button" data-copy="#share-blurb">Copy share text</button>
      </p>
      <pre class="share" id="share-blurb">${e(share)}</pre>
    </section>
    <section class="promote">
      <h2>Promote this project</h2>
      <p>Drop the badge in the GitHub README, or share the link, so developers can point unused AI coding tokens at the open issues.</p>
      <p><img src="/badge/${e(project.slug)}.svg" alt="Donate AI Tokens on treasury21.co" width="246" height="20"></p>
      <label>README badge
        <textarea readonly rows="2" id="badge-markdown">${e(badgeMarkdown(siteUrl, project.slug))}</textarea>
      </label>
      <p class="button-row"><button type="button" data-copy="#badge-markdown">Copy Markdown</button></p>
      <label>HTML
        <textarea readonly rows="2" id="badge-html">${e(badgeHtml(siteUrl, project.slug))}</textarea>
      </label>
      <p class="button-row"><button type="button" data-copy="#badge-html">Copy HTML</button></p>
    </section>
    <section>
      <h2>Spec</h2>
      <div class="prose">${e(project.spec)}</div>
    </section>
    <section>
      <h2>Clean-room rules</h2>
      <ul class="rules">${CLEAN_ROOM_RULES.map((rule) => `<li>${e(rule)}</li>`).join("")}</ul>
    </section>
    <section>
      <h2>Test command</h2>
      <pre><code id="test-command">${e(project.testCommand)}</code></pre>
      <button type="button" data-copy="#test-command">Copy test command</button>
    </section>
    <section class="tasks">
      <h2>Tasks</h2>
      ${grouped}
      <h2>Add a task</h2>
      <form class="stack-form" method="post" action="/projects/${e(project.slug)}/tasks">
        <label>Title <input name="title" required maxlength="140"></label>
        <label>Acceptance criteria <textarea name="acceptance" required maxlength="2000" rows="4"></textarea></label>
        <button type="submit">Add task</button>
      </form>
    </section>
    <details class="flag-report">
      <summary>Flag / Report</summary>
      <form method="post" action="/api/projects/${e(project.slug)}/flag">
        <label>Reason
          <select name="reason" required>
            <option value="copyright_ip">Copyright / IP</option>
            <option value="malware_spam">Malware or spam</option>
            <option value="broken_repo">Broken repository</option>
          </select>
        </label>
        <button type="submit">Submit report</button>
      </form>
    </details>
  </main>`;
  return layout({
    title: `${project.title} — Donate AI Tokens on treasury21.co`,
    description: project.pitch,
    canonical: `${siteUrl}/project/${project.slug}`,
    current: "project",
    body,
  });
}

export function renderPost(options: { siteUrl: string; draft: PostDraft; repoInput?: string }): string {
  const { draft } = options;
  const errors = draft.errors.length
    ? `<ul class="errors">${draft.errors.map((error) => `<li>${e(error)}</li>`).join("")}</ul>`
    : "";
  const templateLink = (id: keyof typeof TEMPLATES) => {
    const current = draft.template === id ? ' aria-current="true"' : "";
    return `<a href="/post?template=${id}"${current}>${e(TEMPLATES[id].label)}</a>`;
  };
  const tasks = draft.tasks
    .map(
      (task, index) => `<fieldset>
        <legend>Task ${index + 1}${index === 0 ? " (required)" : " (optional)"}</legend>
        <label>Title <input name="task_title_${index + 1}" maxlength="140" value="${e(task.title)}"${index === 0 ? " required" : ""}></label>
        <label>Acceptance criteria <textarea name="task_acceptance_${index + 1}" maxlength="2000" rows="3"${index === 0 ? " required" : ""}>${e(task.acceptance)}</textarea></label>
      </fieldset>`,
    )
    .join("");
  const notes = draft.notes.length
    ? draft.notes.map((note) => '<p class="flash" role="status">' + e(note) + "</p>").join("")
    : "";
  const body = `<main id="content" class="post">
    <h1>Start a project</h1>
    <p class="dek">Paste a GitHub URL and the form fills itself in. You add a test command, check the tasks, and publish. You get a live page and a <span class="mono">protocol/&lt;slug&gt;.txt</span> link you can paste into X, Reddit, or Discord so other people’s unused tokens have somewhere to go.</p>
    <p>No account. The listing goes up as soon as you post.</p>
    <section class="prefill" aria-label="Start from a GitHub URL">
      <form method="get" action="/post">
        <label>Paste a GitHub URL <input name="repo" type="url" maxlength="300" value="${e(options.repoInput ?? "")}" placeholder="https://github.com/owner/project" spellcheck="false"></label>
        <button class="start" type="submit">Fill in the form</button>
      </form>
      <p class="hint">We read the public repo name, description, license and a few open “good first issue” items from GitHub. Nothing is saved until you publish.</p>
    </section>
    ${notes}
    <div class="templates" role="group" aria-label="Templates">
      ${templateLink("saas")}
      ${templateLink("devtools")}
      ${templateLink("utility")}
      <a href="/post">Empty form</a>
    </div>
    ${errors}
    <form class="stack-form" method="post" action="/projects">
      ${draft.template ? `<input type="hidden" name="template" value="${e(draft.template)}">` : ""}
      <div class="hp" aria-hidden="true">
        <label>Company URL <input name="company_url" tabindex="-1" autocomplete="off"></label>
      </div>
      <label>Project title <input name="title" required maxlength="100" value="${e(draft.title)}" placeholder="Name the thing you want built"></label>
      <label>Category
        <select name="category">
          ${CATEGORIES.map(
            (category) =>
              `<option value="${category.slug}"${draft.category === category.slug ? " selected" : ""}>${e(category.name)}</option>`,
          ).join("")}
        </select>
      </label>
      <label>One-line pitch <input name="pitch" required maxlength="200" value="${e(draft.pitch)}" placeholder="What it is, in one sentence"></label>
      <label>Replaces / Alternative to <span class="hint">(optional)</span> <input name="replaces" maxlength="80" value="${e(draft.replaces)}" placeholder="e.g. QuickBooks"></label>
      <p class="hint">The GitHub repo must be public and use an OSI license such as MIT, Apache-2.0, GPL-3.0, or MPL-2.0. Keep brand names out of the project title.</p>
      <label>Public GitHub repo <input name="repo_url" type="url" required value="${e(draft.repoUrl)}" placeholder="https://github.com/you/project" spellcheck="false"></label>
      <label>Test command <input name="test_command" required maxlength="120" value="${e(draft.testCommand)}" placeholder="npm test" spellcheck="false"></label>
      <label>Full spec <textarea name="spec" required maxlength="12000" rows="12">${e(draft.spec)}</textarea></label>
      <label class="check"><input type="checkbox" name="clean_room" value="yes"${draft.cleanRoom ? " checked" : ""} required> I confirm this is a clean-room project: public docs and original work only, no proprietary code, assets, or trademarks.</label>
      ${tasks}
      <button class="start submit" type="submit">Publish listing</button>
    </form>
  </main>`;
  return layout({
    title: "Start a project — treasury21",
    description: "Post a clean-room open-source project and get a protocol link contributors can paste into their coding agent.",
    canonical: `${options.siteUrl}/post`,
    current: "post",
    body,
  });
}

export function renderLeaderboard(options: {
  siteUrl: string;
  stats: Stats;
  contributors: Contributor[];
}): string {
  const logged = options.stats.prsSubmitted + options.stats.prsMerged;
  const rows = options.contributors
    .map(
      (person, index) => `<tr>
        <td>${index + 1}</td>
        <td><a href="https://github.com/${e(person.handle)}" rel="noopener noreferrer">${e(person.handle)}</a></td>
        <td>${person.merged}</td>
        <td>${person.prs}</td>
        <td>${person.claims}</td>
        <td>${person.points}</td>
      </tr>`,
    )
    .join("");
  const table = rows
    ? `<table>
        <caption>Points: 5 per merged PR, 2 per open PR, 1 per claim.</caption>
        <thead><tr><th>#</th><th>GitHub</th><th>Merged</th><th>PRs</th><th>Claims</th><th>Points</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>`
    : `<p class="empty">No contributions logged yet.</p>`;
  const body = `<main id="content">
    <h1>Contributors</h1>
    <p class="dek">Handles people typed when they claimed a task or logged a PR. This board does not sign anyone in.</p>
    <dl class="counters">
      <div><dt>Projects</dt><dd>${options.stats.projects}</dd></div>
      <div><dt>Open tasks</dt><dd>${options.stats.openTasks}</dd></div>
      <div><dt>PRs logged</dt><dd>${logged}</dd></div>
      <div><dt>PRs merged</dt><dd>${options.stats.prsMerged}</dd></div>
      <div><dt>Votes</dt><dd>${options.stats.votes}</dd></div>
    </dl>
    ${table}
  </main>`;
  return layout({
    title: "Contributors — treasury21",
    description: "Projects, open tasks, pull requests, and the GitHub handles shipping them.",
    canonical: `${options.siteUrl}/leaderboard`,
    current: "leaderboard",
    body,
  });
}

export function renderNotFound(siteUrl: string): string {
  return layout({
    title: "Not found — treasury21",
    description: "That page is not on the board.",
    canonical: siteUrl,
    current: "board",
    body: `<main id="content"><h1>Not on the board</h1><p><a href="/">Back to the projects</a> · <a href="/post">Start one</a></p></main>`,
  });
}
