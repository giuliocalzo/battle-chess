#!/usr/bin/env node
// 1988 Battle Chess — 16-Bit Amiga/VGA Pixel Art Animated Asset Generator
// Generates all 12 character animated sprite sheets (8x5 @ 64x64 = 512x320),
// animated castle courtyard tiles & torches, and the 16-bit VGA title banner.
// Pure Node.js (zero external dependencies) using zlib PNG encoding.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {
  createFuturisticPalettes,
  getFuturisticDrawers,
  generateBeaconSheet,
  generateFuturisticTitleBanner,
} from './futuristic-drawers.mjs';

const OUT_DIR = path.resolve('assets/sprites');
fs.mkdirSync(OUT_DIR, { recursive: true });

// ---------------------------------------------------------------------------
// Pure-Node PNG Encoder (RGBA8)
// ---------------------------------------------------------------------------
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  CRC_TABLE[n] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const body = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crcBuf]);
}
function encodePNG(width, height, rgba) {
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
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------------------
// Pixel Canvas with 16-bit Dithering, Shading & Auto-Outline
// ---------------------------------------------------------------------------
function hex(h, a = 255) {
  const v = parseInt(h.replace('#', ''), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255, a];
}

const BAYER2 = [
  [0, 2],
  [3, 1],
];

class PixelCanvas {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.data = Buffer.alloc(w * h * 4);
  }

  set(x, y, col) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || x >= this.w || y < 0 || y >= this.h) return;
    const i = (y * this.w + x) * 4;
    const a = col[3] ?? 255;
    if (a === 255) {
      this.data[i] = col[0];
      this.data[i + 1] = col[1];
      this.data[i + 2] = col[2];
      this.data[i + 3] = 255;
    } else if (a > 0) {
      const sa = a / 255;
      const da = this.data[i + 3] / 255;
      const outA = sa + da * (1 - sa);
      if (outA > 0) {
        this.data[i] = Math.round((col[0] * sa + this.data[i] * da * (1 - sa)) / outA);
        this.data[i + 1] = Math.round((col[1] * sa + this.data[i + 1] * da * (1 - sa)) / outA);
        this.data[i + 2] = Math.round((col[2] * sa + this.data[i + 2] * da * (1 - sa)) / outA);
        this.data[i + 3] = Math.round(outA * 255);
      }
    }
  }

  getAlpha(x, y) {
    if (x < 0 || x >= this.w || y < 0 || y >= this.h) return 0;
    return this.data[(y * this.w + x) * 4 + 3];
  }

  // Shaded color pick from a 4-ramp [dark, mid, light, hi] based on normalized light t in [0..1]
  pickRamp(ramp, t, x, y) {
    const clamped = Math.max(0, Math.min(0.999, t));
    const scaled = clamped * (ramp.length - 1);
    const idx = Math.floor(scaled);
    const frac = scaled - idx;
    const thresh = (BAYER2[Math.abs(y) & 1][Math.abs(x) & 1] + 0.5) / 4;
    return ramp[frac > thresh ? Math.min(ramp.length - 1, idx + 1) : idx];
  }

  rect(x, y, w, h, col) {
    const x0 = Math.round(x), y0 = Math.round(y);
    const x1 = Math.round(x + w), y1 = Math.round(y + h);
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) this.set(px, py, col);
    }
  }

  shadedRect(x, y, w, h, ramp, lightDir = -0.7) {
    const x0 = Math.round(x), y0 = Math.round(y);
    const x1 = Math.round(x + w), y1 = Math.round(y + h);
    const cw = Math.max(1, x1 - x0), ch = Math.max(1, y1 - y0);
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        const nx = (px - x0) / cw; // 0..1 left to right
        const ny = (py - y0) / ch; // 0..1 top to bottom
        // Top-left light source
        const t = 0.88 - nx * 0.55 - ny * 0.35 + (lightDir > 0 ? 0.1 : 0);
        this.set(px, py, this.pickRamp(ramp, t, px, py));
      }
    }
  }

  ellipse(cx, cy, rx, ry, col) {
    const x0 = Math.floor(cx - rx - 1), x1 = Math.ceil(cx + rx + 1);
    const y0 = Math.floor(cy - ry - 1), y1 = Math.ceil(cy + ry + 1);
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const dx = (px - cx) / Math.max(0.5, rx);
        const dy = (py - cy) / Math.max(0.5, ry);
        if (dx * dx + dy * dy <= 1.0) this.set(px, py, col);
      }
    }
  }

  shadedEllipse(cx, cy, rx, ry, ramp) {
    const x0 = Math.floor(cx - rx - 1), x1 = Math.ceil(cx + rx + 1);
    const y0 = Math.floor(cy - ry - 1), y1 = Math.ceil(cy + ry + 1);
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const dx = (px - cx) / Math.max(0.5, rx);
        const dy = (py - cy) / Math.max(0.5, ry);
        const d2 = dx * dx + dy * dy;
        if (d2 <= 1.0) {
          const nz = Math.sqrt(Math.max(0, 1 - d2));
          // Light from top-left (-0.55, -0.6, 0.58)
          const light = Math.max(0, -0.55 * dx - 0.6 * dy + 0.58 * nz);
          this.set(px, py, this.pickRamp(ramp, light, px, py));
        }
      }
    }
  }

  line(x0, y0, x1, y1, col, thickness = 1) {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5));
    const r = (thickness - 1) / 2;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t;
      if (thickness <= 1.2) this.set(x, y, col);
      else this.ellipse(x, y, r + 0.35, r + 0.35, col);
    }
  }

  shadedCapsule(x0, y0, x1, y1, radius, ramp) {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t;
      this.shadedEllipse(x, y, radius, radius, ramp);
    }
  }

  polygon(pts, colOrRamp, shaded = false) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const [x, y] of pts) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
    const x0 = Math.floor(minX), x1 = Math.ceil(maxX);
    const y0 = Math.floor(minY), y1 = Math.ceil(maxY);
    const cw = Math.max(1, maxX - minX), ch = Math.max(1, maxY - minY);

    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        // Point-in-polygon ray cast
        let inside = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const xi = pts[i][0], yi = pts[i][1];
          const xj = pts[j][0], yj = pts[j][1];
          const intersect = ((yi > py) !== (yj > py)) &&
            (px < (xj - xi) * (py - yi) / ((yj - yi) || 1e-6) + xi);
          if (intersect) inside = !inside;
        }
        if (inside) {
          if (shaded) {
            const nx = (px - minX) / cw;
            const ny = (py - minY) / ch;
            const t = 0.88 - nx * 0.55 - ny * 0.35;
            this.set(px, py, this.pickRamp(colOrRamp, t, px, py));
          } else {
            this.set(px, py, colOrRamp);
          }
        }
      }
    }
  }

  // Crisp 1px 16-bit dark ink outline around all opaque pixels
  outline(outlineCol) {
    const copy = Buffer.from(this.data);
    const getA = (x, y) => {
      if (x < 0 || x >= this.w || y < 0 || y >= this.h) return 0;
      return copy[(y * this.w + x) * 4 + 3];
    };
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (getA(x, y) < 128) {
          if (getA(x - 1, y) >= 180 || getA(x + 1, y) >= 180 ||
              getA(x, y - 1) >= 180 || getA(x, y + 1) >= 180) {
            this.set(x, y, outlineCol);
          }
        }
      }
    }
  }

  blit(src, dx, dy) {
    for (let sy = 0; sy < src.h; sy++) {
      const ty = dy + sy;
      if (ty < 0 || ty >= this.h) continue;
      for (let sx = 0; sx < src.w; sx++) {
        const tx = dx + sx;
        if (tx < 0 || tx >= this.w) continue;
        const si = (sy * src.w + sx) * 4;
        if (src.data[si + 3] === 0) continue;
        const di = (ty * this.w + tx) * 4;
        this.data[di] = src.data[si];
        this.data[di + 1] = src.data[si + 1];
        this.data[di + 2] = src.data[si + 2];
        this.data[di + 3] = src.data[si + 3];
      }
    }
  }

  blitRotated(src, pivotX, pivotY, angleRad, dx = 0, dy = 0) {
    const cos = Math.cos(-angleRad);
    const sin = Math.sin(-angleRad);
    for (let ty = 0; ty < this.h; ty++) {
      for (let tx = 0; tx < this.w; tx++) {
        const rx = tx - (pivotX + dx);
        const ry = ty - (pivotY + dy);
        const sx = Math.round(rx * cos - ry * sin + pivotX);
        const sy = Math.round(rx * sin + ry * cos + pivotY);
        if (sx < 0 || sx >= src.w || sy < 0 || sy >= src.h) continue;
        const si = (sy * src.w + sx) * 4;
        if (src.data[si + 3] < 128) continue;
        const di = (ty * this.w + tx) * 4;
        this.data[di] = src.data[si];
        this.data[di + 1] = src.data[si + 1];
        this.data[di + 2] = src.data[si + 2];
        this.data[di + 3] = src.data[si + 3];
      }
    }
  }

  savePNG(filePath) {
    fs.writeFileSync(filePath, encodePNG(this.w, this.h, this.data));
  }
}

// ---------------------------------------------------------------------------
// 1988 Battle Chess Authentic Amiga/VGA Faction Palettes
// White = Royal Silver + Sapphire Blue + Gleaming Gold + Warm Pale Marble
// Black = Obsidian Iron + Crimson Red + Burnished Brass + Dark Basalt Stone
// ---------------------------------------------------------------------------
const PALETTES = {
  white: {
    outline: hex('#141828'),
    armor: [hex('#5b6b88'), hex('#90a4c2'), hex('#c8d8ec'), hex('#f4f9ff')],
    cloth: [hex('#163172'), hex('#2354b8'), hex('#3d82e8'), hex('#7cbcff')],
    cloth2: [hex('#8c9cb8'), hex('#c2d0e6'), hex('#e6effa'), hex('#ffffff')],
    gold: [hex('#7c5210'), hex('#c48a1c'), hex('#f2c844'), hex('#fff4a8')],
    skin: [hex('#9c6848'), hex('#cc906a'), hex('#ebb58e'), hex('#ffd6b8')],
    stone: [hex('#6e7884'), hex('#9ca8b4'), hex('#cad4de'), hex('#eef4f8')],
    horse: [hex('#7c8899'), hex('#b0bccb'), hex('#dce6f2'), hex('#ffffff')],
    wood: [hex('#4a2c14'), hex('#7a4b22'), hex('#a86c36'), hex('#cf9254')],
    blade: [hex('#6d809c'), hex('#a8bdd6'), hex('#e0eefb'), hex('#ffffff')],
    magic: [hex('#1b78d4'), hex('#45c4ff'), hex('#a6f0ff'), hex('#ffffff')],
    eye: hex('#5ee6ff'),
    isBlack: false,
  },
  black: {
    outline: hex('#12090d'),
    armor: [hex('#242632'), hex('#3e4356'), hex('#636b82'), hex('#949eb8')],
    cloth: [hex('#560d18'), hex('#96192a'), hex('#d62b3e'), hex('#ff6872')],
    cloth2: [hex('#261b24'), hex('#432e3c'), hex('#66455a'), hex('#8c637d')],
    gold: [hex('#683d0d'), hex('#a86818'), hex('#df9f2e'), hex('#ffe17a')],
    skin: [hex('#7c523c'), hex('#a87458'), hex('#cc9676'), hex('#e8b896')],
    stone: [hex('#232530'), hex('#3c4050'), hex('#5b6176'), hex('#828aa2')],
    horse: [hex('#1c1a24'), hex('#302d3c'), hex('#4b475c'), hex('#706b85')],
    wood: [hex('#341c12'), hex('#58301e'), hex('#7d472e'), hex('#a36546')],
    blade: [hex('#44485c'), hex('#767e96'), hex('#b6c0d8'), hex('#eef4ff')],
    magic: [hex('#8c1038'), hex('#e02848'), hex('#ff7c44'), hex('#fff099')],
    eye: hex('#ff3c3c'),
    isBlack: true,
  },
};

// Helper for drawing a sword / weapon at an angle
function drawSword(c, x, y, angle, length, width, pal, glowing = false) {
  const dx = Math.cos(angle), dy = Math.sin(angle);
  const px = -dy, py = dx;
  // Hilt
  c.line(x - dx * 4, y - dy * 4, x + dx * 2, y + dy * 2, pal.wood[2], 2);
  c.ellipse(x - dx * 4.5, y - dy * 4.5, 1.8, 1.8, pal.gold[2]);
  // Crossguard
  c.line(x + px * 4.5, y + py * 4.5, x - px * 4.5, y - py * 4.5, pal.gold[2], 2);
  // Blade
  const bx = x + dx * 2, by = y + dy * 2;
  const tx = x + dx * length, ty = y + dy * length;
  const hw = width * 0.5;
  c.polygon([
    [bx + px * hw, by + py * hw],
    [tx + px * (hw * 0.35), ty + py * (hw * 0.35)],
    [tx + dx * 3, ty + dy * 3],
    [tx - px * (hw * 0.35), ty - py * (hw * 0.35)],
    [bx - px * hw, by - py * hw],
  ], glowing ? pal.magic : pal.blade, true);
  // Specular spine
  c.line(bx + dx * 2, by + dy * 2, tx, ty, glowing ? pal.magic[3] : pal.blade[3], 1);
}

// Helper for motion slash arc
function drawSlashArc(c, cx, cy, r, startAng, endAng, ramp) {
  const steps = 18;
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    const a = startAng + (endAng - startAng) * t;
    const thick = Math.sin(t * Math.PI) * 3.5 + 0.8;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    c.ellipse(x, y, thick * 0.7, thick * 0.7, ramp[Math.min(3, Math.floor(t * 3) + 1)]);
  }
}

// Helper for magic spark / lightning
function drawLightning(c, x0, y0, x1, y1, pal, seed = 0) {
  const segs = 6;
  let lx = x0, ly = y0;
  for (let i = 1; i <= segs; i++) {
    const t = i / segs;
    const jitter = i < segs ? Math.sin(i * 4.7 + seed * 3.1) * 4.2 : 0;
    const nx = x0 + (x1 - x0) * t;
    const ny = y0 + (y1 - y0) * t + jitter;
    c.line(lx, ly, nx, ny, pal.magic[1], 3);
    c.line(lx, ly, nx, ny, pal.magic[3], 1);
    lx = nx; ly = ny;
  }
}

// ---------------------------------------------------------------------------
// 1. PAWN — Royal Foot Soldier / Dark Footman (shield + sword + helm)
// ---------------------------------------------------------------------------
function drawPawn(c, pal, anim, f, n) {
  const t = f / n;
  const cyc = Math.sin(t * Math.PI * 2);
  let cx = 31, baseY = 55;
  let bob = 0, stride = 0, lean = 0;
  let swordAng = -0.95, swordExt = 0, shieldShift = 0;
  let fall = 0, shieldFly = 0;

  if (anim === 'idle') {
    bob = Math.round(Math.sin(t * Math.PI * 2) * 1);
    swordAng = -0.95 + Math.sin(t * Math.PI * 2) * 0.08;
  } else if (anim === 'walk') {
    stride = cyc * 6;
    bob = -Math.abs(cyc) * 2.5;
    lean = 1.5;
    swordAng = -0.75 + cyc * 0.25;
    shieldShift = -cyc * 1.5;
  } else if (anim === 'attack') {
    // 8 frames: windup (0-2), lunge strike (3-5), recover (6-7)
    if (f <= 2) {
      const k = f / 2;
      cx -= k * 4;
      swordAng = -1.9 - k * 0.5;
      shieldShift = -k * 2;
    } else if (f <= 5) {
      const k = (f - 2) / 3;
      cx += 3 + Math.sin(k * Math.PI) * 7;
      lean = 4;
      stride = 5;
      swordAng = -1.4 + k * 2.0;
      swordExt = 4;
    } else {
      const k = (f - 5) / 2;
      cx += (1 - k) * 3;
      swordAng = 0.2 - k * 1.1;
    }
  } else if (anim === 'death') {
    fall = Math.min(1, f / (n - 1));
    shieldFly = Math.min(1, f / 4);
  } else if (anim === 'victory') {
    bob = -Math.abs(Math.sin(t * Math.PI * 2)) * 3;
    swordAng = -1.55 + Math.sin(t * Math.PI * 2) * 0.15;
    swordExt = 3;
  }

  if (anim === 'death') {
    const k = f / (n - 1);
    if (k < 0.72) {
      const fallT = k / 0.72;
      const tmp = new PixelCanvas(c.w, c.h);
      drawPawn(tmp, pal, 'idle', 0, 6);
      c.blitRotated(tmp, 31, 54, -fallT * 1.38, -fallT * 4, fallT * 2);
      // Flying shield & sparks
      const sdx = 22 - fallT * 14;
      const sdy = 34 - Math.sin(fallT * Math.PI) * 12 + fallT * 14;
      c.shadedEllipse(sdx, sdy, 5.5, 6.2, pal.armor);
      c.shadedEllipse(sdx + 0.5, sdy, 4, 4.6, pal.cloth);
      c.outline(pal.outline);
      return;
    }
    // Fallen soldier on the ground
    const settle = (k - 0.72) / 0.28;
    const gy = 52 + settle * 2;
    c.shadedEllipse(cx - 14, gy + 1, 6, 3.5, pal.cloth);
    c.ellipse(cx - 14, gy + 1, 2.5, 1.5, pal.gold[2]);
    c.shadedEllipse(cx + 2, gy - 1, 13, 4.5, pal.armor);
    c.shadedRect(cx - 4, gy - 4, 11, 5, pal.cloth);
    c.shadedEllipse(cx + 14, gy - 1, 5, 4.5, pal.armor);
    drawSword(c, cx + 6, gy + 3, 0.1, 13, 2.5, pal);
    c.outline(pal.outline);
    return;
  }

  const dropY = fall * 15;
  const tiltX = -fall * 9;
  const y = baseY + bob + dropY;
  const x = cx + tiltX;

  // Back leg
  c.shadedCapsule(x - 3 - stride * 0.6, y - 13, x - 4 - stride, y - 2, 2.6, pal.armor);
  c.shadedEllipse(x - 3 - stride, y - 1, 3.5, 2.2, pal.armor);
  // Front leg
  c.shadedCapsule(x + 2 + stride * 0.6, y - 13, x + 3 + stride, y - 2, 2.8, pal.armor);
  c.shadedEllipse(x + 4 + stride, y - 1, 3.8, 2.2, pal.armor);

  // Tunic skirt
  c.polygon([
    [x - 7, y - 16], [x + 7 + lean * 0.4, y - 16],
    [x + 8 + stride * 0.3, y - 9], [x - 8 - stride * 0.3, y - 9],
  ], pal.cloth, true);

  // Armored torso + breastplate
  c.shadedRect(x - 6 + lean * 0.4, y - 27, 13, 12, pal.armor);
  // Tabard stripe & belt
  c.shadedRect(x - 2 + lean * 0.5, y - 26, 5, 11, pal.cloth);
  c.rect(x - 6 + lean * 0.4, y - 16, 13, 2, pal.gold[1]);
  c.rect(x - 1 + lean * 0.5, y - 16, 3, 2, pal.gold[3]);

  // Sword arm & sword (front/right side)
  const shX = x + 5 + lean * 0.6;
  const shY = y - 24;
  const handX = shX + Math.cos(swordAng) * (5 + swordExt) + 2;
  const handY = shY + Math.sin(swordAng) * (5 + swordExt) + 2;
  c.shadedCapsule(shX, shY, handX, handY, 2.3, pal.armor);
  drawSword(c, handX, handY, swordAng, 16, 3, pal, anim === 'attack' && f >= 3 && f <= 4);

  if (anim === 'attack' && (f === 3 || f === 4)) {
    drawSlashArc(c, x + 9, y - 20, 15, -1.2, 0.7, pal.blade);
  }

  // Head & Helmet
  const hx = x + lean * 0.8;
  const hy = y - 32;
  c.shadedEllipse(hx + 1, hy + 1, 4.5, 4.5, pal.skin);
  // Eyes
  c.set(hx + 3, hy + 1, pal.outline);
  // Steel Helmet (kettle helm for White, spiked/horned iron helm for Black)
  c.shadedEllipse(hx, hy - 2, 6, 4.8, pal.armor);
  if (!pal.isBlack) {
    // Classic 1988 kettle brim + blue crest
    c.shadedRect(hx - 8, hy - 2, 16, 2, pal.armor);
    c.shadedEllipse(hx - 1, hy - 7, 3.5, 2.2, pal.cloth);
  } else {
    // Menacing horned/spiked dark helm + crimson crest
    c.polygon([[hx - 5, hy - 4], [hx - 9, hy - 10], [hx - 2, hy - 6]], pal.armor, true);
    c.polygon([[hx + 4, hy - 4], [hx + 9, hy - 10], [hx + 1, hy - 6]], pal.armor, true);
    c.shadedEllipse(hx, hy - 7, 3, 2, pal.cloth);
  }

  // Round Shield (front-left, or flying off during death)
  const sdx = x - 6 + shieldShift - shieldFly * 11;
  const sdy = y - 20 - Math.sin(shieldFly * Math.PI) * 9 + shieldFly * 10;
  c.shadedEllipse(sdx, sdy, 6.2, 7.2, pal.armor);
  c.shadedEllipse(sdx + 0.5, sdy, 4.5, 5.4, pal.cloth);
  c.shadedEllipse(sdx + 1, sdy, 2, 2.3, pal.gold);

  c.outline(pal.outline);
}

// ---------------------------------------------------------------------------
// 2. ROOK — Iconic 1988 Living Castle Turret -> Hulking Stone Golem!
// ---------------------------------------------------------------------------
function drawRook(c, pal, anim, f, n) {
  const t = f / n;
  const cyc = Math.sin(t * Math.PI * 2);
  let cx = 32, baseY = 56;

  if (anim === 'idle') {
    // Authentic 1988 Battle Chess: stands as a stone castle tower turret that subtly breathes/rumbles!
    const pulse = Math.round(Math.sin(t * Math.PI * 2) * 0.8);
    // Stone base pedestal
    c.shadedRect(cx - 15, baseY - 7, 30, 7, pal.stone);
    c.shadedRect(cx - 13, baseY - 12, 26, 6, pal.stone);
    // Tower shaft (slight taper)
    c.polygon([
      [cx - 11, baseY - 11], [cx + 11, baseY - 11],
      [cx + 10, baseY - 36 + pulse], [cx - 10, baseY - 36 + pulse],
    ], pal.stone, true);
    // Stone masonry mortar lines
    for (let row = 0; row < 4; row++) {
      const ry = baseY - 16 - row * 5 + pulse;
      c.line(cx - 10, ry, cx + 10, ry, pal.stone[0], 1);
      const off = (row % 2) * 5;
      c.line(cx - 5 + off, ry - 4, cx - 5 + off, ry, pal.stone[0], 1);
      c.line(cx + 3 - off, ry - 4, cx + 3 - off, ry, pal.stone[0], 1);
    }
    // Faction banner hanging down front
    c.shadedRect(cx - 3, baseY - 31 + pulse, 6, 15, pal.cloth);
    c.polygon([[cx - 3, baseY - 16 + pulse], [cx + 3, baseY - 16 + pulse], [cx, baseY - 12 + pulse]], pal.cloth, true);
    c.rect(cx - 1, baseY - 28 + pulse, 2, 8, pal.gold[2]);
    // Crenellated battlement crown
    c.shadedRect(cx - 14, baseY - 41 + pulse, 28, 6, pal.stone);
    for (const bx of [-14, -6, 2, 10]) {
      c.shadedRect(cx + bx, baseY - 47 + pulse, 5, 6, pal.stone);
    }
    // Glowing slit eyes peeking inside dark embrasure!
    c.rect(cx - 7, baseY - 38 + pulse, 14, 3, pal.outline);
    if (f % 3 !== 2) {
      c.rect(cx - 4, baseY - 37 + pulse, 2, 2, pal.eye);
      c.rect(cx + 3, baseY - 37 + pulse, 2, 2, pal.eye);
    }
    c.outline(pal.outline);
    return;
  }

  if (anim === 'death') {
    const k = f / (n - 1);
    if (k >= 0.72) {
      // Crumbled pile of stone rubble + tattered banner
      const rubble = [
        [-14, -4, 7, 5], [-6, -7, 8, 6], [3, -6, 9, 6], [12, -3, 6, 4],
        [-10, -2, 6, 4], [0, -3, 8, 5], [8, -2, 7, 4], [-3, -10, 6, 4],
      ];
      for (const [rx, ry, rw, rh] of rubble) {
        c.shadedRect(cx + rx - rw / 2, baseY + ry - rh / 2, rw, rh, pal.stone);
      }
      // Tattered cloth & gold trim peeking out
      c.polygon([[cx - 5, baseY - 9], [cx + 4, baseY - 7], [cx + 2, baseY - 2], [cx - 4, baseY - 3]], pal.cloth, true);
      c.outline(pal.outline);
      return;
    }
    // Cracking and splitting apart!
    const split = k * 14;
    const drop = k * 14;
    // Lower half cracking
    c.shadedRect(cx - 12 - split * 0.4, baseY - 18 + drop * 0.5, 11, 14, pal.stone);
    c.shadedRect(cx + 1 + split * 0.4, baseY - 18 + drop * 0.5, 11, 14, pal.stone);
    // Upper battlement tumbling apart
    c.shadedRect(cx - 14 - split, baseY - 38 + drop, 12, 16, pal.stone);
    c.shadedRect(cx + 2 + split, baseY - 35 + drop * 1.1, 12, 15, pal.stone);
    // Flying stone chunks
    c.shadedRect(cx - 18 - split * 0.6, baseY - 30 - Math.sin(k * Math.PI) * 10, 5, 5, pal.stone);
    c.shadedRect(cx + 14 + split * 0.7, baseY - 26 - Math.sin(k * Math.PI) * 8, 5, 5, pal.stone);
    c.outline(pal.outline);
    return;
  }

  // WALK / ATTACK / VICTORY: Hulking Stone Golem awakened from the tower!
  let bob = 0, stride = 0, armRaiseL = 0, armRaiseR = 0, fistSmash = 0, lean = 0;

  if (anim === 'walk') {
    stride = cyc * 6;
    bob = -Math.abs(cyc) * 3;
    lean = 2;
    armRaiseL = -cyc * 5;
    armRaiseR = cyc * 5;
  } else if (anim === 'attack') {
    if (f <= 2) {
      // Rear up & raise giant stone fists sky-high
      const k = f / 2;
      bob = -k * 5;
      armRaiseL = -16 * k;
      armRaiseR = -18 * k;
      cx -= k * 2;
    } else if (f <= 5) {
      // SLAM fists down!
      const k = Math.min(1, (f - 2) / 2);
      bob = k * 5;
      lean = 5;
      cx += k * 6;
      armRaiseL = -16 + k * 28;
      armRaiseR = -18 + k * 30;
      fistSmash = f >= 4 ? 1 : 0;
    } else {
      const k = (f - 5) / 2;
      bob = (1 - k) * 4;
      armRaiseL = (1 - k) * 10;
      armRaiseR = (1 - k) * 10;
    }
  } else if (anim === 'victory') {
    bob = -Math.abs(Math.sin(t * Math.PI * 2)) * 3;
    armRaiseL = -14 + Math.sin(t * Math.PI * 2) * 4;
    armRaiseR = -14 - Math.sin(t * Math.PI * 2) * 4;
  }

  const y = baseY + bob;
  const x = cx;

  // Heavy rocky legs
  c.shadedRect(x - 10 - stride * 0.7, y - 14, 8, 13, pal.stone);
  c.shadedRect(x - 11 - stride * 0.8, y - 4, 10, 4, pal.stone);
  c.shadedRect(x + 2 + stride * 0.7, y - 14, 8, 13, pal.stone);
  c.shadedRect(x + 2 + stride * 0.8, y - 4, 10, 4, pal.stone);

  // Back stone arm
  const lax = x - 14 + lean * 0.5;
  const lay = y - 24 + armRaiseL;
  c.shadedCapsule(x - 10, y - 31, lax, lay, 4.2, pal.stone);
  c.shadedRect(lax - 4, lay - 3, 9, 8, pal.stone);

  // Hulking stone torso with crenellated shoulders
  c.shadedRect(x - 12 + lean * 0.4, y - 37, 24, 24, pal.stone);
  // Stone masonry cracks
  c.line(x - 11 + lean * 0.4, y - 26, x + 11 + lean * 0.4, y - 26, pal.stone[0], 1);
  c.line(x - 11 + lean * 0.4, y - 19, x + 11 + lean * 0.4, y - 19, pal.stone[0], 1);
  // Faction tabard/banner across chest
  c.shadedRect(x - 3 + lean * 0.5, y - 34, 7, 17, pal.cloth);
  c.rect(x - 1 + lean * 0.5, y - 31, 3, 9, pal.gold[2]);

  // Crenellated turret head!
  const hx = x + lean * 0.7;
  const hy = y - 44;
  c.shadedRect(hx - 11, hy, 22, 9, pal.stone);
  for (const bx of [-11, -4, 3, 8]) {
    c.shadedRect(hx + bx, hy - 5, 4, 5, pal.stone);
  }
  // Glowing fierce golem eyes
  c.rect(hx - 6, hy + 2, 13, 4, pal.outline);
  c.rect(hx - 3, hy + 3, 3, 2, pal.eye);
  c.rect(hx + 3, hy + 3, 3, 2, pal.eye);

  // Front massive stone arm & boulder fist
  const rax = x + 14 + lean * 0.9;
  const ray = y - 22 + armRaiseR;
  c.shadedCapsule(x + 9 + lean * 0.5, y - 31, rax, ray, 4.6, pal.stone);
  c.shadedRect(rax - 5, ray - 4, 11, 10, pal.stone);

  // Ground shockwave sparks on smash frame!
  if (fistSmash) {
    for (let i = -2; i <= 2; i++) {
      c.shadedRect(rax + i * 5, baseY - 4 - Math.abs(i) * 2, 3, 3, pal.gold);
    }
  }

  c.outline(pal.outline);
}

// ---------------------------------------------------------------------------
// 3. KNIGHT — Armored Warhorse & Mounted Jousting Knight
// ---------------------------------------------------------------------------
function drawKnight(c, pal, anim, f, n) {
  const t = f / n;
  const cyc = Math.sin(t * Math.PI * 2);
  let cx = 30, baseY = 55;
  let bob = 0, rearAng = 0, gallop = 0, lanceAng = -0.25, lancePush = 0;

  if (anim === 'idle') {
    bob = Math.sin(t * Math.PI * 2) * 1;
    lanceAng = -0.65 + Math.sin(t * Math.PI * 2) * 0.06;
  } else if (anim === 'walk') {
    gallop = t * Math.PI * 2;
    bob = -Math.abs(Math.sin(gallop)) * 3.5;
    lanceAng = -0.3 + Math.sin(gallop) * 0.1;
  } else if (anim === 'attack') {
    if (f <= 2) {
      const k = f / 2;
      rearAng = k * 0.42;
      bob = -k * 4;
      lanceAng = -0.8 - k * 0.3;
      cx -= k * 3;
    } else if (f <= 5) {
      const k = (f - 2) / 3;
      rearAng = (1 - k) * 0.3;
      cx += 3 + Math.sin(k * Math.PI) * 7;
      lanceAng = -0.15 + k * 0.25;
      lancePush = 7;
    } else {
      const k = (f - 5) / 2;
      cx += (1 - k) * 3;
      lanceAng = -0.1 - k * 0.45;
    }
  } else if (anim === 'victory') {
    const k = Math.sin(t * Math.PI);
    rearAng = 0.2 + k * 0.25;
    bob = -k * 3;
    lanceAng = -1.35;
  } else if (anim === 'death') {
    const k = f / (n - 1);
    if (k >= 0.7) {
      // Fallen armored knight & broken lance on the battlefield
      c.shadedEllipse(cx - 2, baseY - 3, 14, 5, pal.armor);
      c.shadedRect(cx - 7, baseY - 6, 12, 5, pal.cloth);
      c.shadedEllipse(cx + 12, baseY - 3, 5, 4.5, pal.armor);
      // Plume on fallen helmet
      c.shadedEllipse(cx + 14, baseY - 7, 5, 2.5, pal.cloth);
      // Fallen lance
      c.line(cx - 18, baseY - 1, cx + 16, baseY - 2, pal.wood[2], 2);
      c.line(cx + 10, baseY - 2, cx + 22, baseY - 2, pal.blade[3], 2);
      c.outline(pal.outline);
      return;
    }
    // Knight knocked backward off rearing horse!
    const toss = k / 0.7;
    rearAng = 0.35 * (1 - toss * 0.5);
    const kx = cx - 4 - toss * 13;
    const ky = baseY - 26 - Math.sin(toss * Math.PI) * 10 + toss * 18;
    // Horse bolting forward
    const hx = cx + toss * 9;
    c.shadedEllipse(hx, baseY - 17, 13, 7, pal.horse);
    c.shadedRect(hx - 10, baseY - 17, 20, 8, pal.cloth);
    c.shadedCapsule(hx + 8, baseY - 21, hx + 15, baseY - 31, 4, pal.horse);
    c.shadedEllipse(hx + 17, baseY - 31, 5, 3.5, pal.horse);
    c.shadedCapsule(hx - 8, baseY - 12, hx - 12, baseY - 2, 2.5, pal.horse);
    c.shadedCapsule(hx + 8, baseY - 12, hx + 14, baseY - 4, 2.5, pal.horse);
    // Tumbling knight
    c.shadedEllipse(kx, ky, 6, 5, pal.armor);
    c.shadedEllipse(kx - 2, ky - 6, 4.5, 4.5, pal.armor);
    c.shadedEllipse(kx - 5, ky - 9, 4, 2.5, pal.cloth);
    c.outline(pal.outline);
    return;
  }

  const y = baseY + bob;
  const x = cx;
  const frontLift = rearAng * 18;

  // Horse tail
  const tailWave = Math.sin((gallop || t * Math.PI * 2) + 1) * 2.5;
  c.shadedCapsule(x - 13, y - 19, x - 20, y - 11 + tailWave, 2.5, pal.horse);

  // Back legs
  const bl1 = Math.sin(gallop) * 5;
  const bl2 = Math.sin(gallop + 0.9) * 5;
  c.shadedCapsule(x - 10, y - 14, x - 12 + bl1, y - 2, 2.4, pal.horse);
  c.shadedCapsule(x - 6, y - 14, x - 7 + bl2, y - 2, 2.5, pal.horse);

  // Front legs (lift up when rearing!)
  const fl1 = Math.sin(gallop + Math.PI) * 6;
  const fl2 = Math.sin(gallop + Math.PI + 0.8) * 6;
  c.shadedCapsule(x + 7, y - 15 - frontLift * 0.6, x + 11 + fl1, y - 2 - frontLift, 2.4, pal.horse);
  c.shadedCapsule(x + 10, y - 15 - frontLift * 0.6, x + 15 + fl2, y - 2 - frontLift * 1.15, 2.5, pal.horse);

  // Horse body & medieval cloth barding
  c.shadedEllipse(x, y - 18 - frontLift * 0.25, 14, 7.5, pal.horse);
  // Cloth caparison / barding draped over horse
  c.polygon([
    [x - 13, y - 20 - frontLift * 0.2],
    [x + 12, y - 21 - frontLift * 0.45],
    [x + 13, y - 11 - frontLift * 0.4],
    [x + 5, y - 13 - frontLift * 0.25],
    [x - 4, y - 10],
    [x - 13, y - 11],
  ], pal.cloth, true);
  // Gold trim along barding
  c.line(x - 12, y - 11, x + 12, y - 12 - frontLift * 0.35, pal.gold[2], 1.5);

  // Horse neck & armored chamfron head
  const neckX = x + 12;
  const neckY = y - 28 - frontLift * 0.7;
  c.shadedCapsule(x + 8, y - 20 - frontLift * 0.3, neckX, neckY, 4.5, pal.horse);
  c.shadedEllipse(neckX + 4, neckY + 1, 5.5, 3.6, pal.horse);
  // Metal head armor (chamfron) + gold bridle
  c.line(neckX + 1, neckY - 2, neckX + 9, neckY + 1, pal.armor[3], 2);
  c.set(neckX + 4, neckY, pal.eye);
  // Ears
  c.polygon([[neckX, neckY - 3], [neckX + 2, neckY - 8], [neckX + 4, neckY - 3]], pal.horse, true);

  // Mounted Knight in saddle!
  const kx = x - 1;
  const ky = y - 26 - frontLift * 0.3;
  // Armored rider leg
  c.shadedCapsule(kx, ky + 3, kx + 2, ky + 12, 2.6, pal.armor);
  // Torso
  c.shadedRect(kx - 5, ky - 10, 11, 12, pal.armor);
  c.shadedRect(kx - 2, ky - 9, 4, 10, pal.cloth);
  // Knight Great Helm + Flowing Plume!
  c.shadedRect(kx - 4, ky - 18, 9, 9, pal.armor);
  c.rect(kx + 1, ky - 15, 4, 2, pal.outline); // visor slit
  c.rect(kx + 2, ky - 15, 2, 1, pal.eye);
  // Flowing helmet plume
  const plWave = Math.sin(t * Math.PI * 2) * 2;
  c.polygon([
    [kx - 1, ky - 18], [kx - 10, ky - 22 + plWave],
    [kx - 13, ky - 15 + plWave], [kx - 4, ky - 15],
  ], pal.cloth, true);
  if (pal.isBlack) {
    // Dark horns on black knight helm
    c.line(kx, ky - 18, kx + 4, ky - 23, pal.gold[2], 2);
  }

  // Jousting Lance!
  const lx = kx + 4 + lancePush;
  const ly = ky - 4;
  const ldx = Math.cos(lanceAng), ldy = Math.sin(lanceAng);
  c.line(lx - ldx * 9, ly - ldy * 9, lx + ldx * 22, ly + ldy * 22, pal.wood[2], 2.5);
  // Vamplate handguard
  c.shadedEllipse(lx + ldx * 2, ly + ldy * 2, 3.2, 3.2, pal.gold);
  // Gleaming steel lance tip
  c.line(lx + ldx * 16, ly + ldy * 16, lx + ldx * 27, ly + ldy * 27, pal.blade[3], 2.2);
  // Pennant fluttering from lance
  c.polygon([
    [lx + ldx * 13, ly + ldy * 13],
    [lx + ldx * 8, ly + ldy * 13 + 6],
    [lx + ldx * 15, ly + ldy * 15 + 3],
  ], pal.cloth, true);

  if (anim === 'attack' && (f === 3 || f === 4)) {
    drawSlashArc(c, lx + 20, ly, 9, -0.7, 0.7, pal.gold);
  }

  c.outline(pal.outline);
}

// ---------------------------------------------------------------------------
// 4. BISHOP — Medieval Warrior-Cleric (Tall Mitre + Flowing Vestments + Staff)
// ---------------------------------------------------------------------------
function drawBishop(c, pal, anim, f, n) {
  const t = f / n;
  const cyc = Math.sin(t * Math.PI * 2);
  let cx = 31, baseY = 56;
  let bob = 0, stride = 0, staffAng = -1.45, staffGlow = 0, lean = 0;

  if (anim === 'idle') {
    bob = Math.sin(t * Math.PI * 2) * 0.8;
    staffAng = -1.48 + Math.sin(t * Math.PI * 2) * 0.05;
    staffGlow = (Math.sin(t * Math.PI * 2) + 1) * 0.35;
  } else if (anim === 'walk') {
    stride = cyc * 5;
    bob = -Math.abs(cyc) * 2;
    staffAng = -1.35 + cyc * 0.2;
  } else if (anim === 'attack') {
    if (f <= 2) {
      const k = f / 2;
      staffAng = -1.5 - k * 0.65;
      staffGlow = 0.5 + k * 0.5;
      bob = -k * 2;
    } else if (f <= 5) {
      const k = (f - 2) / 3;
      cx += Math.sin(k * Math.PI) * 5;
      lean = 3.5;
      staffAng = -1.8 + k * 2.1;
      staffGlow = 1;
    } else {
      const k = (f - 5) / 2;
      staffAng = 0.1 - k * 1.5;
      staffGlow = (1 - k) * 0.5;
    }
  } else if (anim === 'victory') {
    bob = -Math.abs(Math.sin(t * Math.PI * 2)) * 2.5;
    staffAng = -1.55;
    staffGlow = 1;
  } else if (anim === 'death') {
    const k = f / (n - 1);
    if (k >= 0.7) {
      // Collapsed vestments + popped-off golden mitre
      c.shadedEllipse(cx, baseY - 3, 14, 5, pal.cloth);
      c.shadedRect(cx - 5, baseY - 6, 10, 5, pal.cloth2);
      c.polygon([[cx - 17, baseY - 2], [cx - 11, baseY - 9], [cx - 8, baseY - 1]], pal.gold, true);
      c.line(cx - 8, baseY - 1, cx + 18, baseY - 2, pal.gold[2], 2);
      c.outline(pal.outline);
      return;
    }
    const fallT = k / 0.7;
    const tmp = new PixelCanvas(c.w, c.h);
    drawBishop(tmp, pal, 'idle', 0, 6);
    c.blitRotated(tmp, 31, 54, -fallT * 1.4, -fallT * 4, fallT * 2);
    // Popped-off golden mitre spinning through the air!
    const mx = 27 - fallT * 14;
    const my = 14 - Math.sin(fallT * Math.PI) * 8 + fallT * 20;
    c.polygon([[mx - 4, my + 4], [mx, my - 6], [mx + 4, my + 4]], pal.gold, true);
    c.outline(pal.outline);
    return;
  }

  const x = cx;
  const y = baseY + bob;

  // Feet peeking under vestments
  c.shadedEllipse(x - 3 - stride * 0.6, y - 1, 3.5, 2, pal.armor);
  c.shadedEllipse(x + 4 + stride * 0.6, y - 1, 3.5, 2, pal.armor);

  // Flowing cleric robe & surplice
  c.polygon([
    [x - 6 + lean * 0.4, y - 28],
    [x + 7 + lean * 0.5, y - 28],
    [x + 10 + stride * 0.4, y - 2],
    [x - 10 - stride * 0.4, y - 2],
  ], pal.cloth, true);
  // Central ceremonial stole / vestments
  c.shadedRect(x - 2 + lean * 0.5, y - 27, 5, 24, pal.cloth2);
  c.rect(x - 1 + lean * 0.5, y - 25, 3, 20, pal.gold[2]);

  // Shoulders / mantle
  c.shadedEllipse(x + lean * 0.5, y - 27, 9, 4.5, pal.cloth);
  c.line(x - 7 + lean * 0.5, y - 25, x + 8 + lean * 0.5, y - 25, pal.gold[2], 1.5);

  // Head & Face
  const hx = x + lean * 0.7;
  const hy = y - 34;
  c.shadedEllipse(hx + 1, hy, 4.8, 5, pal.skin);
  c.set(hx + 3, hy - 1, pal.outline);
  // Beard
  c.polygon([[hx - 1, hy + 2], [hx + 5, hy + 2], [hx + 3, hy + 7]], pal.cloth2, true);

  // Iconic Tall Medieval Bishop Mitre Hat!
  c.polygon([
    [hx - 6, hy - 3], [hx - 3, hy - 15], [hx + 1, hy - 11],
    [hx + 4, hy - 15], [hx + 6, hy - 3],
  ], pal.cloth2, true);
  c.line(hx - 6, hy - 3, hx + 6, hy - 3, pal.gold[2], 2);
  c.line(hx, hy - 12, hx, hy - 3, pal.gold[2], 1.5);
  c.line(hx - 3, hy - 8, hx + 3, hy - 8, pal.gold[2], 1.5);

  // Ornate Crozier Staff & Smite Magic
  const sx = x + 7 + lean * 0.6;
  const sy = y - 22;
  const sdx = Math.cos(staffAng), sdy = Math.sin(staffAng);
  c.shadedCapsule(x + 4 + lean * 0.5, y - 25, sx, sy, 2.3, pal.cloth);
  c.line(sx - sdx * 14, sy - sdy * 14, sx + sdx * 17, sy + sdy * 17, pal.gold[1], 2.4);
  c.line(sx - sdx * 14, sy - sdy * 14, sx + sdx * 17, sy + sdy * 17, pal.gold[3], 1);
  // Crozier crook / orb head
  const tx = sx + sdx * 18, ty = sy + sdy * 18;
  c.shadedEllipse(tx, ty, 3.8, 3.8, pal.gold);
  if (staffGlow > 0.2) {
    const gr = 3 + staffGlow * 3.5;
    c.ellipse(tx, ty, gr, gr, [pal.magic[1][0], pal.magic[1][1], pal.magic[1][2], 150]);
    c.ellipse(tx, ty, gr * 0.5, gr * 0.5, pal.magic[3]);
  }
  if (anim === 'attack' && (f === 4 || f === 5)) {
    drawLightning(c, tx, ty, tx + 13, ty + 6, pal, f);
  }

  c.outline(pal.outline);
}

// ---------------------------------------------------------------------------
// 5. QUEEN — Royal Medieval Sorceress (Flowing Gown + Crown + Arcane Lightning)
// ---------------------------------------------------------------------------
function drawQueen(c, pal, anim, f, n) {
  const t = f / n;
  const cyc = Math.sin(t * Math.PI * 2);
  let cx = 31, baseY = 56;
  let bob = 0, sway = 0, cast = 0, armUp = 0;

  if (anim === 'idle') {
    bob = Math.sin(t * Math.PI * 2) * 1.2;
    sway = Math.sin(t * Math.PI * 2) * 1.5;
  } else if (anim === 'walk') {
    // Graceful floating/gliding walk
    bob = -2 + Math.sin(t * Math.PI * 2) * 1.8;
    sway = cyc * 3.5;
  } else if (anim === 'attack') {
    if (f <= 2) {
      const k = f / 2;
      bob = -2 - k * 4; // levitates while charging arcane spell!
      armUp = k * 10;
      cast = 0.5 + k * 0.5;
    } else if (f <= 5) {
      bob = -5;
      armUp = 6;
      cast = 1.5;
      cx += 3;
    } else {
      const k = (f - 5) / 2;
      bob = -(1 - k) * 4;
      armUp = (1 - k) * 5;
      cast = (1 - k) * 0.6;
    }
  } else if (anim === 'victory') {
    bob = -3 + Math.sin(t * Math.PI * 2) * 2;
    armUp = 9;
    cast = 1;
  } else if (anim === 'death') {
    const k = f / (n - 1);
    if (k >= 0.7) {
      c.shadedEllipse(cx, baseY - 3, 15, 5, pal.cloth);
      c.shadedEllipse(cx + 3, baseY - 5, 9, 3.5, pal.cloth2);
      c.rect(cx + 12, baseY - 4, 7, 3, pal.gold[2]);
      c.set(cx + 13, baseY - 5, pal.gold[3]);
      c.set(cx + 15, baseY - 6, pal.gold[3]);
      c.set(cx + 17, baseY - 5, pal.gold[3]);
      c.outline(pal.outline);
      return;
    }
    const fallT = k / 0.7;
    const tmp = new PixelCanvas(c.w, c.h);
    drawQueen(tmp, pal, 'idle', 0, 6);
    c.blitRotated(tmp, 31, 54, -fallT * 1.4, -fallT * 3, fallT * 2);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.1 + k * 4;
      c.ellipse(31 + Math.cos(a) * (10 + k * 10), 30 + Math.sin(a) * (8 + k * 6), 1.6, 1.6, pal.magic[2]);
    }
    c.outline(pal.outline);
    return;
  }

  const x = cx;
  const y = baseY + bob;

  // Flowing royal cloak behind her
  c.polygon([
    [x - 6, y - 31], [x - 14 - sway, y - 8],
    [x - 4 - sway * 0.5, y - 3], [x + 4, y - 25],
  ], pal.cloth2, true);

  // Bell-shaped royal gown
  c.polygon([
    [x - 5, y - 26], [x + 5, y - 26],
    [x + 12 + sway * 0.5, y - 2],
    [x - 12 + sway * 0.5, y - 2],
  ], pal.cloth, true);
  // Ornate central skirt panel
  c.polygon([
    [x - 2, y - 25], [x + 3, y - 25],
    [x + 5 + sway * 0.3, y - 2],
    [x - 3 + sway * 0.3, y - 2],
  ], pal.cloth2, true);
  // Gold hem & sash
  c.line(x - 11 + sway * 0.5, y - 3, x + 11 + sway * 0.5, y - 3, pal.gold[2], 1.5);
  c.rect(x - 5, y - 23, 10, 2, pal.gold[2]);

  // Fitted bodice & collar
  c.shadedRect(x - 5, y - 32, 10, 9, pal.cloth);
  c.polygon([[x - 7, y - 32], [x - 3, y - 37], [x + 2, y - 32]], pal.gold, true);

  // Head & flowing hair
  const hx = x;
  const hy = y - 37;
  c.shadedEllipse(hx - 2, hy + 1, 5.5, 6, pal.isBlack ? pal.horse : pal.gold); // hair
  c.shadedEllipse(hx + 1, hy, 4.3, 4.6, pal.skin);
  c.set(hx + 3, hy - 1, pal.outline);

  // Royal Golden Queen's Crown
  c.rect(hx - 4, hy - 6, 9, 3, pal.gold[2]);
  c.line(hx - 4, hy - 6, hx - 5, hy - 10, pal.gold[3], 1);
  c.line(hx, hy - 6, hx, hy - 11, pal.gold[3], 1.5);
  c.line(hx + 4, hy - 6, hx + 5, hy - 10, pal.gold[3], 1);
  c.set(hx, hy - 5, pal.magic[2]); // crown jewel

  // Raised sorceress arms & arcane spellcasting!
  const handX = x + 10 + (cast > 1 ? 4 : 0);
  const handY = y - 27 - armUp;
  c.shadedCapsule(x + 3, y - 29, handX, handY, 2.1, pal.cloth);
  c.shadedEllipse(handX, handY, 2.2, 2.2, pal.skin);

  // Arcane energy orb & lightning discharge
  if (cast > 0.2) {
    const r = 3 + Math.min(5, cast * 3);
    c.ellipse(handX + 3, handY - 1, r, r, [pal.magic[1][0], pal.magic[1][1], pal.magic[1][2], 170]);
    c.ellipse(handX + 3, handY - 1, r * 0.55, r * 0.55, pal.magic[3]);
    if (cast > 1.1) {
      drawLightning(c, handX + 4, handY - 1, 61, handY - 4, pal, f);
      drawLightning(c, handX + 4, handY, 61, handY + 5, pal, f + 3);
    }
  } else {
    // Subtle shimmering idle sparkles around hand
    const sp = Math.sin(t * Math.PI * 2) * 3;
    c.set(handX + 2, handY - 3 + sp, pal.magic[2]);
    c.set(handX + 5, handY + 1 - sp, pal.magic[3]);
  }

  c.outline(pal.outline);
}

// ---------------------------------------------------------------------------
// 6. KING — Crowned Medieval Monarch (Royal Cape + Ermine + Broadsword)
// ---------------------------------------------------------------------------
function drawKing(c, pal, anim, f, n) {
  const t = f / n;
  const cyc = Math.sin(t * Math.PI * 2);
  let cx = 31, baseY = 56;
  let bob = 0, stride = 0, lean = 0, swordAng = -1.1, swordExt = 0;

  if (anim === 'idle') {
    bob = Math.sin(t * Math.PI * 2) * 0.8;
    swordAng = -1.1 + Math.sin(t * Math.PI * 2) * 0.06;
  } else if (anim === 'walk') {
    stride = cyc * 5.5;
    bob = -Math.abs(cyc) * 2.2;
    lean = 1.5;
    swordAng = -0.9 + cyc * 0.2;
  } else if (anim === 'attack') {
    if (f <= 2) {
      const k = f / 2;
      cx -= k * 3;
      swordAng = -1.6 - k * 0.9; // raise broadsword high overhead!
      bob = -k * 2;
    } else if (f <= 5) {
      const k = (f - 2) / 3;
      cx += 2 + Math.sin(k * Math.PI) * 6;
      lean = 4.5;
      stride = 5;
      swordAng = -2.1 + k * 2.7; // devastating downward royal cleave!
      swordExt = 4;
    } else {
      const k = (f - 5) / 2;
      cx += (1 - k) * 3;
      swordAng = 0.4 - k * 1.4;
    }
  } else if (anim === 'victory') {
    bob = -Math.abs(Math.sin(t * Math.PI * 2)) * 2.5;
    swordAng = -1.57;
    swordExt = 4;
  } else if (anim === 'death') {
    const k = f / (n - 1);
    if (k >= 0.7) {
      c.shadedEllipse(cx - 2, baseY - 3, 15, 5, pal.cloth);
      c.shadedRect(cx - 6, baseY - 6, 13, 5, pal.armor);
      c.rect(cx + 12, baseY - 4, 8, 3, pal.gold[2]);
      c.rect(cx + 13, baseY - 6, 2, 2, pal.gold[3]);
      c.rect(cx + 17, baseY - 6, 2, 2, pal.gold[3]);
      drawSword(c, cx - 12, baseY - 1, 0.08, 17, 3.2, pal);
      c.outline(pal.outline);
      return;
    }
    const fallT = k / 0.7;
    const tmp = new PixelCanvas(c.w, c.h);
    drawKing(tmp, pal, 'idle', 0, 6);
    c.blitRotated(tmp, 31, 54, -fallT * 1.4, -fallT * 4, fallT * 2);
    // Crown tumbling off dramatically!
    const crx = 34 + fallT * 14;
    const cry = 12 - Math.sin(fallT * Math.PI) * 9 + fallT * 24;
    c.rect(crx - 4, cry, 9, 4, pal.gold[2]);
    c.set(crx - 3, cry - 1, pal.gold[3]);
    c.set(crx, cry - 2, pal.gold[3]);
    c.set(crx + 3, cry - 1, pal.gold[3]);
    c.outline(pal.outline);
    return;
  }

  const x = cx;
  const y = baseY + bob;
  const capeWave = Math.sin(t * Math.PI * 2) * 2.5;

  // Flowing royal velvet cape behind the King
  c.polygon([
    [x - 7 + lean * 0.4, y - 32],
    [x - 16 - capeWave, y - 5],
    [x - 3 - capeWave * 0.5, y - 2],
    [x + 6, y - 24],
  ], pal.cloth, true);
  // Ermine/gold trim along cape edge
  c.line(x - 15 - capeWave, y - 5, x - 3 - capeWave * 0.5, y - 2, pal.cloth2[3], 2);

  // Armored royal legs
  c.shadedCapsule(x - 3 - stride * 0.6, y - 14, x - 4 - stride, y - 2, 3, pal.armor);
  c.shadedCapsule(x + 3 + stride * 0.6, y - 14, x + 4 + stride, y - 2, 3, pal.armor);
  c.shadedEllipse(x - 3 - stride, y - 1, 3.8, 2.2, pal.armor);
  c.shadedEllipse(x + 5 + stride, y - 1, 4, 2.2, pal.armor);

  // Royal tunic skirt
  c.polygon([
    [x - 7, y - 17], [x + 8 + lean * 0.4, y - 17],
    [x + 9 + stride * 0.3, y - 9], [x - 8 - stride * 0.3, y - 9],
  ], pal.cloth, true);

  // Broad armored chest + royal gold breastplate cross
  c.shadedRect(x - 7 + lean * 0.4, y - 31, 15, 15, pal.armor);
  c.shadedRect(x - 2 + lean * 0.5, y - 30, 5, 13, pal.cloth);
  c.rect(x - 7 + lean * 0.4, y - 18, 15, 2.5, pal.gold[2]);
  // Royal fur/gold shoulder mantle
  c.shadedEllipse(x + lean * 0.5, y - 31, 10, 3.5, pal.cloth2);

  // Head + Bearded Monarch Face
  const hx = x + lean * 0.7;
  const hy = y - 37;
  c.shadedEllipse(hx + 1, hy, 5, 5, pal.skin);
  c.set(hx + 3, hy - 1, pal.outline);
  // Regal beard
  c.polygon([[hx - 2, hy + 2], [hx + 6, hy + 2], [hx + 3, hy + 7], [hx - 1, hy + 6]], pal.isBlack ? pal.horse : pal.cloth2, true);

  // Iconic Golden Medieval Crown + Cross/Spikes!
  c.shadedRect(hx - 6, hy - 7, 12, 4, pal.gold);
  c.rect(hx - 6, hy - 10, 2, 3, pal.gold[3]);
  c.rect(hx - 1, hy - 12, 3, 5, pal.gold[3]);
  c.rect(hx + 4, hy - 10, 2, 3, pal.gold[3]);
  if (!pal.isBlack) {
    // Royal orb & cross atop white king crown
    c.rect(hx - 2, hy - 11, 5, 1, pal.gold[3]);
  }
  c.set(hx, hy - 5, pal.cloth[2]); // royal ruby/sapphire gem

  // Royal Broadsword arm & Gleaming Greatsword!
  const shX = x + 6 + lean * 0.6;
  const shY = y - 27;
  const handX = shX + Math.cos(swordAng) * (5 + swordExt) + 2;
  const handY = shY + Math.sin(swordAng) * (5 + swordExt) + 2;
  c.shadedCapsule(shX, shY, handX, handY, 2.6, pal.armor);
  drawSword(c, handX, handY, swordAng, 20, 3.6, pal, anim === 'attack' && f >= 3 && f <= 4);

  if (anim === 'attack' && (f === 3 || f === 4)) {
    drawSlashArc(c, x + 9, y - 22, 18, -1.6, 0.8, pal.gold);
  }

  c.outline(pal.outline);
}

// ---------------------------------------------------------------------------
// Sprite Sheet Builder (8 cols x 5 rows @ 64x64 = 512x320)
// ---------------------------------------------------------------------------
const ANIM_SPEC = [
  { name: 'idle', frames: 6, fps: 5 },
  { name: 'walk', frames: 8, fps: 12 },
  { name: 'attack', frames: 8, fps: 12, hitFrame: 4 },
  { name: 'death', frames: 8, fps: 10 },
  { name: 'victory', frames: 6, fps: 8 },
];

const DRAWERS = {
  pawn: drawPawn,
  rook: drawRook,
  knight: drawKnight,
  bishop: drawBishop,
  queen: drawQueen,
  king: drawKing,
};

function generatePieceSheet(colorKey, pieceKey, {
  drawers = DRAWERS,
  palettes = PALETTES,
  prefix = '',
} = {}) {
  const FW = 64, FH = 64, COLS = 8, ROWS = ANIM_SPEC.length;
  const sheet = new PixelCanvas(FW * COLS, FH * ROWS);
  const pal = palettes[colorKey];
  const drawFn = drawers[pieceKey];

  for (let row = 0; row < ROWS; row++) {
    const spec = ANIM_SPEC[row];
    for (let f = 0; f < spec.frames; f++) {
      const frame = new PixelCanvas(FW, FH);
      drawFn(frame, pal, spec.name, f, spec.frames);
      sheet.blit(frame, f * FW, row * FH);
    }
  }
  const filename = `${prefix}${colorKey}_${pieceKey}.png`;
  sheet.savePNG(path.join(OUT_DIR, filename));
  return filename;
}

// ---------------------------------------------------------------------------
// Generate 16-bit VGA Title Banner (480x180)
// ---------------------------------------------------------------------------
function generateTitleBanner() {
  const W = 480, H = 180;
  const c = new PixelCanvas(W, H);

  // Dithered 16-bit dusk medieval sky gradient
  const skyRamp = [hex('#12132e'), hex('#231e4d'), hex('#482962'), hex('#8a3c58'), hex('#d66a42'), hex('#f5b856')];
  for (let y = 0; y < 115; y++) {
    const t = y / 115;
    for (let x = 0; x < W; x++) {
      c.set(x, y, c.pickRamp(skyRamp, t, x, y));
    }
  }

  // Retro pixel stars in upper sky
  const stars = [[25,18],[64,12],[112,26],[175,15],[230,20],[290,11],[345,25],[402,16],[448,22],[92,40],[380,38]];
  for (const [sx, sy] of stars) {
    c.set(sx, sy, hex('#fff6c8'));
    c.set(sx + 1, sy, hex('#c4d8ff'));
  }

  // Distant medieval castle silhouettes on horizon
  const castleCol = hex('#1d1734');
  const castleHi = hex('#342854');
  // Left citadel
  c.rect(18, 42, 46, 75, castleCol);
  c.rect(10, 32, 16, 85, castleCol);
  c.rect(56, 52, 22, 65, castleCol);
  for (let bx = 10; bx < 76; bx += 6) c.rect(bx, 28, 4, 5, castleCol);
  c.rect(20, 44, 3, 60, castleHi);
  // Warm lit castle windows
  c.rect(28, 56, 4, 7, hex('#ffca58'));
  c.rect(44, 56, 4, 7, hex('#ffca58'));
  c.rect(16, 44, 3, 6, hex('#ff9c38'));

  // Right dark fortress
  c.rect(412, 38, 52, 80, castleCol);
  c.rect(456, 26, 18, 92, castleCol);
  c.rect(392, 54, 24, 64, castleCol);
  for (let bx = 392; bx < 474; bx += 6) c.rect(bx, 22, 4, 6, castleCol);
  c.rect(424, 52, 4, 7, hex('#ff4838'));
  c.rect(442, 52, 4, 7, hex('#ff4838'));

  // Perspective medieval stone chessboard courtyard floor (y = 110..180)
  const lightTile = [hex('#8c8070'), hex('#b4a690'), hex('#d6cab4'), hex('#eee6d6')];
  const darkTile = [hex('#2c3242'), hex('#3d475c'), hex('#526078'), hex('#6b7b96')];
  for (let y = 110; y < H; y++) {
    const depth = (y - 110) / (H - 110); // 0 far -> 1 near
    const rowIdx = Math.floor(depth * 5);
    for (let x = 0; x < W; x++) {
      const centered = (x - W / 2) / (0.45 + depth * 0.95);
      const colIdx = Math.floor((centered + 240) / 48);
      const isLight = ((rowIdx + colIdx) & 1) === 0;
      const ramp = isLight ? lightTile : darkTile;
      const shade = 0.25 + depth * 0.65;
      c.set(x, y, c.pickRamp(ramp, shade, x, y));
    }
  }
  // Carved courtyard stone parapet behind floor
  c.shadedRect(0, 104, W, 8, PALETTES.white.stone);

  // Stamp warring champions from our actual sprite drawers onto the banner!
  const stamp = (colorKey, pieceKey, anim, frameIdx, total, dx, dy, flip = false, scale = 2) => {
    const tmp = new PixelCanvas(64, 64);
    DRAWERS[pieceKey](tmp, PALETTES[colorKey], anim, frameIdx, total);
    for (let sy = 0; sy < 64; sy++) {
      for (let sx = 0; sx < 64; sx++) {
        const si = (sy * 64 + sx) * 4;
        if (tmp.data[si + 3] < 128) continue;
        const col = [tmp.data[si], tmp.data[si + 1], tmp.data[si + 2], tmp.data[si + 3]];
        const fx = flip ? (63 - sx) : sx;
        c.rect(dx + fx * scale, dy + sy * scale, scale, scale, col);
      }
    }
  };

  // White army charging from left
  stamp('white', 'rook', 'attack', 4, 8, 2, 42, false, 2);
  stamp('white', 'knight', 'attack', 3, 8, 72, 52, false, 2);
  stamp('white', 'king', 'attack', 3, 8, 132, 46, false, 2);

  // Black army clashing from right
  stamp('black', 'king', 'attack', 3, 8, 224, 46, true, 2);
  stamp('black', 'queen', 'attack', 4, 8, 290, 48, true, 2);
  stamp('black', 'rook', 'attack', 2, 8, 356, 42, true, 2);

  // Central clash sparks right where the Kings' broadswords cross!
  const sparkCol = [hex('#ff8822'), hex('#ffdd44'), hex('#ffffff')];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const r = 7 + (i % 3) * 8;
    c.line(240, 104, 240 + Math.cos(a) * r, 104 + Math.sin(a) * r, sparkCol[i % 3], i % 2 === 0 ? 2 : 1);
  }
  c.ellipse(240, 104, 5, 5, hex('#ffffff'));

  c.savePNG(path.join(OUT_DIR, 'title_banner.png'));
}

// ---------------------------------------------------------------------------
// Generate Animated Castle Torch Sprite Sheet (4 frames @ 32x48 = 128x48)
// ---------------------------------------------------------------------------
function generateTorchSheet() {
  const FW = 32, FH = 48, FRAMES = 4;
  const sheet = new PixelCanvas(FW * FRAMES, FH);
  const iron = PALETTES.black.armor;
  const fire = [hex('#b82410'), hex('#f06418'), hex('#ffc42e'), hex('#fff8b0')];

  for (let f = 0; f < FRAMES; f++) {
    const c = new PixelCanvas(FW, FH);
    const wave = Math.sin((f / FRAMES) * Math.PI * 2) * 2;
    // Wall bracket & iron sconce
    c.shadedRect(13, 24, 6, 18, iron);
    c.shadedRect(10, 20, 12, 5, iron);
    c.shadedRect(11, 30, 10, 4, iron);
    // Flickering multi-layered pixel flame
    c.polygon([[10, 21], [16 + wave, 5 - (f % 2) * 2], [22, 21]], fire[0]);
    c.polygon([[12, 21], [16 + wave * 0.7, 9 - ((f + 1) % 2) * 2], [20, 21]], fire[1]);
    c.polygon([[13, 21], [16 + wave * 0.4, 13], [19, 21]], fire[2]);
    c.ellipse(16, 18, 2, 3, fire[3]);
    // Sparks floating upward
    c.set(14 + ((f * 3) % 5), 5 - f, fire[2]);
    c.set(18 - ((f * 2) % 4), 8 - (f % 3) * 2, fire[3]);
    c.outline(PALETTES.black.outline);
    sheet.blit(c, f * FW, 0);
  }
  sheet.savePNG(path.join(OUT_DIR, 'torch.png'));
}

// ---------------------------------------------------------------------------
// Run All Generators & Write Manifest
// ---------------------------------------------------------------------------
const manifest = {
  frameWidth: 64,
  frameHeight: 64,
  cols: 8,
  rows: ANIM_SPEC.length,
  animations: Object.fromEntries(
    ANIM_SPEC.map((s, row) => [s.name, { row, frames: s.frames, fps: s.fps, hitFrame: s.hitFrame ?? null }])
  ),
  sheets: {},
  themes: {
    medieval: { sheets: {} },
    futuristic: { sheets: {} },
  },
};

const pieceTypes = ['pawn', 'rook', 'knight', 'bishop', 'queen', 'king'];
const colors = [
  ['w', 'white'],
  ['b', 'black'],
];

const FUTURISTIC_PALETTES = createFuturisticPalettes(hex);
const FUTURISTIC_DRAWERS = getFuturisticDrawers(PixelCanvas);

for (const [shortC, fullC] of colors) {
  manifest.sheets[shortC] = {};
  manifest.themes.medieval.sheets[shortC] = {};
  manifest.themes.futuristic.sheets[shortC] = {};
  for (const p of pieceTypes) {
    const shortP = p === 'knight' ? 'n' : p[0];

    const medFile = generatePieceSheet(fullC, p);
    manifest.sheets[shortC][shortP] = `assets/sprites/${medFile}`;
    manifest.themes.medieval.sheets[shortC][shortP] = `assets/sprites/${medFile}`;

    const futFile = generatePieceSheet(fullC, p, {
      drawers: FUTURISTIC_DRAWERS,
      palettes: FUTURISTIC_PALETTES,
      prefix: 'futuristic_',
    });
    manifest.themes.futuristic.sheets[shortC][shortP] = `assets/sprites/${futFile}`;
  }
}

generateTitleBanner();
generateTorchSheet();
generateFuturisticTitleBanner(PixelCanvas, hex, FUTURISTIC_PALETTES, path.join(OUT_DIR, 'futuristic_title_banner.png'));
generateBeaconSheet(PixelCanvas, hex, path.join(OUT_DIR, 'futuristic_beacon.png'));

manifest.titleBanner = 'assets/sprites/title_banner.png';
manifest.torch = { file: 'assets/sprites/torch.png', frameWidth: 32, frameHeight: 48, frames: 4, fps: 10 };

manifest.themes.medieval.titleBanner = 'assets/sprites/title_banner.png';
manifest.themes.medieval.torch = { file: 'assets/sprites/torch.png', frameWidth: 32, frameHeight: 48, frames: 4, fps: 10 };

manifest.themes.futuristic.titleBanner = 'assets/sprites/futuristic_title_banner.png';
manifest.themes.futuristic.torch = { file: 'assets/sprites/futuristic_beacon.png', frameWidth: 32, frameHeight: 48, frames: 4, fps: 10 };

fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log('Generated all 24 Battle Chess animated sprite sheets (12 Medieval 1988 + 12 Futuristic 2188) + torches/beacons + title banners + manifest.json!');
