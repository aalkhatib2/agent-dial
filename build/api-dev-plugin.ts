import type { Plugin } from "vite";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { existsSync } from "node:fs";

/** Serves the Vercel functions in /api during `npm run dev`, so login and leads work locally. */
export function apiDev(): Plugin {
  return {
    name: "agent-dial-api-dev",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const match = /^\/api\/([a-z-]+)(?:\?|$)/.exec(req.url ?? "");
        const file = match && resolve("api", `${match[1]}.js`);
        if (!file || !existsSync(file)) return next();
        try {
          const chunks: Buffer[] = [];
          for await (const chunk of req) chunks.push(chunk as Buffer);
          const headers = new Headers();
          for (const [key, value] of Object.entries(req.headers)) if (typeof value === "string") headers.set(key, value);
          const body = ["GET", "HEAD"].includes(req.method ?? "GET") ? undefined : Buffer.concat(chunks);
          const request = new Request(`http://${req.headers.host}${req.url}`, { method: req.method, headers, body });
          const handler = (await import(pathToFileURL(file).href)).default;
          const response: Response = await handler.fetch(request);
          res.statusCode = response.status;
          response.headers.forEach((value, key) => res.setHeader(key, value));
          res.end(Buffer.from(await response.arrayBuffer()));
        } catch (error) {
          server.config.logger.error(String(error));
          res.statusCode = 500;
          res.end(JSON.stringify({ error: "Server error." }));
        }
      });
    },
  };
}
