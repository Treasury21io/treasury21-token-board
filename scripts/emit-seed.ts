import { writeFileSync } from "node:fs";
import { SEED } from "../src/seed";
import { renderSeedSql } from "../src/seed-sql";

writeFileSync(new URL("../migrations/0002_seed.sql", import.meta.url), renderSeedSql(SEED));
