import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * 依存パッケージなしで PNG アイコンを生成する（盾 + 安全チェックのモチーフ）
 * 色設計: 落ち着いたスレート紺の盾 + 鮮明な白ライン + 赤の安全アクセントドット
 */
function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let k = 0; k < 8; k++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = deflateSync(raw, { level: 9 });

  return Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function distToSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const lenSq = vx * vx + vy * vy;
  const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, (wx * vx + wy * vy) / lenSq));
  const cx = ax + t * vx;
  const cy = ay + t * vy;
  return Math.hypot(px - cx, py - cy);
}

function insideRoundedRect(x, y, cx, cy, hw, hh, r) {
  const dx = Math.max(Math.abs(x - cx) - (hw - r), 0);
  const dy = Math.max(Math.abs(y - cy) - (hh - r), 0);
  return Math.hypot(dx, dy) <= r;
}

function insideShield(x, y) {
  // 正規化座標 [0, 1] 内のシールドシルエット
  if (y < 0.13 || y > 0.89) return false;
  const dx = Math.abs(x - 0.5);
  if (y <= 0.52) {
    // 上部ゆるやかなカーブ
    const topCurve = 0.13 + 0.045 * Math.pow(dx / 0.34, 2);
    if (y < topCurve) return false;
    return dx <= 0.34;
  }
  // 下部先端へ収束
  const t = (y - 0.52) / (0.89 - 0.52); // 0 -> 1
  const maxHalf = 0.34 * Math.pow(1 - t, 0.72);
  return dx <= maxHalf;
}

function renderIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const samples = 4; // 4x4 SSAA

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let rAcc = 0;
      let gAcc = 0;
      let bAcc = 0;
      let aAcc = 0;

      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const nx = (px + (sx + 0.5) / samples) / size;
          const ny = (py + (sy + 0.5) / samples) / size;

          let r = 0;
          let g = 0;
          let b = 0;
          let a = 0;

          // 角丸スクエア背景（深いエメラルドグリーン：オールグリーン安全装置）
          if (insideRoundedRect(nx, ny, 0.5, 0.5, 0.46, 0.46, 0.18)) {
            r = 6;
            g = 78;
            b = 59;
            a = 255;

            // 内側シールド（クリアなエメラルドグリーン）
            if (insideShield(nx, ny)) {
              r = 16;
              g = 185;
              b = 129;
              a = 255;

              // チェックマーク（白、はっきり見える太さ）
              const d1 = distToSegment(nx, ny, 0.35, 0.51, 0.46, 0.62);
              const d2 = distToSegment(nx, ny, 0.46, 0.62, 0.66, 0.39);
              if (Math.min(d1, d2) <= 0.055) {
                r = 255;
                g = 255;
                b = 255;
                a = 255;
              }
            }
          }

          rAcc += r * (a / 255);
          gAcc += g * (a / 255);
          bAcc += b * (a / 255);
          aAcc += a;
        }
      }

      const total = samples * samples;
      const outA = Math.round(aAcc / total);
      const idx = (py * size + px) * 4;
      if (outA > 0) {
        const alphaSum = aAcc / 255;
        rgba[idx] = Math.round(rAcc / alphaSum);
        rgba[idx + 1] = Math.round(gAcc / alphaSum);
        rgba[idx + 2] = Math.round(bAcc / alphaSum);
        rgba[idx + 3] = outA;
      }
    }
  }

  return encodePng(size, size, rgba);
}

export function generateIcons(outDir) {
  mkdirSync(outDir, { recursive: true });
  for (const size of [16, 32, 48, 128]) {
    const png = renderIcon(size);
    writeFileSync(join(outDir, `icon${size}.png`), png);
  }
}
