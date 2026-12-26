// Original minimalist QR-finder + GiroCode geometric app icon for de-sepa-qr.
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

function isFinderPixel(nx, ny, cx, cy) {
  const dx = Math.abs(nx - cx);
  const dy = Math.abs(ny - cy);
  const m = Math.max(dx, dy);
  return (m >= 0.085 && m <= 0.135) || m <= 0.045;
}

function isIconInk(nx, ny) {
  // Three QR finder squares (top-left, top-right, bottom-left)
  if (isFinderPixel(nx, ny, 0.30, 0.30)) return true;
  if (isFinderPixel(nx, ny, 0.70, 0.30)) return true;
  if (isFinderPixel(nx, ny, 0.30, 0.70)) return true;
  // Clean geometric data modules in bottom-right corner
  const cell = (x0, y0, size = 0.075) => nx >= x0 && nx <= x0 + size && ny >= y0 && ny <= y0 + size;
  return cell(0.56, 0.56) || cell(0.68, 0.56) || cell(0.56, 0.68) || cell(0.70, 0.70, 0.085);
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const nx = (x + 0.5) / n;
      const ny = (y + 0.5) / n;
      const ink = isIconInk(nx, ny);
      data.writeUIntBE(ink ? 0xf5f3ec : 0x345747, y * (n * 3 + 1) + 1 + x * 3, 3);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png, { flag: 'wx' });
}
