// Generates voiceos-integration/icon.png (256×256): a voice ring + dot on a dark tile.
import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";

const N = 256;
const px = Buffer.alloc(N * N * 4);
const clamp = (v) => Math.max(0, Math.min(1, v));
for (let y = 0; y < N; y++) {
  for (let x = 0; x < N; x++) {
    const cx = x + 0.5 - N / 2, cy = y + 0.5 - N / 2;
    // rounded square mask
    const r = 56, h = N / 2 - 4;
    const qx = Math.max(Math.abs(cx) - (h - r), 0), qy = Math.max(Math.abs(cy) - (h - r), 0);
    const sq = clamp(r - Math.hypot(qx, qy) + 0.5);
    const d = Math.hypot(cx, cy);
    // background gradient
    const t = (y / N);
    let R = 14 + 10 * t, G = 20 + 8 * t, B = 24 + 6 * t;
    // glow
    const glow = Math.exp(-((d / 70) ** 2)) * 0.35;
    R += 124 * glow; G += 242 * glow; B += 156 * glow;
    // ring
    const ring = clamp(1 - Math.abs(d - 62) / 9);
    const dot = clamp(24 - d + 0.5);
    const a = Math.max(ring, dot);
    R = R * (1 - a) + 124 * a; G = G * (1 - a) + 242 * a; B = B * (1 - a) + 156 * a;
    const i = (y * N + x) * 4;
    px[i] = R; px[i + 1] = G; px[i + 2] = B; px[i + 3] = Math.round(255 * sq);
  }
}
const raw = Buffer.alloc((N * 4 + 1) * N);
for (let y = 0; y < N; y++) { raw[y * (N * 4 + 1)] = 0; px.copy(raw, y * (N * 4 + 1) + 1, y * N * 4, (y + 1) * N * 4); }
const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(N, 0); ihdr.writeUInt32BE(N, 4); ihdr[8] = 8; ihdr[9] = 6;
const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
writeFileSync(new URL("../voiceos-integration/icon.png", import.meta.url), png);
console.log("icon.png written", png.length, "bytes");
