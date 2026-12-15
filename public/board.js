function textOf(selector) {
  const node = document.querySelector(selector);
  return node ? node.textContent.trim() : "";
}

async function copyText(button) {
  const selector = button.getAttribute("data-copy");
  const text = selector ? textOf(selector) : "";
  const original = button.textContent;
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = "Copied";
  } catch {
    const node = selector ? document.querySelector(selector) : null;
    if (node) {
      const range = document.createRange();
      range.selectNodeContents(node);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
    button.textContent = "Selected";
  }
  window.setTimeout(() => {
    button.textContent = original;
  }, 1600);
}

function labelFor(title, votes, voted) {
  return voted
    ? `Remove your upvote on ${title}. ${votes} votes.`
    : `Upvote ${title}. ${votes} votes.`;
}

function paintVote(slug, votes, voted) {
  document.querySelectorAll(`[data-vote="${CSS.escape(slug)}"]`).forEach((button) => {
    button.setAttribute("aria-pressed", voted ? "true" : "false");
    const title = button.getAttribute("data-title") || slug;
    button.setAttribute("aria-label", labelFor(title, votes, voted));
    const count = button.querySelector("[data-vote-count]");
    if (count) count.textContent = String(votes);
  });
}

async function vote(form) {
  if (form.dataset.busy === "1") return;
  const slug = form.getAttribute("data-slug");
  const button = form.querySelector("[data-vote]");
  if (!slug || !button) return;
  const count = button.querySelector("[data-vote-count]");
  const previousVotes = Number(count ? count.textContent : "0");
  const previousVoted = button.getAttribute("aria-pressed") === "true";
  const nextVoted = !previousVoted;
  const nextVotes = previousVotes + (nextVoted ? 1 : -1);
  form.dataset.busy = "1";
  button.disabled = true;
  paintVote(slug, nextVotes, nextVoted);
  const message = form.querySelector("[data-vote-msg]");
  if (message) message.textContent = "";
  try {
    const response = await fetch(form.action, {
      method: "POST",
      headers: { Accept: "application/json" },
      credentials: "same-origin",
    });
    const data = await response.json();
    if (!response.ok && response.status !== 409) throw new Error(data.error || "Vote failed");
    const votes = Number.isFinite(data.votes) ? data.votes : previousVotes;
    const voted = Boolean(data.voted);
    paintVote(slug, votes, voted);
    if (message && data.error) message.textContent = data.error;
  } catch {
    paintVote(slug, previousVotes, previousVoted);
    if (message) message.textContent = "Vote didn’t save. Try again.";
  } finally {
    button.disabled = false;
    form.dataset.busy = "0";
  }
}

document.addEventListener("click", (event) => {
  const button = event.target instanceof Element ? event.target.closest("[data-copy]") : null;
  if (button) copyText(button);
});

document.addEventListener("submit", (event) => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement) || !form.hasAttribute("data-vote-form")) return;
  event.preventDefault();
  vote(form);
});
