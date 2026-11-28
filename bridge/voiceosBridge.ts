/**
 * VoiceOS ⇄ browser bridge (Vite dev/preview middleware).
 *
 * VoiceOS can reach Merket's tools two ways, both defined by the same manifest
 * (voiceos-integration/voiceos.integration.json):
 *
 *  1. MCP over HTTP at  http://localhost:5173/mcp   ← paste this URL into VoiceOS
 *     (Apps → Custom → Create → "paste an MCP server URL").
 *  2. MCP over stdio via voiceos-integration/server.ts (folder install), which
 *     POSTs each call to /api/voiceos/command.
 *
 * Either way the call is pushed to the open Merket tab over Server-Sent Events;
 * the tab applies it to the live app state and POSTs the result back, and that
 * result is returned to VoiceOS (data to narrate + a notch glance card).
 */
import type { Plugin, Connect } from "vite";
import type { IncomingMessage, ServerResponse } from "node:http";
import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";

type Pending = { resolve: (payload: unknown) => void; timer: NodeJS.Timeout };
type ManifestTool = { name: string; title?: string; description: string; inputSchema: Record<string, unknown>; annotations?: Record<string, unknown> };
type AppReply =
  | { ok: true; say: string; data: Record<string, unknown>; glance: Record<string, unknown>[] }
  | { ok: false; error: string; data?: Record<string, unknown> };

const COMMAND_TIMEOUT_MS = 12_000;
const HEARTBEAT_FRESH_MS = 15_000;
/** VoiceOS talks to HTTP MCP servers on demand, so count recent contact as linked. */
const HTTP_MCP_FRESH_MS = 12 * 60 * 60_000;
const MANIFEST_PATH = fileURLToPath(new URL("../voiceos-integration/voiceos.integration.json", import.meta.url));
/** Remembers the last VoiceOS contact so a dev-server restart doesn't show "not linked". */
const LINK_STATE = fileURLToPath(new URL("../node_modules/.cache/merket-voiceos-link.json", import.meta.url));
function loadLink(): { at: number; info: Record<string, unknown> } {
  try {
    return existsSync(LINK_STATE) ? JSON.parse(readFileSync(LINK_STATE, "utf8")) : { at: 0, info: {} };
  } catch {
    return { at: 0, info: {} };
  }
}
function saveLink(at: number, info: Record<string, unknown>) {
  try {
    mkdirSync(fileURLToPath(new URL("../node_modules/.cache/", import.meta.url)), { recursive: true });
    writeFileSync(LINK_STATE, JSON.stringify({ at, info }));
  } catch {
    /* non-critical */
  }
}

function loadTools(): ManifestTool[] {
  return (JSON.parse(readFileSync(MANIFEST_PATH, "utf8")) as { tools: ManifestTool[] }).tools;
}

export function voiceosBridge(): Plugin {
  const clients = new Set<ServerResponse>();
  const pending = new Map<string, Pending>();
  let integrationLastSeen = 0;
  const remembered = loadLink();
  let httpMcpLastSeen = remembered.info.client === "voiceos" ? remembered.at : 0;
  let integrationInfo: Record<string, unknown> = httpMcpLastSeen ? remembered.info : {};

  function status() {
    const now = Date.now();
    const viaStdio = now - integrationLastSeen < HEARTBEAT_FRESH_MS;
    const viaHttp = now - httpMcpLastSeen < HTTP_MCP_FRESH_MS && integrationInfo.client === "voiceos";
    return {
      integrationLinked: viaStdio || viaHttp,
      via: viaStdio ? "stdio" : viaHttp ? "http" : null,
      integrationLastSeen: Math.max(integrationLastSeen, httpMcpLastSeen) || null,
      integrationInfo,
      browsers: clients.size,
    };
  }

  function broadcast(event: string, data: unknown) {
    const frame = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const res of clients) res.write(frame);
  }

  /** Send a tool call to the open Merket tab and wait for its result. */
  async function dispatch(tool: string, args: Record<string, unknown>): Promise<AppReply> {
    if (clients.size === 0) {
      return { ok: false, error: "Merket isn't open in a browser. Open http://localhost:5173 and try again." };
    }
    const id = randomUUID();
    return new Promise<AppReply>((resolve) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        resolve({ ok: false, error: "Merket didn't respond in time. Is the tab still open?" });
      }, COMMAND_TIMEOUT_MS);
      pending.set(id, { resolve: (p) => resolve(p as AppReply), timer });
      broadcast("command", { id, tool, args, at: Date.now() });
    });
  }

  function markHttpContact(client?: string) {
    const was = status().integrationLinked;
    httpMcpLastSeen = Date.now();
    integrationInfo = { integration: "com.merket.grocery", transport: "http", client: client ?? integrationInfo.client ?? "unknown" };
    if (integrationInfo.client === "voiceos") saveLink(httpMcpLastSeen, integrationInfo);
    if (!was) broadcast("status", status());
  }

  /** A fresh MCP server per HTTP request (stateless Streamable HTTP mode). */
  function makeMcpServer() {
    const tools = loadTools();
    const names = new Set(tools.map((t) => t.name));
    const server = new Server({ name: "merket", version: "1.0.0" }, { capabilities: { tools: {} } });
    server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: tools.map((t) => ({ name: t.name, title: t.title, description: t.description, inputSchema: t.inputSchema, ...(t.annotations ? { annotations: t.annotations } : {}) })),
    }));
    server.setRequestHandler(CallToolRequestSchema, async (req) => {
      const { name } = req.params;
      if (!names.has(name)) throw new Error(`Unknown tool ${name}`);
      const reply = await dispatch(name, (req.params.arguments ?? {}) as Record<string, unknown>);
      if (!reply.ok) {
        const glance = { _voiceos_glance: { blocks: [{ type: "header", icon: "x", title: reply.error.slice(0, 60) }] } };
        return { isError: true, content: [{ type: "text" as const, text: JSON.stringify({ error: reply.error, ...(reply.data ?? {}), ...glance }) }] };
      }
      const blocks = (reply.glance ?? []).slice(0, 3);
      const glance = { _voiceos_glance: { blocks: blocks.length ? blocks : [{ type: "header", icon: "check", title: "Merket updated" }] } };
      return { content: [{ type: "text" as const, text: JSON.stringify({ ...reply.data, ...glance }) }] };
    });
    return server;
  }

  function readJson(req: IncomingMessage): Promise<any> {
    return new Promise((resolve, reject) => {
      let body = "";
      req.on("data", (c) => {
        body += c;
        if (body.length > 256_000) reject(new Error("body too large"));
      });
      req.on("end", () => {
        try {
          resolve(body ? JSON.parse(body) : undefined);
        } catch (e) {
          reject(e);
        }
      });
      req.on("error", reject);
    });
  }

  function send(res: ServerResponse, code: number, data: unknown) {
    res.statusCode = code;
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Cache-Control", "no-store");
    res.end(JSON.stringify(data));
  }

  const middleware: Connect.NextHandleFunction = async (req, res, next) => {
    const url = req.url?.split("?")[0] ?? "";

    // ---- MCP over HTTP (Streamable HTTP, stateless) -------------------------
    if (url === "/mcp" || url === "/mcp/") {
      try {
        if (req.method === "POST") {
          const body = await readJson(req);
          const client = body?.method === "initialize" ? body?.params?.clientInfo?.name : undefined;
          markHttpContact(client);
          const server = makeMcpServer();
          const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
          res.on("close", () => {
            void transport.close();
            void server.close();
          });
          await server.connect(transport);
          await transport.handleRequest(req, res, body);
          return;
        }
        // Stateless mode: no standalone SSE stream or session teardown.
        res.statusCode = 405;
        res.setHeader("Allow", "POST");
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ jsonrpc: "2.0", error: { code: -32000, message: "Method not allowed." }, id: null }));
        return;
      } catch (err) {
        if (!res.headersSent) send(res, 500, { jsonrpc: "2.0", error: { code: -32603, message: err instanceof Error ? err.message : String(err) }, id: null });
        return;
      }
    }

    if (!url.startsWith("/api/voiceos/")) return next();

    try {
      // Browser subscribes to VoiceOS commands.
      if (url === "/api/voiceos/events" && req.method === "GET") {
        res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" });
        res.write(`event: status\ndata: ${JSON.stringify(status())}\n\n`);
        clients.add(res);
        const ka = setInterval(() => res.write(`: keepalive\n\n`), 15_000);
        req.on("close", () => {
          clearInterval(ka);
          clients.delete(res);
        });
        return;
      }

      if (url === "/api/voiceos/status" && req.method === "GET") return send(res, 200, status());

      // The stdio MCP server pings this so the UI can show "VoiceOS linked".
      if (url === "/api/voiceos/heartbeat" && req.method === "POST") {
        const body = (await readJson(req)) ?? {};
        const wasLinked = status().integrationLinked;
        integrationLastSeen = Date.now();
        integrationInfo = typeof body === "object" && body ? body : {};
        if (!wasLinked) broadcast("status", status());
        return send(res, 200, { ok: true, browsers: clients.size });
      }

      // A VoiceOS tool call relayed by the stdio MCP server.
      if (url === "/api/voiceos/command" && req.method === "POST") {
        const body = (await readJson(req)) ?? {};
        integrationLastSeen = Date.now();
        if (typeof body?.tool !== "string") return send(res, 400, { ok: false, error: "Missing tool name." });
        const result = await dispatch(body.tool, body.args ?? {});
        return send(res, !result.ok && clients.size === 0 ? 503 : 200, result);
      }

      // Browser returns the outcome of a command.
      if (url === "/api/voiceos/result" && req.method === "POST") {
        const body = (await readJson(req)) ?? {};
        const p = pending.get(body?.id);
        if (p) {
          clearTimeout(p.timer);
          pending.delete(body.id);
          p.resolve(body.payload);
        }
        return send(res, 200, { ok: true, accepted: !!p });
      }

      return send(res, 404, { ok: false, error: "Unknown VoiceOS bridge route." });
    } catch (err) {
      return send(res, 500, { ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  };

  return {
    name: "merket-voiceos-bridge",
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}
