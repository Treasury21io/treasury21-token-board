import type { SeedProject } from "./seed";

function sqlString(value: string | null): string {
  if (value === null) return "NULL";
  return `'${value.replaceAll("'", "''")}'`;
}

function sqlNumber(value: number): string {
  return String(value);
}

export function renderSeedSql(projects: SeedProject[]): string {
  const lines = [
    "-- Seed starter listings for treasury21.",
    "-- Generated from src/seed.ts. Do not edit by hand.",
    "",
  ];
  for (const project of projects) {
    lines.push(
      `INSERT INTO projects (slug, title, category, pitch, replaces, repo_url, test_command, spec, is_starter, seed_votes, created_at, updated_at)`,
      `VALUES (${[
        sqlString(project.slug),
        sqlString(project.title),
        sqlString(project.category),
        sqlString(project.pitch),
        sqlString(project.replaces),
        sqlString(project.repoUrl),
        sqlString(project.testCommand),
        sqlString(project.spec),
        "1",
        sqlNumber(project.seedVotes),
        sqlString(project.createdAt),
        sqlString(project.createdAt),
      ].join(", ")});`,
      "",
    );
    for (const task of project.tasks) {
      const worked = task.status !== "open";
      const claimedBy = worked ? (task.claimedBy ?? task.prAuthor ?? null) : null;
      lines.push(
        `INSERT INTO tasks (project_id, title, acceptance, status, claimed_by, claimed_at, pr_url, pr_author, created_at, updated_at)`,
        `SELECT id, ${[
          sqlString(task.title),
          sqlString(task.acceptance),
          sqlString(task.status),
          sqlString(claimedBy),
          worked ? sqlString(project.createdAt) : "NULL",
          sqlString(task.prUrl ?? null),
          sqlString(task.prAuthor ?? null),
          sqlString(project.createdAt),
          sqlString(project.createdAt),
        ].join(", ")}`,
        `FROM projects WHERE slug = ${sqlString(project.slug)};`,
        "",
      );
    }
  }
  return `${lines.join("\n").trimEnd()}\n`;
}
