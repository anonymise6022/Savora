/**
 * VoiceOS ⇄ browser bridge — shared by the Vite dev server and the production
 * server (server/index.ts).
 *
 * VoiceOS reaches Savora's tools (defined in voiceos-integration/voiceos.integration.json):
 *  1. MCP over HTTP:  /mcp            (local dev; the "default" session)
 *                     /mcp/<code>     (deployed: one pairing code per browser)
 *  2. MCP over stdio via voiceos-integration/server.ts → POST /api/voiceos/command
 *
 * Each call is pushed over Server-Sent Events to the browser tab(s) paired with
 * that session; the tab applies it to live app state and posts the result back,
 * which is returned to VoiceOS (data to narrate + a notch glance card).
 * Pairing keeps one person's VoiceOS from driving someone else's tab on a public URL.
 */
import type { Plugin, Connect } from "vite";
import type { IncomingMessage, ServerResponse } from "node:http";
import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { runOnServer } from "./serverEngine";
import type { Snapshot } from "../src/core/snapshot";

type Pending = { resolve: (payload: unknown) => void; timer: NodeJS.Timeout };
type ManifestTool = { name: string; title?: string; description: string; inputSchema: Record<string, unknown>; annotations?: Record<string, unknown> };
type AppReply =
  | { ok: true; say: string; data: Record<string, unknown>; glance: Record<string, unknown>[] }
  | { ok: false; error: string; data?: Record<string, unknown> };
type Session = {
  clients: Set<ServerResponse>;
  stdioSeen: number;
  httpSeen: number;
  info: Record<string, unknown>;
  /** Latest known app state for this session (from the tab, or from commands run on the server). */
  snap?: Snapshot;
  rev: number;
  /** The server ran commands while no tab was connected; the tab should adopt `snap` when it reconnects. */
  serverAhead: boolean;
  /** Last time a tab in this session made any request (frozen tabs keep the stream open but go quiet). */
  clientSeen: number;
};

const COMMAND_TIMEOUT_MS = 8_000;
/** A tab that hasn't made any request for this long is treated as asleep. */
const TAB_QUIET_MS = 90_000;
const HEARTBEAT_FRESH_MS = 15_000;
/** VoiceOS talks to HTTP MCP servers on demand, so count recent contact as linked. */
const HTTP_MCP_FRESH_MS = 12 * 60 * 60_000;
const DEFAULT_SESSION = "default";
const SESSION_RE = /^[a-z0-9]{4,32}$/;
const MANIFEST_PATH = fileURLToPath(new URL("../voiceos-integration/voiceos.integration.json", import.meta.url));
/** Remembers the last VoiceOS contact per session so a server restart doesn't show "not linked". */
const LINK_STATE = fileURLToPath(new URL("../node_modules/.cache/savora-voiceos-link.json", import.meta.url));

function loadTools(): ManifestTool[] {
  return (JSON.parse(readFileSync(MANIFEST_PATH, "utf8")) as { tools: ManifestTool[] }).tools;
}

export function createBridge() {
  const sessions = new Map<string, Session>();
  const pending = new Map<string, Pending>();

  const remembered: Record<string, { at: number; info: Record<string, unknown> }> = (() => {
    try {
      const raw = existsSync(LINK_STATE) ? JSON.parse(readFileSync(LINK_STATE, "utf8")) : {};
      return raw && typeof raw === "object" && !("at" in raw) ? raw : {};
    } catch {
      return {};
    }
  })();
  const saveLinks = () => {
    try {
      mkdirSync(fileURLToPath(new URL("../node_modules/.cache/", import.meta.url)), { recursive: true });
      const out: typeof remembered = {};
      for (const [id, s] of sessions) if (s.httpSeen && s.info.client === "voiceos") out[id] = { at: s.httpSeen, info: s.info };
      writeFileSync(LINK_STATE, JSON.stringify(out));
    } catch {
      /* non-critical */
    }
  };

  function session(id: string): Session {
    let s = sessions.get(id);
    if (!s) {
      const r = remembered[id];
      s = { clients: new Set(), stdioSeen: 0, httpSeen: r?.info?.client === "voiceos" ? r.at : 0, info: r?.info ?? {}, rev: 0, serverAhead: false, clientSeen: 0 };
      sessions.set(id, s);
    }
    return s;
  }

  function status(id: string) {
    const s = session(id);
    const now = Date.now();
    const viaStdio = now - s.stdioSeen < HEARTBEAT_FRESH_MS;
    const viaHttp = now - s.httpSeen < HTTP_MCP_FRESH_MS && s.info.client === "voiceos";
    return {
      session: id,
      integrationLinked: viaStdio || viaHttp,
      via: viaStdio ? "stdio" : viaHttp ? "http" : null,
      integrationLastSeen: Math.max(s.stdioSeen, s.httpSeen) || null,
      integrationInfo: s.info,
      browsers: s.clients.size,
    };
  }

  function broadcast(id: string, event: string, data: unknown) {
    const frame = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const res of session(id).clients) res.write(frame);
  }

  /** No tab connected (asleep, closed, server just restarted): run the command here instead. */
  async function runHere(id: string, tool: string, args: Record<string, unknown>): Promise<AppReply> {
    const s = session(id);
    try {
      const { reply, snapshot } = await runOnServer(s.snap, tool, args);
      if (snapshot) {
        s.snap = snapshot;
        s.rev++;
        s.serverAhead = true;
        broadcast(id, "state", { rev: s.rev, snapshot }); // in case a tab is connecting right now
      }
      return reply as AppReply;
    } catch (err) {
      return { ok: false, error: `Savora hit a problem: ${err instanceof Error ? err.message : String(err)}` };
    }
  }

  /** Send a tool call to the paired Savora tab(s); if none answers, run it on the server. */
  async function dispatch(id: string, tool: string, args: Record<string, unknown>): Promise<AppReply> {
    const s0 = session(id);
    // No tab, or a tab that's gone quiet (frozen in the background): answer from the server right away.
    if (s0.clients.size === 0 || Date.now() - s0.clientSeen > TAB_QUIET_MS) return runHere(id, tool, args);
    const reqId = randomUUID();
    const fromTab = await new Promise<AppReply | null>((resolve) => {
      const timer = setTimeout(() => {
        pending.delete(reqId);
        resolve(null);
      }, COMMAND_TIMEOUT_MS);
      pending.set(reqId, { resolve: (p) => resolve(p as AppReply), timer });
      broadcast(id, "command", { id: reqId, tool, args, at: Date.now() });
    });
    // A frozen/background tab may hold the connection open but never answer.
    return fromTab ?? runHere(id, tool, args);
  }

  function markHttpContact(id: string, client?: string) {
    const s = session(id);
    const was = status(id).integrationLinked;
    s.httpSeen = Date.now();
    s.info = { integration: "com.savora.grocery", transport: "http", client: client ?? s.info.client ?? "unknown" };
    if (s.info.client === "voiceos") saveLinks();
    if (!was) broadcast(id, "status", status(id));
  }

  /** A fresh MCP server per HTTP request (stateless Streamable HTTP mode). */
  function makeMcpServer(id: string) {
    const tools = loadTools();
    const names = new Set(tools.map((t) => t.name));
    const server = new Server({ name: "savora", version: "1.0.0" }, { capabilities: { tools: {} } });
    server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: tools.map((t) => ({ name: t.name, title: t.title, description: t.description, inputSchema: t.inputSchema, ...(t.annotations ? { annotations: t.annotations } : {}) })),
    }));
    server.setRequestHandler(CallToolRequestSchema, async (req) => {
      const { name } = req.params;
      if (!names.has(name)) throw new Error(`Unknown tool ${name}`);
      const reply = await dispatch(id, name, (req.params.arguments ?? {}) as Record<string, unknown>);
      if (!reply.ok) {
        const glance = { _voiceos_glance: { blocks: [{ type: "header", icon: "x", title: reply.error.slice(0, 60) }] } };
        return { isError: true, content: [{ type: "text" as const, text: JSON.stringify({ error: reply.error, ...(reply.data ?? {}), ...glance }) }] };
      }
      const blocks = (reply.glance ?? []).slice(0, 3);
      const glance = { _voiceos_glance: { blocks: blocks.length ? blocks : [{ type: "header", icon: "check", title: "Savora updated" }] } };
      return { content: [{ type: "text" as const, text: JSON.stringify({ ...reply.data, ...glance }) }] };
    });
    return server;
  }

  function readJson(req: IncomingMessage): Promise<any> {
    return new Promise((resolve, reject) => {
      let body = "";
      req.on("data", (c) => {
        body += c;
        if (body.length > 2_000_000) reject(new Error("body too large"));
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

  const sessionFrom = (raw: string | null | undefined) => (raw && SESSION_RE.test(raw) ? raw : DEFAULT_SESSION);

  const middleware: Connect.NextHandleFunction = async (req, res, next) => {
    const u = new URL(req.url ?? "/", "http://x");
    const path = u.pathname;

    // ---- Wrong VoiceOS link? Say so in VoiceOS's own log instead of returning HTML.
    // On a deployed site every browser has its own /mcp/<code>; the bare site
    // URL (or /mcp with no code) can't reach anyone's tab.
    const host = String(req.headers.host ?? "");
    const isLocalHost = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
    if (!isLocalHost && req.method === "POST" && (path === "/" || path === "/mcp" || path === "/mcp/")) {
      res.statusCode = 400;
      res.setHeader("Content-Type", "application/json");
      res.end(
        JSON.stringify({
          jsonrpc: "2.0",
          id: null,
          error: {
            code: -32001,
            message: `This is the website address, not your VoiceOS link. Open https://${host}, click "Connect VoiceOS" and paste the link it shows (it ends in /mcp/ followed by your code).`,
          },
        }),
      );
      return;
    }

    // ---- MCP over HTTP (Streamable HTTP, stateless) ----------------------------
    const mcp = path.match(/^\/mcp(?:\/([a-z0-9]{4,32}))?\/?$/);
    if (mcp) {
      const id = sessionFrom(mcp[1]);
      try {
        if (req.method === "POST") {
          const body = await readJson(req);
          const client = body?.method === "initialize" ? body?.params?.clientInfo?.name : undefined;
          markHttpContact(id, client);
          const server = makeMcpServer(id);
          const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
          res.on("close", () => {
            void transport.close();
            void server.close();
          });
          await server.connect(transport);
          await transport.handleRequest(req, res, body);
          return;
        }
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

    if (!path.startsWith("/api/voiceos/")) return next();
    const id = sessionFrom(u.searchParams.get("session"));
    // Any request from the tab itself (events/status/sync/result) proves it's awake.
    if (path !== "/api/voiceos/command" && path !== "/api/voiceos/heartbeat") session(id).clientSeen = Date.now();

    try {
      // Browser subscribes to its session's VoiceOS commands.
      if (path === "/api/voiceos/events" && req.method === "GET") {
        res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" });
        res.write(`event: status\ndata: ${JSON.stringify(status(id))}\n\n`);
        const s = session(id);
        // Catch the tab up on anything VoiceOS did while it was away.
        if (s.serverAhead && s.snap) res.write(`event: state\ndata: ${JSON.stringify({ rev: s.rev, snapshot: s.snap })}\n\n`);
        s.clients.add(res);
        const ka = setInterval(() => res.write(`: keepalive\n\n`), 15_000);
        req.on("close", () => {
          clearInterval(ka);
          s.clients.delete(res);
        });
        return;
      }

      if (path === "/api/voiceos/status" && req.method === "GET") return send(res, 200, status(id));

      // The stdio MCP server pings this so the UI can show "VoiceOS linked".
      if (path === "/api/voiceos/heartbeat" && req.method === "POST") {
        const body = (await readJson(req)) ?? {};
        const sid = sessionFrom(body?.session ?? u.searchParams.get("session"));
        const s = session(sid);
        const wasLinked = status(sid).integrationLinked;
        s.stdioSeen = Date.now();
        s.info = typeof body === "object" && body ? body : {};
        if (!wasLinked) broadcast(sid, "status", status(sid));
        return send(res, 200, { ok: true, browsers: s.clients.size });
      }

      // A VoiceOS tool call relayed by the stdio MCP server.
      if (path === "/api/voiceos/command" && req.method === "POST") {
        const body = (await readJson(req)) ?? {};
        const sid = sessionFrom(body?.session ?? u.searchParams.get("session"));
        session(sid).stdioSeen = Date.now();
        if (typeof body?.tool !== "string") return send(res, 400, { ok: false, error: "Missing tool name." });
        const result = await dispatch(sid, body.tool, body.args ?? {});
        return send(res, !result.ok && session(sid).clients.size === 0 ? 503 : 200, result);
      }

      // Browser returns the outcome of a command (plus its new state).
      if (path === "/api/voiceos/result" && req.method === "POST") {
        const body = (await readJson(req)) ?? {};
        if (body?.snapshot) {
          const s = session(id);
          s.snap = body.snapshot;
          s.rev++;
          s.serverAhead = false;
        }
        const p = pending.get(body?.id);
        if (p) {
          clearTimeout(p.timer);
          pending.delete(body.id);
          p.resolve(body.payload);
        }
        return send(res, 200, { ok: true, accepted: !!p, rev: session(id).rev });
      }

      // Browser keeps the server's copy of its state current (button clicks, typed changes).
      if (path === "/api/voiceos/sync" && req.method === "POST") {
        const body = (await readJson(req)) ?? {};
        const s = session(id);
        if (body?.snapshot) {
          s.snap = body.snapshot;
          s.rev++;
          s.serverAhead = false;
        }
        return send(res, 200, { ok: true, rev: s.rev });
      }

      return send(res, 404, { ok: false, error: "Unknown VoiceOS bridge route." });
    } catch (err) {
      return send(res, 500, { ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  };

  return { middleware };
}

/** Vite plugin wrapper (dev + `vite preview`). */
export function voiceosBridge(): Plugin {
  const bridge = createBridge();
  return {
    name: "savora-voiceos-bridge",
    configureServer(server) {
      server.middlewares.use(bridge.middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(bridge.middleware);
    },
  };
}
