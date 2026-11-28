/**
 * Savora — a VoiceOS integration server (standard MCP over stdio).
 *
 * VoiceOS launches this with the command in voiceos.integration.json and
 * discovers the tools over MCP. Tool definitions are read straight from the
 * manifest, so the two can never drift. Run `bun verify.ts` after changes.
 *
 * Each tool call is relayed to the open Savora web app (Vite bridge at
 * SAVORA_APP_URL, default http://127.0.0.1:5173). The app applies it to the
 * live dashboard and returns the result: data for the VoiceOS model to narrate,
 * plus a glance card for the notch.
 */
import { readFileSync } from "node:fs";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";

const APP_URL = (process.env.SAVORA_APP_URL ?? "http://127.0.0.1:5173").replace(/\/$/, "");
const VERSION = "1.0.0";

type ManifestTool = {
  name: string;
  title?: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations?: Record<string, unknown>;
};
const manifest = JSON.parse(readFileSync(new URL("./voiceos.integration.json", import.meta.url), "utf8")) as {
  tools: ManifestTool[];
};
const TOOL_NAMES = new Set(manifest.tools.map((t) => t.name));

// --- VoiceOS glance helper (inlined; see the VoiceOS integration SDK) -------
// A tool attaches its notch card by spreading glanceResult([...]) into its
// JSON result. VoiceOS lifts it out (the model never sees UI JSON), validates
// every block, and renders natively. Keep cards a 2-second read: max 3 blocks.
type GlanceBlock = Record<string, unknown> & { type: string };
function glanceResult(blocks: GlanceBlock[]) {
  if (blocks.length === 0 || blocks.length > 3) {
    throw new Error("glanceResult: pass 1-3 blocks");
  }
  return { _voiceos_glance: { blocks } };
}

type AppReply =
  | { ok: true; say: string; data: Record<string, unknown>; glance: GlanceBlock[] }
  | { ok: false; error: string; say?: string; data?: Record<string, unknown> };

async function relay(tool: string, args: Record<string, unknown>): Promise<AppReply> {
  let res: Response;
  try {
    res = await fetch(`${APP_URL}/api/voiceos/command`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tool, args }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new Error(`Savora isn't running. Start it with "npm run dev" and open ${APP_URL.replace("127.0.0.1", "localhost")}.`);
  }
  const body = (await res.json().catch(() => null)) as AppReply | null;
  if (!body) throw new Error(`Savora returned an unreadable response (HTTP ${res.status}).`);
  return body;
}

const server = new Server({ name: "savora", version: VERSION }, { capabilities: { tools: {} } });

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: manifest.tools.map((t) => ({
    name: t.name,
    title: t.title,
    description: t.description,
    inputSchema: t.inputSchema,
    ...(t.annotations ? { annotations: t.annotations } : {}),
  })),
}));

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const { name } = req.params;
  const args = (req.params.arguments ?? {}) as Record<string, unknown>;
  if (!TOOL_NAMES.has(name)) throw new Error(`Unknown tool ${name}`);

  const reply = await relay(name, args);
  if (!reply.ok) {
    // Be honest: surface the failure to the agent instead of claiming success.
    // The model still gets any useful context (e.g. which meals are available).
    return {
      isError: true,
      content: [{ type: "text" as const, text: JSON.stringify({ error: reply.error, ...(reply.data ?? {}), ...glanceResult([{ type: "header", icon: "x", title: reply.error.slice(0, 60) }]) }) }],
    };
  }
  const blocks = (reply.glance ?? []).slice(0, 3);
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify({
          ...reply.data, // what the model reads and narrates
          ...glanceResult(blocks.length ? blocks : [{ type: "header", icon: "check", title: "Savora updated" }]),
        }),
      },
    ],
  };
});

// Let the web app show "VoiceOS linked" while this server is running.
async function heartbeat() {
  try {
    await fetch(`${APP_URL}/api/voiceos/heartbeat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ integration: "com.savora.grocery", version: VERSION, pid: process.pid, tools: TOOL_NAMES.size }),
      signal: AbortSignal.timeout(2_000),
    });
  } catch {
    /* app not open yet — fine */
  }
}
heartbeat();
setInterval(heartbeat, 5_000);

await server.connect(new StdioServerTransport());
console.error(`[savora] VoiceOS integration ready → ${APP_URL}`);
