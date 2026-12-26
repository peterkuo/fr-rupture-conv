// Original document + balance mark for fr-rupture-conv.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}

function insideRoundedRect(x, y, cx, cy, hw, hh, r) {
  const dx = Math.max(0, Math.abs(x - cx) - (hw - r));
  const dy = Math.max(0, Math.abs(y - cy) - (hh - r));
  return dx * dx + dy * dy <= r * r;
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const nx = (x + 0.5) / n;
      const ny = (y + 0.5) / n;
      // Outer slate-indigo surface (#26466d) with warm paper (#f5f3ec) document frame + balance bars
      const inDoc = insideRoundedRect(nx, ny, 0.5, 0.5, 0.25, 0.30, 0.045);
      const inCut = insideRoundedRect(nx, ny, 0.5, 0.5, 0.19, 0.24, 0.025);
      const topBar = ny > 0.34 && ny < 0.395 && nx > 0.36 && nx < 0.64;
      const midBar = ny > 0.465 && ny < 0.515 && nx > 0.36 && nx < 0.58;
      const botLeft = ny > 0.58 && ny < 0.635 && nx > 0.36 && nx < 0.47;
      const botRight = ny > 0.58 && ny < 0.635 && nx > 0.53 && nx < 0.64;
      const isPaper = (inDoc && !inCut) || topBar || midBar || botLeft || botRight;
      const color = isPaper ? 0xf5f3ec : 0x26466d;
      data.writeUIntBE(color, y * (n * 3 + 1) + 1 + x * 3, 3);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
