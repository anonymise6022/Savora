# Savora — VoiceOS integration

A [VoiceOS](https://www.voiceos.com) integration. Talk to VoiceOS and it can call the tools in this folder. Results appear as native cards in the notch and update the Savora web app live.

## Develop

```bash
npm install                 # or: bun add @modelcontextprotocol/sdk zod
bun verify.ts               # with the Savora app running (npm run dev in the repo root) and open in a browser
```

Install into VoiceOS: **Settings → Agent Mode → Integrations → Install from folder**, then pick this folder. After you edit the manifest, press the integration's **Reload** button.

- `voiceos.integration.json`: identity, runtime, permissions, and tools. It's the single source of truth: `server.ts` serves these tool definitions over MCP as they are written.
- `server.ts`: the MCP stdio server. It relays each call to the Savora app at `SAVORA_APP_URL` (default `http://127.0.0.1:5173`) and returns the narration data plus a glance card.
- `verify.ts`: the VoiceOS Integration Studio smoke test. It runs the preview fixtures in a realistic session order.
