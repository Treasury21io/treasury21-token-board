import { writeFileSync } from "node:fs";
import { reviewSeedSql } from "../src/review-seed";

const target = new URL("../migrations/0006_review_seed.sql", import.meta.url);
writeFileSync(target, reviewSeedSql());
console.log(`wrote ${target.pathname}`);
