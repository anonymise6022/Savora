/**
 * Production server (Render, Railway, any Node host):
 *   - serves the built app from dist/ (gzip-compressed, cached assets)
 *   - hosts the VoiceOS bridge + MCP endpoint (/mcp/<pairing-code>)
 *   - /healthz for the platform's health check
 *
 *   npm run build && npm start      (PORT defaults to 10000, Render's default)
 */
import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { createBridge } from "../bridge/voiceosBridge.ts";

const DIST = fileURLToPath(new URL("../dist/", import.meta.url));
const PORT = Number(process.env.PORT ?? 10000);
const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".wasm": "application/wasm",
  ".map": "application/json",
};
const COMPRESSIBLE = new Set([".html", ".js", ".css", ".json", ".svg", ".map"]);
const cache = new Map<string, { raw: Buffer; gz?: Buffer }>();

async function serveStatic(req: http.IncomingMessage, res: http.ServerResponse) {
  const url = new URL(req.url ?? "/", "http://x");
  let rel = decodeURIComponent(url.pathname);
  if (rel.endsWith("/")) rel += "index.html";
  let file = normalize(join(DIST, rel));
  if (!file.startsWith(DIST)) {
    res.statusCode = 403;
    return res.end("Forbidden");
  }
  try {
    if (!(await stat(file)).isFile()) throw new Error("not a file");
  } catch {
    file = join(DIST, "index.html"); // single-page app fallback
  }
  const ext = extname(file);
  let entry = cache.get(file);
  if (!entry) {
    const raw = await readFile(file);
    entry = { raw, gz: COMPRESSIBLE.has(ext) && raw.length > 1024 ? gzipSync(raw, { level: 6 }) : undefined };
    cache.set(file, entry);
  }
  res.setHeader("Content-Type", TYPES[ext] ?? "application/octet-stream");
  res.setHeader("Cache-Control", file.includes(`${join(DIST, "assets")}`) ? "public, max-age=31536000, immutable" : ext === ".html" ? "no-cache" : "public, max-age=3600");
  res.setHeader("Vary", "Accept-Encoding");
  if (entry.gz && /\bgzip\b/.test(String(req.headers["accept-encoding"] ?? ""))) {
    res.setHeader("Content-Encoding", "gzip");
    res.end(entry.gz);
  } else res.end(entry.raw);
}

const bridge = createBridge();
const server = http.createServer((req, res) => {
  if (req.url === "/healthz") {
    res.setHeader("Content-Type", "text/plain");
    return res.end("ok");
  }
  bridge.middleware(req, res, () => {
    serveStatic(req, res).catch((e) => {
      res.statusCode = 500;
      res.end(String(e));
    });
  });
});
// Long-lived SSE streams: don't let Node time them out.
server.requestTimeout = 0;
server.headersTimeout = 65_000;
server.keepAliveTimeout = 65_000;
server.listen(PORT, "0.0.0.0", () => console.log(`Merket listening on :${PORT}`));
