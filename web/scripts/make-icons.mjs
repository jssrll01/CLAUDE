import { writeFileSync } from "node:fs";
import { deflateSync, crc32 } from "node:zlib";

// BRAIN node linked to four skills, kept inside the maskable safe zone.
const SHAPES = [
  [0.34, 0.24, 0.66, 0.36], [0.485, 0.36, 0.515, 0.707],
  [0.23, 0.46, 0.41, 0.57], [0.59, 0.46, 0.77, 0.57], [0.41, 0.503, 0.59, 0.527],
  [0.23, 0.64, 0.41, 0.75], [0.59, 0.64, 0.77, 0.75], [0.41, 0.683, 0.59, 0.707],
];

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}

function png(size) {
  const raw = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size;
      const v = (y + 0.5) / size;
      const white = SHAPES.some(([a, b, c, d]) => u >= a && u <= c && v >= b && v <= d);
      raw.set(white ? [255, 255, 255] : [29, 78, 216], y * (size * 3 + 1) + 1 + x * 3);
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 2], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

for (const [name, size] of [["icon-192", 192], ["icon-512", 512], ["apple-touch-icon", 180]]) {
  writeFileSync(new URL(`../public/icons/${name}.png`, import.meta.url), png(size));
}
console.log("OK: icons written");
