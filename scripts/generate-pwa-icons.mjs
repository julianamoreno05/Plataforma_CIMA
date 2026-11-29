import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { deflateSync } from "node:zlib";

const OUT_DIR = path.resolve(process.cwd(), "public", "icons");

const TEAL = [0x0f, 0x76, 0x6e, 0xff]; // #0F766E
const GREEN = [0x2f, 0x7d, 0x4b, 0xff]; // #2F7D4B
const WHITE = [0xff, 0xff, 0xff, 0xff];
const TRANSPARENT = [0x00, 0x00, 0x00, 0x00];

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter type None
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }

  const compressed = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk("IHDR", ihdr),
    makeChunk("IDAT", compressed),
    makeChunk("IEND", Buffer.alloc(0)),
  ]);
}

function inRoundedRect(nx, ny, halfSize, radius) {
  const ax = Math.abs(nx) - (halfSize - radius);
  const ay = Math.abs(ny) - (halfSize - radius);
  const dx = Math.max(ax, 0);
  const dy = Math.max(ay, 0);
  return dx * dx + dy * dy <= radius * radius;
}

function renderIcon(size, maskable) {
  const rgba = Buffer.alloc(size * size * 4);
  const scale = maskable ? 0.64 : 0.78;

  for (let y = 0; y < size; y += 1) {
    const ny = ((y + 0.5) / size) * 2 - 1; // -1..1
    for (let x = 0; x < size; x += 1) {
      const nx = ((x + 0.5) / size) * 2 - 1; // -1..1
      const idx = (y * size + x) * 4;

      const insideBg = maskable ? true : inRoundedRect(nx, ny, 0.94, 0.24);
      let color = insideBg ? TEAL : TRANSPARENT;

      if (insideBg) {
        // Subtle green lower mountain band inside the icon
        const sx = nx / scale;
        const sy = ny / scale;
        const dist = Math.hypot(sx, sy);
        const angle = Math.atan2(sy, sx);

        // Stylized white "C" ring (open on the right side: -38deg to +38deg)
        const openGap = Math.abs(angle) < 0.66;
        const inC = dist >= 0.44 && dist <= 0.72 && !openGap;

        // Small green territorial accent dot at the mouth of the "C"
        const dotDist = Math.hypot(sx - 0.52, sy);
        const inDot = dotDist <= 0.14;

        if (inC) {
          color = WHITE;
        } else if (inDot) {
          color = GREEN;
        }
      }

      rgba[idx] = color[0];
      rgba[idx + 1] = color[1];
      rgba[idx + 2] = color[2];
      rgba[idx + 3] = color[3];
    }
  }

  return encodePng(size, size, rgba);
}

mkdirSync(OUT_DIR, { recursive: true });

const targets = [
  { file: "icon-192.png", size: 192, maskable: false },
  { file: "icon-512.png", size: 512, maskable: false },
  { file: "icon-192-maskable.png", size: 192, maskable: true },
  { file: "icon-512-maskable.png", size: 512, maskable: true },
];

for (const target of targets) {
  const png = renderIcon(target.size, target.maskable);
  const outPath = path.join(OUT_DIR, target.file);
  writeFileSync(outPath, png);
  console.log(`Generated ${outPath} (${png.length} bytes)`);
}
