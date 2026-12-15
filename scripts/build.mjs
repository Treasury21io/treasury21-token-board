import { spawnSync } from "node:child_process";
import { cp, mkdir, rm } from "node:fs/promises";

const emit = spawnSync(process.execPath, ["node_modules/tsx/dist/cli.mjs", "scripts/emit-seed.ts"], {
  stdio: "inherit",
});
if (emit.status !== 0) process.exit(emit.status ?? 1);

await rm("dist", { recursive: true, force: true });
await mkdir("dist", { recursive: true });
await cp("public", "dist", { recursive: true });
console.log("Built dist/ from public/.");
