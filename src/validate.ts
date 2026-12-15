import { isCategory, type CategorySlug } from "./categories";
import type { NewTask } from "./types";
import { cleanBlock, cleanLine, normalizeRepoUrl, normalizeTestCommand } from "./text";

export interface ValidProject {
  title: string;
  category: CategorySlug;
  pitch: string;
  replaces: string | null;
  repoUrl: string;
  testCommand: string;
  spec: string;
  tasks: NewTask[];
}

export function validateTask(input: { title: string; acceptance: string }): { ok: true; value: NewTask } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  const title = cleanLine(input.title);
  const acceptance = cleanBlock(input.acceptance);
  if (title.length < 4 || title.length > 140) errors.push("Task titles need 4–140 characters.");
  if (acceptance.length < 10 || acceptance.length > 2000) errors.push("Acceptance criteria need 10–2000 characters.");
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: { title, acceptance } };
}

export function validateProject(input: {
  title: string;
  category: string;
  pitch: string;
  replaces: string;
  repoUrl: string;
  testCommand: string;
  spec: string;
  cleanRoom: boolean;
  tasks: { title: string; acceptance: string }[];
}): { ok: true; value: ValidProject } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  const title = cleanLine(input.title);
  if (title.length < 4 || title.length > 100 || !/[a-z0-9]/i.test(title)) {
    errors.push("Title needs 4–100 characters.");
  }
  if (!isCategory(input.category)) errors.push("Pick a category.");
  const pitch = cleanLine(input.pitch);
  if (pitch.length < 12 || pitch.length > 200) errors.push("Pitch needs 12–200 characters.");
  let replaces: string | null = null;
  const replacesRaw = cleanLine(input.replaces).replace(/^replaces:\s*/i, "");
  if (replacesRaw) {
    if (replacesRaw.length < 2 || replacesRaw.length > 80) errors.push("Keep “Replaces” under 80 characters.");
    else replaces = replacesRaw;
  }
  const repoUrl = normalizeRepoUrl(input.repoUrl);
  if (!repoUrl) errors.push("Use a public https://github.com/owner/repo URL.");
  const testCommand = normalizeTestCommand(input.testCommand);
  if (!testCommand) errors.push("Add a single-line test command, like npm test or pytest.");
  const spec = cleanBlock(input.spec);
  if (spec.length < 80 || spec.length > 12_000) errors.push("Spec needs at least 80 characters.");
  if (!input.cleanRoom) errors.push("Confirm this is a clean-room project.");

  const provided = input.tasks.filter((task) => cleanLine(task.title) || cleanBlock(task.acceptance));
  if (provided.length > 5) errors.push("You can add up to 5 tasks at once.");
  if (provided.length === 0) errors.push("Add at least one task with a title and acceptance criteria.");
  const tasks: NewTask[] = [];
  for (const task of provided) {
    const checked = validateTask(task);
    if (!checked.ok) errors.push(...checked.errors);
    else tasks.push(checked.value);
  }

  const unique = [...new Set(errors)];
  if (unique.length > 0 || !repoUrl || !testCommand || !isCategory(input.category)) {
    return { ok: false, errors: unique.length > 0 ? unique : ["Check the form and try again."] };
  }
  return {
    ok: true,
    value: {
      title,
      category: input.category,
      pitch,
      replaces,
      repoUrl,
      testCommand,
      spec,
      tasks,
    },
  };
}
