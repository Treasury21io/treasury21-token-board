import { createApp } from "../src/app";
import { D1Storage } from "../src/d1-storage";
import { handleEdge, type CacheLike } from "../src/edge";
import type { SqlDatabase } from "../src/sql";

type BoardEnv = {
  DB: SqlDatabase;
  SITE_URL?: string;
  IP_HASH_PEPPER?: string;
};

const app = createApp();

const STATIC_ASSETS = new Set(["/styles.css", "/board.js", "/favicon.svg", "/robots.txt", "/og-card-v2.png"]);

export function onRequest(context: {
  request: Request;
  env: BoardEnv;
  next(): Promise<Response>;
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}): Response | Promise<Response> {
  const path = new URL(context.request.url).pathname;
  if (STATIC_ASSETS.has(path)) return context.next();
  const cache = (globalThis as { caches?: { default?: CacheLike } }).caches?.default ?? null;
  return handleEdge(
    context.request,
    context.env,
    {
      waitUntil(promise: Promise<unknown>) {
        context.waitUntil(promise);
      },
    },
    {
      fetch: (request, env, ctx) =>
        app.fetch(request, env, {
          waitUntil: (promise: Promise<unknown>) => ctx.waitUntil(promise),
          passThroughOnException() {
            context.passThroughOnException();
          },
          props: {},
        }),
    },
    { cache, storage: context.env.DB ? new D1Storage(context.env.DB) : null },
  );
}
