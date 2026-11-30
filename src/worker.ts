import { createJob } from "./api/jobs";
import { readFlags, type FlagEnv } from "./config/flags";

export interface Env extends FlagEnv {
  ASSETS: Fetcher;
  FILES: R2Bucket;
  DB: D1Database;
  ANTHROPIC_API_KEY?: string;
}

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/health") {
      return json({ ok: true });
    }
    if (url.pathname === "/api/flags") {
      return json(readFlags(env));
    }
    if (url.pathname === "/api/jobs" && request.method === "POST") {
      return createJob(request, env);
    }
    if (url.pathname.startsWith("/api/")) {
      // Review, sign, checkout and generate routes land next.
      return json({ error: "not_found" }, 404);
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
