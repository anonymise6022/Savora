/**
 * Pairs this browser with a VoiceOS connection.
 *
 * - On localhost there's one person, so we use the "default" session and the
 *   plain URL http://127.0.0.1:5173/mcp (what you already pasted into VoiceOS).
 * - On a deployed site each browser gets its own pairing code, so VoiceOS gets
 *   a personal URL like https://savora.onrender.com/mcp/k7m2qx9a and only
 *   drives this tab.
 */
const KEY = "merket:pair";
const isLocal = () => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

function newCode() {
  const abc = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return [...bytes].map((b) => abc[b % abc.length]).join("");
}

export function pairingCode(): string {
  if (isLocal()) return "default";
  try {
    let code = localStorage.getItem(KEY);
    if (!code || !/^[a-z0-9]{4,32}$/.test(code)) {
      code = newCode();
      localStorage.setItem(KEY, code);
    }
    return code;
  } catch {
    return "default";
  }
}

/** The URL to paste into VoiceOS (Apps → Custom → Create). */
export function mcpUrl(): string {
  if (isLocal()) return `http://127.0.0.1:${location.port || "5173"}/mcp`;
  return `${location.origin}/mcp/${pairingCode()}`;
}

export const sessionQuery = () => `session=${encodeURIComponent(pairingCode())}`;
