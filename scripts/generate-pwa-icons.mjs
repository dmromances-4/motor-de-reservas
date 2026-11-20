#!/usr/bin/env node
/**
 * Genera los iconos PNG de la PWA en public/icons sin dependencias externas
 * (codificador PNG mínimo con zlib). Uso: node scripts/generate-pwa-icons.mjs
 */
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "icons");

const INK = [26, 26, 46];
const WHITE = [255, 255, 255];
const TEAL = [45, 212, 191];

const CRC_TABLE = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function encodePng(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const inCircle = (x, y, cx, cy, r) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
const inRect = (x, y, x0, y0, x1, y1) => x >= x0 && x <= x1 && y >= y0 && y <= y1;

function inRoundRect(x, y, x0, y0, x1, y1, r) {
  if (!inRect(x, y, x0, y0, x1, y1)) return false;
  const cx = Math.min(Math.max(x, x0 + r), x1 - r);
  const cy = Math.min(Math.max(y, y0 + r), y1 - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}

/** Campana en coordenadas normalizadas [0,1]. */
function inBell(u, v) {
  return (
    inCircle(u, v, 0.5, 0.44, 0.26) && v <= 0.6 ||
    inRect(u, v, 0.24, 0.44, 0.76, 0.72) ||
    inRoundRect(u, v, 0.14, 0.68, 0.86, 0.78, 0.04) ||
    inCircle(u, v, 0.5, 0.85, 0.08) ||
    inCircle(u, v, 0.5, 0.17, 0.05)
  );
}

/**
 * @param {number} size
 * @param {{ background: "rounded" | "full" | "none", scale: number, mono?: boolean }} opts
 */
function render(size, opts) {
  const SS = 4; // supersampling
  const rgba = Buffer.alloc(size * size * 4);
  const pad = (1 - opts.scale) / 2;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const x = (px + (sx + 0.5) / SS) / size;
          const y = (py + (sy + 0.5) / SS) / size;
          const u = (x - pad) / opts.scale;
          const v = (y - pad) / opts.scale;
          let color = null;
          if (opts.background === "full") color = INK;
          if (opts.background === "rounded" && inRoundRect(x, y, 0, 0, 1, 1, 0.22)) {
            color = INK;
          }
          if (inBell(u, v)) color = WHITE;
          if (!opts.mono && inCircle(u, v, 0.8, 0.2, 0.12)) color = TEAL;
          if (color) {
            r += color[0];
            g += color[1];
            b += color[2];
            a += 255;
          }
        }
      }
      const n = SS * SS;
      const covered = a / 255;
      const i = (py * size + px) * 4;
      rgba[i] = covered ? Math.round(r / covered) : 0;
      rgba[i + 1] = covered ? Math.round(g / covered) : 0;
      rgba[i + 2] = covered ? Math.round(b / covered) : 0;
      rgba[i + 3] = Math.round(a / n);
    }
  }
  return encodePng(size, rgba);
}

const icons = [
  ["icon-192.png", 192, { background: "rounded", scale: 0.62 }],
  ["icon-512.png", 512, { background: "rounded", scale: 0.62 }],
  ["icon-maskable-512.png", 512, { background: "full", scale: 0.5 }],
  ["apple-touch-icon.png", 180, { background: "full", scale: 0.6 }],
  ["badge-96.png", 96, { background: "none", scale: 0.9, mono: true }],
];

mkdirSync(OUT, { recursive: true });
for (const [name, size, opts] of icons) {
  writeFileSync(join(OUT, name), render(size, opts));
  console.log(`✔ public/icons/${name}`);
}
