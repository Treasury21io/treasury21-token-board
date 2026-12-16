import { serve } from "@hono/node-server";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { createApp } from "../src/app";
import { MemoryStorage } from "../src/memory-storage";
import { SEED } from "../src/seed";

const storage = new MemoryStorage();
storage.loadSeed(SEED);
storage.loadReviewSeed();
const app = createApp({
  storage,
  siteUrl: "https://treasury21.co",
  pepper: "preview-pepper",
});

const types: Record<string, string> = {
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
};

const port = Number(process.env.PORT || 4173);

serve(
  {
    hostname: "127.0.0.1",
    port,
    fetch: async (request) => {
      const url = new URL(request.url);
      if (url.pathname === "/styles.css" || url.pathname === "/board.js" || url.pathname === "/favicon.svg" || url.pathname === "/robots.txt" || url.pathname === "/_headers") {
        const file = await readFile(join(process.cwd(), "public", url.pathname));
        return new Response(file, { headers: { "content-type": types[extname(url.pathname)] || "application/octet-stream" } });
      }
      return app.fetch(request);
    },
  },
  (info) => {
    console.log(`treasury21 preview http://127.0.0.1:${info.port}`);
  },
);
