import { deflateSync } from "zlib";
import { buildMatrix, type ECC } from "./matrix";

const HEX = /^#[0-9a-fA-F]{6}$/;

let crcTable: Uint32Array | null = null;
function crc32(buf: Buffer): number {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (const b of buf) crc = crcTable[(crc ^ b) & 0xff]! ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function rgb(hex: string): [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

export interface QRPngOptions {
  fg?: string;
  bg?: string;
  /** Pixels per module. */
  scale?: number;
  quietZone?: number;
  ecc?: ECC;
}

/**
 * Render a QR code as a PNG with square modules. Dependency-free (zlib only),
 * so it runs in a serverless function without native image libraries.
 */
export function renderQRPng(data: string, opts: QRPngOptions = {}): Buffer {
  const fg = rgb(HEX.test(opts.fg ?? "") ? (opts.fg as string) : "#1c1917");
  const bg = rgb(HEX.test(opts.bg ?? "") ? (opts.bg as string) : "#ffffff");
  const scale = Math.max(1, Math.min(32, Math.floor(opts.scale ?? 10)));
  const quiet = Math.max(2, Math.min(8, opts.quietZone ?? 4));

  const m = buildMatrix(data, opts.ecc ?? "M");
  const modules = m.size + quiet * 2;
  const px = modules * scale;

  const rowBytes = 1 + px * 3;
  const raw = Buffer.alloc(rowBytes * px);
  for (let y = 0; y < px; y++) {
    const offset = y * rowBytes;
    raw[offset] = 0; // filter: none
    const row = Math.floor(y / scale) - quiet;
    for (let x = 0; x < px; x++) {
      const col = Math.floor(x / scale) - quiet;
      const dark =
        row >= 0 && col >= 0 && row < m.size && col < m.size && m.get(row, col);
      const [r, g, b] = dark ? fg : bg;
      const i = offset + 1 + x * 3;
      raw[i] = r;
      raw[i + 1] = g;
      raw[i + 2] = b;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(px, 0);
  ihdr.writeUInt32BE(px, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // truecolor RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
