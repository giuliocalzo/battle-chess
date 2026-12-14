// Futuristic 2188 Cyber-Mecha Battle Chess — 16-Bit Pixel Art Animated Asset Drawers
// Produces all 6 futuristic chess pieces (Pawn, Rook, Knight, Bishop, Queen, King),
// animated neon plasma beacon pylons, and the futuristic starship bridge title banner.

export function createFuturisticPalettes(hex) {
  return {
    white: {
      outline: hex('#0b1322'),
      hull: [hex('#5e728c'), hex('#9ab2cc'), hex('#d4e4f5'), hex('#f7fbff')],
      accent: [hex('#0c4a82'), hex('#1684d4'), hex('#32c4ff'), hex('#a8f4ff')],
      darkTech: [hex('#1c2638'), hex('#30405c'), hex('#4c6082'), hex('#748cae')],
      gold: [hex('#7a5b14'), hex('#c89c28'), hex('#f8d65a'), hex('#fff8b8')],
      neon: [hex('#0a78c4'), hex('#24d4ff'), hex('#9af4ff'), hex('#ffffff')],
      exhaust: [hex('#1466d6'), hex('#38b8ff'), hex('#9ef0ff'), hex('#ffffff')],
      isBlack: false,
    },
    black: {
      outline: hex('#0c070f'),
      hull: [hex('#1c1e2a'), hex('#313548'), hex('#4e5470'), hex('#7880a2')],
      accent: [hex('#5e0c20'), hex('#a81838'), hex('#ee2e50'), hex('#ff7c8e')],
      darkTech: [hex('#12121b'), hex('#222232'), hex('#383850'), hex('#565678')],
      gold: [hex('#7c3810'), hex('#c4621c'), hex('#f89c36'), hex('#ffe488')],
      neon: [hex('#9c1038'), hex('#ff2654'), hex('#ff7a66'), hex('#fff4b8')],
      exhaust: [hex('#8c1438'), hex('#e62e58'), hex('#ff784c'), hex('#fff099')],
      isBlack: true,
    },
  };
}

function drawPlasmaBlade(c, x, y, angle, length, width, pal, flare = false) {
  const dx = Math.cos(angle), dy = Math.sin(angle);
  const px = -dy, py = dx;
  // Cyber hilt
  c.line(x - dx * 4, y - dy * 4, x + dx * 3, y + dy * 3, pal.darkTech[2], 2.5);
  c.ellipse(x + dx * 3, y + dy * 3, 2.2, 2.2, pal.gold[2]);
  // Outer neon plasma glow
  const bx = x + dx * 3.5, by = y + dy * 3.5;
  const tx = x + dx * length, ty = y + dy * length;
  const gw = width * (flare ? 1.35 : 1.0);
  c.line(bx, by, tx, ty, [pal.neon[1][0], pal.neon[1][1], pal.neon[1][2], 180], gw + 2.2);
  c.line(bx, by, tx, ty, pal.neon[2], gw * 0.75);
  c.line(bx, by, tx, ty, pal.neon[3], 1.2);
  if (flare) {
    c.ellipse(tx, ty, 3, 3, pal.neon[3]);
    c.line(bx + px * 2, by + py * 2, tx, ty, pal.neon[2], 1);
  }
}

function drawLaserBeam(c, x0, y0, x1, y1, pal, thickness = 3) {
  c.line(x0, y0, x1, y1, [pal.neon[1][0], pal.neon[1][1], pal.neon[1][2], 175], thickness + 3);
  c.line(x0, y0, x1, y1, pal.neon[2], thickness);
  c.line(x0, y0, x1, y1, pal.neon[3], 1.2);
}

function drawEnergyArc(c, cx, cy, r, startAng, endAng, ramp) {
  const steps = 18;
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    const a = startAng + (endAng - startAng) * t;
    const thick = Math.sin(t * Math.PI) * 3.8 + 0.9;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    c.ellipse(x, y, thick * 0.75, thick * 0.75, ramp[Math.min(3, Math.floor(t * 3) + 1)]);
  }
}

function drawElectricArc(c, x0, y0, x1, y1, pal, seed = 0) {
  const segs = 6;
  let lx = x0, ly = y0;
  for (let i = 1; i <= segs; i++) {
    const t = i / segs;
    const jitter = i < segs ? Math.sin(i * 5.3 + seed * 3.7) * 4.5 : 0;
    const nx = x0 + (x1 - x0) * t;
    const ny = y0 + (y1 - y0) * t + jitter;
    c.line(lx, ly, nx, ny, pal.neon[1], 3);
    c.line(lx, ly, nx, ny, pal.neon[3], 1);
    lx = nx; ly = ny;
  }
}

// ---------------------------------------------------------------------------
// 1. FUTURISTIC PAWN — Cyber Trooper (Exo-Suit + Holo-Shield + Energy Saber)
// ---------------------------------------------------------------------------
function drawCyberPawn(c, pal, anim, f, n, PixelCanvas) {
  const t = f / n;
  const cyc = Math.sin(t * Math.PI * 2);
  let cx = 31, baseY = 55;
  let bob = 0, stride = 0, lean = 0, bladeAng = -0.85, bladeExt = 0, shieldShift = 0;

  if (anim === 'death') {
    const k = f / (n - 1);
    if (k < 0.72) {
      const fallT = k / 0.72;
      const tmp = new PixelCanvas(c.w, c.h);
      drawCyberPawn(tmp, pal, 'idle', 0, 6, PixelCanvas);
      c.blitRotated(tmp, 31, 54, -fallT * 1.4, -fallT * 4, fallT * 2);
      // Shattering holo-shield pixels & sparks
      for (let i = 0; i < 6; i++) {
        const sx = 20 - fallT * 12 + Math.sin(i * 2.1) * 5;
        const sy = 34 - fallT * 6 + i * 3;
        c.rect(sx, sy, 2, 2, pal.neon[i % 2 === 0 ? 2 : 3]);
      }
      c.outline(pal.outline);
      return;
    }
    const gy = 53;
    c.shadedEllipse(cx + 1, gy - 1, 13, 4.5, pal.hull);
    c.shadedRect(cx - 5, gy - 4, 10, 4, pal.darkTech);
    c.shadedEllipse(cx + 13, gy - 1, 5, 4.5, pal.hull);
    c.rect(cx + 14, gy - 2, 3, 2, pal.neon[0]); // powered-down visor
    c.line(cx - 10, gy + 2, cx + 4, gy + 2, pal.darkTech[2], 2);
    c.outline(pal.outline);
    return;
  }

  if (anim === 'idle') {
    bob = Math.round(Math.sin(t * Math.PI * 2) * 0.9);
    bladeAng = -0.85 + Math.sin(t * Math.PI * 2) * 0.08;
  } else if (anim === 'walk') {
    stride = cyc * 6;
    bob = -Math.abs(cyc) * 2.5;
    lean = 2;
    bladeAng = -0.65 + cyc * 0.25;
    shieldShift = -cyc * 1.5;
  } else if (anim === 'attack') {
    if (f <= 2) {
      const k = f / 2;
      cx -= k * 3;
      bladeAng = -1.8 - k * 0.4;
    } else if (f <= 5) {
      const k = (f - 2) / 3;
      cx += 3 + Math.sin(k * Math.PI) * 7;
      lean = 4;
      stride = 5;
      bladeAng = -1.2 + k * 1.8;
      bladeExt = 4;
    } else {
      const k = (f - 5) / 2;
      cx += (1 - k) * 3;
      bladeAng = 0.2 - k * 1.0;
    }
  } else if (anim === 'victory') {
    bob = -Math.abs(Math.sin(t * Math.PI * 2)) * 3;
    bladeAng = -1.57;
    bladeExt = 3;
  }

  const x = cx, y = baseY + bob;

  // Exo-suit legs with glowing knee vents
  c.shadedCapsule(x - 3 - stride * 0.6, y - 13, x - 4 - stride, y - 2, 2.7, pal.darkTech);
  c.shadedRect(x - 6 - stride, y - 5, 6, 4, pal.hull);
  c.shadedCapsule(x + 2 + stride * 0.6, y - 13, x + 3 + stride, y - 2, 2.8, pal.darkTech);
  c.shadedRect(x + 1 + stride, y - 5, 6, 4, pal.hull);

  // Armored chest & reactor core
  c.shadedRect(x - 6 + lean * 0.4, y - 27, 13, 14, pal.hull);
  c.shadedRect(x - 5 + lean * 0.4, y - 17, 11, 4, pal.darkTech);
  // Glowing chest core
  c.rect(x - 1 + lean * 0.5, y - 24, 4, 4, pal.neon[2]);
  c.set(x + lean * 0.5, y - 23, pal.neon[3]);
  // Shoulder pauldron with neon stripe
  c.shadedEllipse(x + 6 + lean * 0.5, y - 25, 4, 3.2, pal.hull);
  c.set(x + 6 + lean * 0.5, y - 25, pal.neon[2]);

  // Cyber arm + Plasma Energy Saber!
  const shX = x + 5 + lean * 0.6;
  const shY = y - 23;
  const handX = shX + Math.cos(bladeAng) * (5 + bladeExt) + 2;
  const handY = shY + Math.sin(bladeAng) * (5 + bladeExt) + 2;
  c.shadedCapsule(shX, shY, handX, handY, 2.2, pal.darkTech);
  drawPlasmaBlade(c, handX, handY, bladeAng, 16, 2.4, pal, anim === 'attack' && f >= 3 && f <= 5);
  if (anim === 'attack' && (f === 3 || f === 4)) {
    drawEnergyArc(c, x + 9, y - 20, 15, -1.2, 0.7, pal.neon);
  }

  // Sleek Cyber Helmet + Glowing Visor + Antenna
  const hx = x + lean * 0.8;
  const hy = y - 33;
  c.shadedEllipse(hx, hy, 5.8, 5.2, pal.hull);
  c.rect(hx - 1, hy - 2, 7, 3, pal.outline);
  c.rect(hx, hy - 1, 5, 2, pal.neon[2]);
  c.rect(hx + 2, hy - 1, 2, 1, pal.neon[3]);
  // Comm antenna / stealth fin
  if (!pal.isBlack) {
    c.line(hx - 4, hy - 4, hx - 6, hy - 10, pal.darkTech[2], 1.5);
    c.set(hx - 6, hy - 10, pal.neon[3]);
  } else {
    c.polygon([[hx - 3, hy - 4], [hx - 8, hy - 9], [hx + 1, hy - 5]], pal.accent, true);
  }

  // Translucent Hexagonal Holographic Riot Shield!
  const sdx = x - 7 + shieldShift;
  const sdy = y - 20;
  c.polygon([
    [sdx - 5, sdy - 7], [sdx + 4, sdy - 8], [sdx + 6, sdy],
    [sdx + 4, sdy + 8], [sdx - 5, sdy + 7], [sdx - 7, sdy],
  ], [pal.neon[1][0], pal.neon[1][1], pal.neon[1][2], 150]);
  c.line(sdx - 5, sdy - 7, sdx + 4, sdy - 8, pal.neon[3], 1.2);
  c.line(sdx + 4, sdy - 8, sdx + 6, sdy, pal.neon[3], 1.2);
  c.line(sdx + 6, sdy, sdx + 4, sdy + 8, pal.neon[3], 1.2);
  c.line(sdx - 5, sdy + 7, sdx - 7, sdy, pal.neon[2], 1.2);
  c.shadedRect(sdx - 2, sdy - 3, 4, 6, pal.darkTech); // shield emitter

  c.outline(pal.outline);
}

// ---------------------------------------------------------------------------
// 2. FUTURISTIC ROOK — Orbital Defense Turret -> Heavy Assault Mech!
// ---------------------------------------------------------------------------
function drawCyberRook(c, pal, anim, f, n) {
  const t = f / n;
  const cyc = Math.sin(t * Math.PI * 2);
  let cx = 32, baseY = 56;

  if (anim === 'idle') {
    // Sleek armored Cyber Defense Bunker / Railgun Turret with sweeping scanner!
    const pulse = Math.round(Math.sin(t * Math.PI * 2) * 0.7);
    const scanX = Math.round(Math.sin(t * Math.PI * 2) * 4);
    // Heavy armored hex base
    c.shadedRect(cx - 15, baseY - 7, 30, 7, pal.darkTech);
    c.shadedRect(cx - 13, baseY - 12, 26, 6, pal.hull);
    // Armored tower core
    c.polygon([
      [cx - 11, baseY - 11], [cx + 11, baseY - 11],
      [cx + 10, baseY - 37 + pulse], [cx - 10, baseY - 37 + pulse],
    ], pal.hull, true);
    // Glowing vertical reactor energy conduit
    c.rect(cx - 3, baseY - 33 + pulse, 6, 20, pal.darkTech[0]);
    c.rect(cx - 1, baseY - 31 + pulse, 2, 16, pal.neon[2]);
    c.rect(cx - 1, baseY - 26 + pulse + (f % 3), 2, 4, pal.neon[3]);
    // Side armor fins
    c.shadedRect(cx - 14, baseY - 28 + pulse, 3, 14, pal.accent);
    c.shadedRect(cx + 11, baseY - 28 + pulse, 3, 14, pal.accent);
    // Turret crown + twin railgun sensor pylons
    c.shadedRect(cx - 14, baseY - 42 + pulse, 28, 6, pal.darkTech);
    c.shadedRect(cx - 13, baseY - 48 + pulse, 5, 7, pal.hull);
    c.shadedRect(cx - 3, baseY - 47 + pulse, 6, 6, pal.hull);
    c.shadedRect(cx + 8, baseY - 48 + pulse, 5, 7, pal.hull);
    c.rect(cx - 11, baseY - 48 + pulse, 1, 5, pal.neon[2]);
    c.rect(cx + 10, baseY - 48 + pulse, 1, 5, pal.neon[2]);
    // Sweeping Cylon/Sentinel scanner visor!
    c.rect(cx - 8, baseY - 39 + pulse, 16, 3, pal.outline);
    c.rect(cx - 2 + scanX, baseY - 39 + pulse, 4, 3, pal.neon[2]);
    c.rect(cx - 1 + scanX, baseY - 39 + pulse, 2, 2, pal.neon[3]);
    c.outline(pal.outline);
    return;
  }

  if (anim === 'death') {
    const k = f / (n - 1);
    if (k >= 0.72) {
      // Smoking mech wreckage pile + flickering reactor core
      c.shadedRect(cx - 15, baseY - 6, 12, 6, pal.hull);
      c.shadedRect(cx - 2, baseY - 8, 13, 8, pal.darkTech);
      c.shadedRect(cx + 9, baseY - 5, 8, 5, pal.hull);
      c.rect(cx - 4, baseY - 5, 5, 2, pal.neon[1]);
      c.set(cx - 6, baseY - 10, pal.gold[2]);
      c.set(cx + 5, baseY - 11, pal.neon[2]);
      c.outline(pal.outline);
      return;
    }
    const split = k * 14;
    const drop = k * 13;
    c.shadedRect(cx - 12 - split * 0.4, baseY - 18 + drop * 0.5, 11, 14, pal.darkTech);
    c.shadedRect(cx + 1 + split * 0.4, baseY - 18 + drop * 0.5, 11, 14, pal.darkTech);
    c.shadedRect(cx - 14 - split, baseY - 38 + drop, 12, 16, pal.hull);
    c.shadedRect(cx + 2 + split, baseY - 35 + drop * 1.1, 12, 15, pal.hull);
    // Reactor overload explosion flash!
    c.ellipse(cx, baseY - 26 + drop * 0.4, 7 * (1 - k * 0.5), 7 * (1 - k * 0.5), pal.neon[2]);
    c.ellipse(cx, baseY - 26 + drop * 0.4, 3.5, 3.5, pal.neon[3]);
    c.outline(pal.outline);
    return;
  }

  // WALK / ATTACK / VICTORY: Bipedal Heavy Assault Battle Mech!
  let bob = 0, stride = 0, armRaiseL = 0, armRaiseR = 0, blast = 0, lean = 0;

  if (anim === 'walk') {
    stride = cyc * 6;
    bob = -Math.abs(cyc) * 3;
    lean = 2;
    armRaiseL = -cyc * 5;
    armRaiseR = cyc * 5;
  } else if (anim === 'attack') {
    if (f <= 2) {
      const k = f / 2;
      bob = -k * 4;
      armRaiseL = -14 * k;
      armRaiseR = -16 * k;
      cx -= k * 2;
    } else if (f <= 5) {
      const k = Math.min(1, (f - 2) / 2);
      bob = k * 4;
      lean = 5;
      cx += k * 6;
      armRaiseL = -14 + k * 24;
      armRaiseR = -16 + k * 26;
      blast = f >= 4 ? 1 : 0;
    } else {
      const k = (f - 5) / 2;
      bob = (1 - k) * 3;
      armRaiseL = (1 - k) * 8;
      armRaiseR = (1 - k) * 8;
    }
  } else if (anim === 'victory') {
    bob = -Math.abs(Math.sin(t * Math.PI * 2)) * 3;
    armRaiseL = -14 + Math.sin(t * Math.PI * 2) * 3;
    armRaiseR = -14 - Math.sin(t * Math.PI * 2) * 3;
  }

  const x = cx, y = baseY + bob;

  // Hydraulic mech legs
  c.shadedRect(x - 10 - stride * 0.7, y - 15, 7, 13, pal.darkTech);
  c.shadedRect(x - 12 - stride * 0.8, y - 4, 10, 4, pal.hull);
  c.shadedRect(x + 3 + stride * 0.7, y - 15, 7, 13, pal.darkTech);
  c.shadedRect(x + 2 + stride * 0.8, y - 4, 10, 4, pal.hull);

  // Back hydraulic arm + plasma fist
  const lax = x - 14 + lean * 0.5, lay = y - 24 + armRaiseL;
  c.shadedCapsule(x - 10, y - 32, lax, lay, 3.8, pal.darkTech);
  c.shadedRect(lax - 4, lay - 3, 9, 8, pal.hull);
  c.rect(lax - 2, lay + 2, 5, 2, pal.neon[2]);

  // Hulking armored Mech chassis + glowing arc-reactor core
  c.shadedRect(x - 12 + lean * 0.4, y - 37, 24, 23, pal.hull);
  c.shadedRect(x - 10 + lean * 0.4, y - 34, 20, 6, pal.accent);
  c.shadedEllipse(x + lean * 0.5, y - 24, 4.5, 4.5, pal.darkTech);
  c.ellipse(x + lean * 0.5, y - 24, 2.8, 2.8, pal.neon[2]);
  c.ellipse(x + lean * 0.5, y - 24, 1.3, 1.3, pal.neon[3]);

  // Mech sensor turret head + shoulder missile pods!
  const hx = x + lean * 0.7, hy = y - 44;
  c.shadedRect(hx - 12, hy, 24, 8, pal.darkTech);
  c.shadedRect(hx - 12, hy - 5, 5, 5, pal.accent); // left missile pod
  c.shadedRect(hx + 7, hy - 5, 5, 5, pal.accent);  // right missile pod
  c.shadedRect(hx - 4, hy - 4, 8, 4, pal.hull);
  c.rect(hx - 7, hy + 2, 14, 3, pal.outline);
  c.rect(hx - 5, hy + 2, 10, 2, pal.neon[2]);
  c.rect(hx - 2, hy + 2, 4, 1, pal.neon[3]);

  // Front massive hydraulic power-fist!
  const rax = x + 15 + lean * 0.9, ray = y - 22 + armRaiseR;
  c.shadedCapsule(x + 9 + lean * 0.5, y - 32, rax, ray, 4.2, pal.darkTech);
  c.shadedRect(rax - 5, ray - 4, 11, 10, pal.hull);
  c.rect(rax - 3, ray + 3, 7, 2, pal.neon[2]);

  if (blast) {
    // Seismic plasma ground shockwave!
    for (let i = -2; i <= 2; i++) {
      c.ellipse(rax + i * 5, baseY - 3 - Math.abs(i) * 1.5, 2.5, 2.5, pal.neon[2]);
    }
    c.ellipse(rax, baseY - 3, 4, 2, pal.neon[3]);
  }

  c.outline(pal.outline);
}

// ---------------------------------------------------------------------------
// 3. FUTURISTIC KNIGHT — Anti-Grav Hover-Bike Cyber Lancer!
// ---------------------------------------------------------------------------
function drawCyberKnight(c, pal, anim, f, n) {
  const t = f / n;
  const cyc = Math.sin(t * Math.PI * 2);
  let cx = 30, baseY = 55;
  let hover = 0, pitch = 0, boost = 0, lanceAng = -0.22, lancePush = 0;

  if (anim === 'death') {
    const k = f / (n - 1);
    if (k >= 0.7) {
      // Crashed hover-cycle chassis & dark lance
      c.shadedEllipse(cx, baseY - 4, 16, 5, pal.hull);
      c.shadedRect(cx - 8, baseY - 7, 14, 4, pal.accent);
      c.rect(cx - 12, baseY - 3, 4, 2, pal.neon[1]);
      c.line(cx - 16, baseY - 1, cx + 18, baseY - 2, pal.darkTech[2], 2);
      c.outline(pal.outline);
      return;
    }
    const toss = k / 0.7;
    const kx = cx - 4 - toss * 13;
    const ky = baseY - 28 - Math.sin(toss * Math.PI) * 10 + toss * 18;
    const bx = cx + toss * 9;
    // Spinning hover-bike
    c.shadedEllipse(bx, baseY - 15, 16, 5.5, pal.hull);
    c.shadedRect(bx - 10, baseY - 18, 18, 5, pal.accent);
    c.ellipse(bx - 14, baseY - 15, 4, 3, pal.neon[2]);
    // Ejected cyber rider
    c.shadedEllipse(kx, ky, 5.5, 5, pal.hull);
    c.shadedEllipse(kx - 1, ky - 6, 4.5, 4.5, pal.hull);
    c.rect(kx - 1, ky - 7, 4, 2, pal.neon[2]);
    c.outline(pal.outline);
    return;
  }

  if (anim === 'idle') {
    hover = Math.sin(t * Math.PI * 2) * 2.2;
    lanceAng = -0.55 + Math.sin(t * Math.PI * 2) * 0.06;
    boost = 0.5;
  } else if (anim === 'walk') {
    hover = Math.sin(t * Math.PI * 4) * 2.0 - 2;
    boost = 1.4;
    lanceAng = -0.22;
  } else if (anim === 'attack') {
    if (f <= 2) {
      const k = f / 2;
      pitch = k * 0.35;
      hover = -k * 5;
      boost = 1.6;
      lanceAng = -0.75 - k * 0.25;
      cx -= k * 3;
    } else if (f <= 5) {
      const k = (f - 2) / 3;
      pitch = (1 - k) * 0.25;
      cx += 4 + Math.sin(k * Math.PI) * 7;
      boost = 2.0;
      lanceAng = -0.08 + k * 0.16;
      lancePush = 7;
    } else {
      const k = (f - 5) / 2;
      cx += (1 - k) * 3;
      boost = 1.0;
      lanceAng = -0.1 - k * 0.4;
    }
  } else if (anim === 'victory') {
    const k = Math.sin(t * Math.PI);
    pitch = 0.22 + k * 0.22;
    hover = -3 - k * 3;
    boost = 1.5;
    lanceAng = -1.35;
  }

  const x = cx, y = baseY + hover;
  const frontLift = pitch * 18;

  // Anti-grav glowing thruster jets beneath hover-bike!
  const jetLen = 4 + boost * 4 + (f % 2) * 2;
  c.polygon([[x - 13, y - 10], [x - 7, y - 10], [x - 10, y - 10 + jetLen]], pal.exhaust[1]);
  c.polygon([[x + 6, y - 10 - frontLift * 0.6], [x + 12, y - 10 - frontLift * 0.6], [x + 9, y - 10 - frontLift * 0.6 + jetLen]], pal.exhaust[1]);
  c.ellipse(x - 10, y - 9, 2.5, 1.5, pal.exhaust[3]);
  c.ellipse(x + 9, y - 9 - frontLift * 0.6, 2.5, 1.5, pal.exhaust[3]);

  // Rear afterburner plasma flame!
  if (boost > 0.7) {
    const fLen = 6 + boost * 6 + (f % 2) * 3;
    c.polygon([[x - 15, y - 19], [x - 15 - fLen, y - 16], [x - 15, y - 13]], pal.exhaust[1]);
    c.polygon([[x - 15, y - 18], [x - 15 - fLen * 0.6, y - 16], [x - 15, y - 14]], pal.exhaust[3]);
  }

  // Sleek Hover-Cycle armored fairing
  c.polygon([
    [x - 17, y - 18], [x - 10, y - 23], [x + 12, y - 24 - frontLift * 0.7],
    [x + 21, y - 18 - frontLift * 0.9], [x + 14, y - 11 - frontLift * 0.6],
    [x - 14, y - 11],
  ], pal.hull, true);
  // Neon trim stripe along side of bike
  c.line(x - 13, y - 16, x + 16, y - 17 - frontLift * 0.8, pal.accent[2], 2.5);
  c.line(x - 10, y - 13, x + 13, y - 14 - frontLift * 0.7, pal.neon[2], 1.2);
  // Front cyber headlight & armored cowling (horse-head silhouette nod!)
  c.polygon([
    [x + 10, y - 23 - frontLift * 0.7],
    [x + 16, y - 31 - frontLift],
    [x + 22, y - 26 - frontLift],
    [x + 19, y - 19 - frontLift * 0.85],
  ], pal.darkTech, true);
  c.rect(x + 17, y - 27 - frontLift, 4, 2, pal.neon[3]);

  // Cyber-Lancer Rider!
  const kx = x - 2, ky = y - 25 - frontLift * 0.3;
  c.shadedCapsule(kx - 1, ky + 3, kx + 2, ky + 11, 2.5, pal.darkTech);
  c.shadedRect(kx - 5, ky - 10, 10, 12, pal.hull);
  c.shadedRect(kx - 2, ky - 9, 4, 10, pal.accent);
  // Aero Cyber Helmet + Glowing Visor + Holo-Plume!
  c.shadedEllipse(kx, ky - 14, 5.2, 5, pal.hull);
  c.rect(kx + 1, ky - 16, 4, 2.5, pal.neon[2]);
  c.set(kx + 3, ky - 15, pal.neon[3]);
  const plWave = Math.sin(t * Math.PI * 2) * 2;
  c.polygon([
    [kx - 2, ky - 17], [kx - 12, ky - 21 + plWave],
    [kx - 14, ky - 16 + plWave], [kx - 4, ky - 14],
  ], [pal.neon[1][0], pal.neon[1][1], pal.neon[1][2], 190]);
  c.line(kx - 3, ky - 17, kx - 12, ky - 19 + plWave, pal.neon[3], 1);

  // Supercharged Plasma Energy Lance!
  const lx = kx + 4 + lancePush, ly = ky - 4;
  const ldx = Math.cos(lanceAng), ldy = Math.sin(lanceAng);
  c.line(lx - ldx * 9, ly - ldy * 9, lx + ldx * 14, ly + ldy * 14, pal.darkTech[2], 2.5);
  c.shadedEllipse(lx + ldx * 2, ly + ldy * 2, 3.2, 3.2, pal.hull);
  drawLaserBeam(c, lx + ldx * 12, ly + ldy * 12, lx + ldx * 28, ly + ldy * 28, pal, 2.2);

  if (anim === 'attack' && (f === 3 || f === 4)) {
    drawEnergyArc(c, lx + 22, ly, 9, -0.75, 0.75, pal.neon);
  }

  c.outline(pal.outline);
}

// ---------------------------------------------------------------------------
// 4. FUTURISTIC BISHOP — Techno-Psion (Holo-Ring Mitre + Tesla Staff)
// ---------------------------------------------------------------------------
function drawCyberBishop(c, pal, anim, f, n, PixelCanvas) {
  const t = f / n;
  const cyc = Math.sin(t * Math.PI * 2);
  let cx = 31, baseY = 56;
  let bob = 0, sway = 0, staffAng = -1.45, staffGlow = 0.5, lean = 0;

  if (anim === 'death') {
    const k = f / (n - 1);
    if (k >= 0.7) {
      c.shadedEllipse(cx, baseY - 3, 14, 5, pal.darkTech);
      c.shadedRect(cx - 5, baseY - 6, 10, 5, pal.accent);
      // Dropped angular holo-mitre
      c.polygon([[cx - 17, baseY - 2], [cx - 11, baseY - 8], [cx - 8, baseY - 1]], pal.hull, true);
      c.line(cx - 8, baseY - 1, cx + 18, baseY - 2, pal.darkTech[2], 2);
      c.outline(pal.outline);
      return;
    }
    const fallT = k / 0.7;
    const tmp = new PixelCanvas(c.w, c.h);
    drawCyberBishop(tmp, pal, 'idle', 0, 6, PixelCanvas);
    c.blitRotated(tmp, 31, 54, -fallT * 1.4, -fallT * 4, fallT * 2);
    // Detaching glowing holo-ring!
    c.ellipse(26 - fallT * 14, 13 - Math.sin(fallT * Math.PI) * 8 + fallT * 20, 6, 2.5, pal.neon[2]);
    c.outline(pal.outline);
    return;
  }

  if (anim === 'idle') {
    bob = -2 + Math.sin(t * Math.PI * 2) * 1.6;
    staffAng = -1.48 + Math.sin(t * Math.PI * 2) * 0.05;
    staffGlow = 0.5 + (Math.sin(t * Math.PI * 2) + 1) * 0.25;
  } else if (anim === 'walk') {
    bob = -3 + Math.sin(t * Math.PI * 2) * 1.8;
    sway = cyc * 3;
    staffAng = -1.35 + cyc * 0.18;
  } else if (anim === 'attack') {
    if (f <= 2) {
      const k = f / 2;
      staffAng = -1.5 - k * 0.65;
      staffGlow = 0.7 + k * 0.6;
      bob = -3 - k * 3;
    } else if (f <= 5) {
      const k = (f - 2) / 3;
      cx += Math.sin(k * Math.PI) * 5;
      lean = 3.5;
      bob = -4;
      staffAng = -1.8 + k * 2.1;
      staffGlow = 1.4;
    } else {
      const k = (f - 5) / 2;
      staffAng = 0.1 - k * 1.5;
      staffGlow = 0.6;
    }
  } else if (anim === 'victory') {
    bob = -4 + Math.sin(t * Math.PI * 2) * 2;
    staffAng = -1.55;
    staffGlow = 1.3;
  }

  const x = cx, y = baseY + bob;

  // Anti-grav hover ring underneath robes!
  c.ellipse(x, baseY - 2, 8, 2.5, [pal.neon[1][0], pal.neon[1][1], pal.neon[1][2], 140]);
  c.ellipse(x, baseY - 2, 4.5, 1.3, pal.neon[3]);

  // Cybernetic armored vestments
  c.polygon([
    [x - 6 + lean * 0.4, y - 28], [x + 7 + lean * 0.5, y - 28],
    [x + 10 + sway * 0.4, y - 4], [x - 10 + sway * 0.4, y - 4],
  ], pal.darkTech, true);
  // Central illuminated tech conduit stole
  c.shadedRect(x - 3 + lean * 0.5, y - 27, 6, 22, pal.hull);
  c.line(x + lean * 0.5, y - 25, x + lean * 0.5, y - 7, pal.neon[2], 2);

  // Armored shoulders
  c.shadedEllipse(x + lean * 0.5, y - 27, 9.5, 4.2, pal.hull);
  c.line(x - 7 + lean * 0.5, y - 26, x + 8 + lean * 0.5, y - 26, pal.accent[2], 1.5);

  // Cybernetic Helmeted Head + glowing tri-optic sensor
  const hx = x + lean * 0.7, hy = y - 34;
  c.shadedEllipse(hx, hy, 4.8, 5, pal.darkTech);
  c.rect(hx, hy - 1, 5, 2, pal.neon[2]);
  c.set(hx + 2, hy - 1, pal.neon[3]);

  // Angular Sci-Fi Mitre Crown + floating orbital holo-halo!
  c.polygon([
    [hx - 6, hy - 3], [hx - 3, hy - 15], [hx + 1, hy - 10],
    [hx + 4, hy - 15], [hx + 6, hy - 3],
  ], pal.hull, true);
  c.line(hx, hy - 11, hx, hy - 3, pal.neon[2], 1.5);
  // Floating neon halo behind mitre
  const haloShift = Math.sin(t * Math.PI * 2) * 1.2;
  c.ellipse(hx, hy - 14 + haloShift, 7.5, 2, [pal.neon[1][0], pal.neon[1][1], pal.neon[1][2], 150]);

  // Resonance Tesla-Staff!
  const sx = x + 7 + lean * 0.6, sy = y - 22;
  const sdx = Math.cos(staffAng), sdy = Math.sin(staffAng);
  c.shadedCapsule(x + 4 + lean * 0.5, y - 25, sx, sy, 2.2, pal.hull);
  c.line(sx - sdx * 14, sy - sdy * 14, sx + sdx * 17, sy + sdy * 17, pal.darkTech[2], 2.5);
  c.line(sx - sdx * 12, sy - sdy * 12, sx + sdx * 15, sy + sdy * 15, pal.neon[2], 1);
  // Tesla coil emitter head
  const tx = sx + sdx * 18, ty = sy + sdy * 18;
  c.shadedEllipse(tx, ty, 3.8, 3.8, pal.hull);
  const gr = 2.8 + staffGlow * 3;
  c.ellipse(tx, ty, gr, gr, [pal.neon[1][0], pal.neon[1][1], pal.neon[1][2], 165]);
  c.ellipse(tx, ty, gr * 0.45, gr * 0.45, pal.neon[3]);

  if (anim === 'attack' && (f === 4 || f === 5)) {
    drawElectricArc(c, tx, ty, tx + 14, ty + 5, pal, f);
  }

  c.outline(pal.outline);
}

// ---------------------------------------------------------------------------
// 5. FUTURISTIC QUEEN — Cyber-Empress / AI Valkyrie (Holo-Wings + Quantum Beams!)
// ---------------------------------------------------------------------------
function drawCyberQueen(c, pal, anim, f, n, PixelCanvas) {
  const t = f / n;
  const cyc = Math.sin(t * Math.PI * 2);
  let cx = 31, baseY = 56;
  let bob = 0, wingSpread = 1, cast = 0, armUp = 0;

  if (anim === 'death') {
    const k = f / (n - 1);
    if (k >= 0.7) {
      c.shadedEllipse(cx, baseY - 3, 15, 5, pal.hull);
      c.shadedEllipse(cx + 2, baseY - 5, 9, 3.5, pal.accent);
      // Fallen glowing diadem
      c.rect(cx + 12, baseY - 4, 7, 2, pal.neon[2]);
      c.outline(pal.outline);
      return;
    }
    const fallT = k / 0.7;
    const tmp = new PixelCanvas(c.w, c.h);
    drawCyberQueen(tmp, pal, 'idle', 0, 6, PixelCanvas);
    c.blitRotated(tmp, 31, 54, -fallT * 1.4, -fallT * 3, fallT * 2);
    for (let i = 0; i < 8; i++) {
      const a = i * 0.9 + k * 4;
      c.rect(31 + Math.cos(a) * (10 + k * 12), 28 + Math.sin(a) * (8 + k * 8), 2, 2, pal.neon[2]);
    }
    c.outline(pal.outline);
    return;
  }

  if (anim === 'idle') {
    bob = -3 + Math.sin(t * Math.PI * 2) * 1.8;
    wingSpread = 1 + Math.sin(t * Math.PI * 2) * 0.12;
  } else if (anim === 'walk') {
    bob = -5 + Math.sin(t * Math.PI * 2) * 2.0;
    wingSpread = 1.25 + cyc * 0.15;
  } else if (anim === 'attack') {
    if (f <= 2) {
      const k = f / 2;
      bob = -4 - k * 4;
      wingSpread = 1.1 + k * 0.45;
      armUp = k * 9;
      cast = 0.6 + k * 0.6;
    } else if (f <= 5) {
      bob = -7;
      wingSpread = 1.55;
      armUp = 6;
      cast = 1.7;
      cx += 3;
    } else {
      const k = (f - 5) / 2;
      bob = -3 - (1 - k) * 4;
      wingSpread = 1.0 + (1 - k) * 0.4;
      armUp = (1 - k) * 5;
      cast = (1 - k) * 0.6;
    }
  } else if (anim === 'victory') {
    bob = -6 + Math.sin(t * Math.PI * 2) * 2.2;
    wingSpread = 1.45;
    armUp = 9;
    cast = 1.1;
  }

  const x = cx, y = baseY + bob;

  // Glowing Holographic Valkyrie Energy Wings behind her!
  const ws = wingSpread;
  const wingAlpha = [pal.neon[1][0], pal.neon[1][1], pal.neon[1][2], 165];
  // Upper sweeping holo-wing
  c.polygon([
    [x - 4, y - 30], [x - 16 * ws, y - 42 - ws * 3],
    [x - 20 * ws, y - 31], [x - 7, y - 24],
  ], wingAlpha);
  c.line(x - 4, y - 30, x - 16 * ws, y - 42 - ws * 3, pal.neon[3], 1.5);
  // Lower sweeping holo-wing
  c.polygon([
    [x - 5, y - 24], [x - 17 * ws, y - 24],
    [x - 14 * ws, y - 13], [x - 5, y - 17],
  ], wingAlpha);
  c.line(x - 5, y - 24, x - 17 * ws, y - 24, pal.neon[2], 1.2);

  // Anti-grav thruster glow below dress
  c.ellipse(x, baseY - 2, 7, 2.2, [pal.exhaust[1][0], pal.exhaust[1][1], pal.exhaust[1][2], 145]);

  // Sleek Armored Cyber-Empress Skirt / Chassis
  c.polygon([
    [x - 5, y - 26], [x + 5, y - 26],
    [x + 11, y - 3], [x - 11, y - 3],
  ], pal.hull, true);
  c.polygon([
    [x - 2, y - 25], [x + 3, y - 25],
    [x + 5, y - 3], [x - 3, y - 3],
  ], pal.accent, true);
  c.line(x, y - 24, x + 1, y - 5, pal.neon[2], 1.5);
  c.line(x - 10, y - 4, x + 10, y - 4, pal.neon[2], 1.5);

  // Cyber bodice & glowing collar
  c.shadedRect(x - 5, y - 33, 10, 9, pal.darkTech);
  c.rect(x - 2, y - 31, 4, 4, pal.neon[2]);

  // Sleek Valkyrie Head + Visor + Floating Neon Crown Diadem!
  const hx = x, hy = y - 38;
  c.shadedEllipse(hx, hy, 4.8, 5, pal.hull);
  c.rect(hx, hy - 1, 5, 2.2, pal.neon[2]);
  c.set(hx + 3, hy - 1, pal.neon[3]);
  // Floating angular holo-crown
  c.line(hx - 5, hy - 6, hx + 5, hy - 6, pal.gold[2], 2);
  c.line(hx - 4, hy - 6, hx - 6, hy - 11, pal.neon[2], 1.2);
  c.line(hx, hy - 6, hx, hy - 13, pal.neon[3], 1.5);
  c.line(hx + 4, hy - 6, hx + 6, hy - 11, pal.neon[2], 1.2);

  // Arm & Twin Quantum Rail-Beams!
  const handX = x + 10 + (cast > 1.2 ? 4 : 0);
  const handY = y - 27 - armUp;
  c.shadedCapsule(x + 3, y - 29, handX, handY, 2.1, pal.hull);

  if (cast > 0.2) {
    const r = 3 + Math.min(5, cast * 2.8);
    c.ellipse(handX + 3, handY - 1, r, r, [pal.neon[1][0], pal.neon[1][1], pal.neon[1][2], 185]);
    c.ellipse(handX + 3, handY - 1, r * 0.5, r * 0.5, pal.neon[3]);
    if (cast > 1.2) {
      drawLaserBeam(c, handX + 4, handY - 3, 62, handY - 6, pal, 2.5);
      drawLaserBeam(c, handX + 4, handY + 1, 62, handY + 4, pal, 2.5);
    }
  } else {
    // Orbiting quantum nano-spheres!
    const ox = Math.cos(t * Math.PI * 2) * 4;
    const oy = Math.sin(t * Math.PI * 2) * 3;
    c.ellipse(handX + 3 + ox, handY - 2 + oy, 1.8, 1.8, pal.neon[3]);
    c.ellipse(handX + 3 - ox, handY - 2 - oy, 1.5, 1.5, pal.neon[2]);
  }

  c.outline(pal.outline);
}

// ---------------------------------------------------------------------------
// 6. FUTURISTIC KING — Galactic Overlord / Exo-Commander (Holo-Cape + Plasma Claymore)
// ---------------------------------------------------------------------------
function drawCyberKing(c, pal, anim, f, n, PixelCanvas) {
  const t = f / n;
  const cyc = Math.sin(t * Math.PI * 2);
  let cx = 31, baseY = 56;
  let bob = 0, stride = 0, lean = 0, swordAng = -1.1, swordExt = 0;

  if (anim === 'death') {
    const k = f / (n - 1);
    if (k >= 0.7) {
      c.shadedEllipse(cx - 2, baseY - 3, 15, 5, pal.darkTech);
      c.shadedRect(cx - 6, baseY - 6, 13, 5, pal.hull);
      // Dropped cyber-crown
      c.rect(cx + 12, baseY - 4, 8, 3, pal.gold[2]);
      c.rect(cx + 14, baseY - 6, 4, 2, pal.neon[2]);
      // Powered-down laser sword hilt
      c.line(cx - 14, baseY - 1, cx - 2, baseY - 1, pal.darkTech[2], 2.5);
      c.outline(pal.outline);
      return;
    }
    const fallT = k / 0.7;
    const tmp = new PixelCanvas(c.w, c.h);
    drawCyberKing(tmp, pal, 'idle', 0, 6, PixelCanvas);
    c.blitRotated(tmp, 31, 54, -fallT * 1.4, -fallT * 4, fallT * 2);
    // Flying cyber-crown!
    const crx = 34 + fallT * 14;
    const cry = 12 - Math.sin(fallT * Math.PI) * 9 + fallT * 24;
    c.rect(crx - 4, cry, 9, 4, pal.gold[2]);
    c.rect(crx - 2, cry - 2, 5, 2, pal.neon[3]);
    c.outline(pal.outline);
    return;
  }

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
      swordAng = -1.6 - k * 0.9;
      bob = -k * 2;
    } else if (f <= 5) {
      const k = (f - 2) / 3;
      cx += 2 + Math.sin(k * Math.PI) * 6;
      lean = 4.5;
      stride = 5;
      swordAng = -2.1 + k * 2.7;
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
  }

  const x = cx, y = baseY + bob;
  const capeWave = Math.sin(t * Math.PI * 2) * 2.5;

  // Holographic Energy Cape billowing behind the Exo-Commander!
  c.polygon([
    [x - 7 + lean * 0.4, y - 32],
    [x - 17 - capeWave, y - 5],
    [x - 3 - capeWave * 0.5, y - 2],
    [x + 6, y - 24],
  ], [pal.accent[2][0], pal.accent[2][1], pal.accent[2][2], 190]);
  c.line(x - 16 - capeWave, y - 5, x - 3 - capeWave * 0.5, y - 2, pal.neon[3], 2);

  // Heavy Exo-Power Legs
  c.shadedCapsule(x - 3 - stride * 0.6, y - 14, x - 4 - stride, y - 2, 3.1, pal.darkTech);
  c.shadedCapsule(x + 3 + stride * 0.6, y - 14, x + 4 + stride, y - 2, 3.1, pal.darkTech);
  c.shadedRect(x - 7 - stride, y - 5, 7, 4, pal.hull);
  c.shadedRect(x + 1 + stride, y - 5, 7, 4, pal.hull);

  // Heavy Power-Armor Torso + Glowing Reactor Crest!
  c.shadedRect(x - 7 + lean * 0.4, y - 31, 15, 16, pal.hull);
  c.shadedRect(x - 6 + lean * 0.4, y - 18, 13, 4, pal.darkTech);
  c.shadedRect(x - 3 + lean * 0.5, y - 29, 7, 10, pal.accent);
  // Reactor diamond core
  c.ellipse(x + 0.5 + lean * 0.5, y - 24, 2.5, 2.5, pal.neon[3]);
  // Broad Exo Shoulder Pauldrons
  c.shadedRect(x - 10 + lean * 0.4, y - 33, 6, 6, pal.hull);
  c.shadedRect(x + 5 + lean * 0.5, y - 33, 6, 6, pal.hull);
  c.rect(x - 9 + lean * 0.4, y - 31, 4, 1.5, pal.neon[2]);
  c.rect(x + 6 + lean * 0.5, y - 31, 4, 1.5, pal.neon[2]);

  // Commander Cyber-Helm + Glowing Crown Crest!
  const hx = x + lean * 0.7, hy = y - 37;
  c.shadedEllipse(hx, hy, 5.2, 5.2, pal.hull);
  c.rect(hx - 1, hy - 2, 7, 3, pal.outline);
  c.rect(hx, hy - 1, 5, 2, pal.neon[2]);
  c.rect(hx + 2, hy - 1, 2, 1, pal.neon[3]);
  // Cybernetic Sovereign Crown
  c.shadedRect(hx - 6, hy - 7, 12, 4, pal.gold);
  c.rect(hx - 6, hy - 10, 2, 3, pal.neon[2]);
  c.rect(hx - 1, hy - 12, 3, 5, pal.neon[3]);
  c.rect(hx + 4, hy - 10, 2, 3, pal.neon[2]);

  // Exo-Arm & Blazing Plasma Claymore Greatsword!
  const shX = x + 6 + lean * 0.6, shY = y - 27;
  const handX = shX + Math.cos(swordAng) * (5 + swordExt) + 2;
  const handY = shY + Math.sin(swordAng) * (5 + swordExt) + 2;
  c.shadedCapsule(shX, shY, handX, handY, 2.6, pal.darkTech);
  drawPlasmaBlade(c, handX, handY, swordAng, 21, 3.2, pal, anim === 'attack' && f >= 3 && f <= 5);

  if (anim === 'attack' && (f === 3 || f === 4)) {
    drawEnergyArc(c, x + 9, y - 22, 19, -1.6, 0.8, pal.neon);
  }

  c.outline(pal.outline);
}

// ---------------------------------------------------------------------------
// Animated Futuristic Plasma Beacon Pylon (4 frames @ 32x48 = 128x48)
// ---------------------------------------------------------------------------
export function generateBeaconSheet(PixelCanvas, hex, outFile) {
  const FW = 32, FH = 48, FRAMES = 4;
  const sheet = new PixelCanvas(FW * FRAMES, FH);
  const metal = [hex('#1c2233'), hex('#36405c'), hex('#5d6b8e'), hex('#92a2c8')];
  const cyan = [hex('#0a68b8'), hex('#22c8ff'), hex('#96f2ff'), hex('#ffffff')];

  for (let f = 0; f < FRAMES; f++) {
    const c = new PixelCanvas(FW, FH);
    const pulse = Math.sin((f / FRAMES) * Math.PI * 2);
    // Metallic emitter pedestal
    c.shadedRect(10, 34, 12, 10, metal);
    c.shadedRect(13, 24, 6, 11, metal);
    c.shadedRect(9, 22, 14, 4, metal);
    // Twin emitter prongs
    c.shadedRect(10, 14, 2, 9, metal);
    c.shadedRect(20, 14, 2, 9, metal);
    // Floating plasma energy core!
    const cy = 14 + Math.round(pulse * 1.5);
    c.ellipse(16, cy, 5 + (f % 2), 6 + (f % 2), [cyan[1][0], cyan[1][1], cyan[1][2], 150]);
    c.ellipse(16, cy, 3.5, 4.5, cyan[2]);
    c.ellipse(16, cy, 1.8, 2.5, cyan[3]);
    // Holographic scan ring
    c.line(10, 10 + f * 3, 22, 10 + f * 3, cyan[2], 1);
    c.outline(hex('#0a0d18'));
    sheet.blit(c, f * FW, 0);
  }
  sheet.savePNG(outFile);
}

// ---------------------------------------------------------------------------
// Futuristic 2188 Cyber-Battle Title Banner (480x180)
// ---------------------------------------------------------------------------
export function generateFuturisticTitleBanner(PixelCanvas, hex, palMap, outFile) {
  const W = 480, H = 180;
  const c = new PixelCanvas(W, H);

  // Deep space nebula dusk sky gradient
  const skyRamp = [hex('#060916'), hex('#0b1630'), hex('#142852'), hex('#242258'), hex('#4c1d5c'), hex('#165a78')];
  for (let y = 0; y < 115; y++) {
    const t = y / 115;
    for (let x = 0; x < W; x++) {
      c.set(x, y, c.pickRamp(skyRamp, t, x, y));
    }
  }

  // Crisp stars & distant ringed planet
  const stars = [[22,16],[58,28],[104,14],[152,32],[210,12],[268,24],[320,15],[388,20],[442,14],[84,48],[410,44],[240,36]];
  for (const [sx, sy] of stars) {
    c.set(sx, sy, hex('#e8f8ff'));
    c.set(sx + 1, sy, hex('#70d4ff'));
  }
  // Ringed planet silhouette
  c.ellipse(240, 42, 18, 18, hex('#1a3a64'));
  c.ellipse(235, 38, 12, 12, hex('#2b5c8f'));
  c.line(208, 48, 272, 34, hex('#6ee6ff'), 2);

  // Futuristic neon megacity spires on horizon
  const spire = hex('#10172a');
  const spireHi = hex('#1e2c4a');
  c.rect(12, 34, 24, 80, spire);
  c.rect(40, 50, 32, 64, spire);
  c.rect(20, 22, 6, 16, spire);
  c.rect(18, 42, 4, 48, spireHi);
  for (let wy = 44; wy < 96; wy += 8) {
    c.rect(22, wy, 8, 2, hex('#38d8ff'));
    c.rect(46, wy + 4, 14, 2, hex('#38d8ff'));
  }

  c.rect(408, 46, 34, 68, spire);
  c.rect(444, 28, 26, 86, spire);
  c.rect(454, 16, 6, 16, spire);
  for (let wy = 38; wy < 96; wy += 8) {
    c.rect(416, wy + 6, 14, 2, hex('#ff3c62'));
    c.rect(450, wy, 10, 2, hex('#ff3c62'));
  }

  // Perspective neon cyber-grid starship deck chessboard (y = 110..180)
  const lightTile = [hex('#445672'), hex('#667e9e'), hex('#92acc9'), hex('#c2d8ee')];
  const darkTile = [hex('#101524'), hex('#192238'), hex('#243250'), hex('#32466e')];
  for (let y = 110; y < H; y++) {
    const depth = (y - 110) / (H - 110);
    const rowIdx = Math.floor(depth * 5);
    for (let x = 0; x < W; x++) {
      const centered = (x - W / 2) / (0.45 + depth * 0.95);
      const colIdx = Math.floor((centered + 240) / 48);
      const isLight = ((rowIdx + colIdx) & 1) === 0;
      const ramp = isLight ? lightTile : darkTile;
      c.set(x, y, c.pickRamp(ramp, 0.25 + depth * 0.65, x, y));
    }
  }
  // Glowing cyan horizon rail
  c.rect(0, 106, W, 5, hex('#1a2844'));
  c.line(0, 108, W, 108, hex('#38d8ff'), 1.5);

  const drawers = getFuturisticDrawers(PixelCanvas);
  const stamp = (colorKey, pieceKey, anim, frameIdx, total, dx, dy, flip = false, scale = 2) => {
    const tmp = new PixelCanvas(64, 64);
    drawers[pieceKey](tmp, palMap[colorKey], anim, frameIdx, total);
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

  // White Cyber Army charging from left
  stamp('white', 'rook', 'attack', 4, 8, 2, 42, false, 2);
  stamp('white', 'knight', 'attack', 3, 8, 72, 50, false, 2);
  stamp('white', 'king', 'attack', 3, 8, 132, 46, false, 2);

  // Black Cyber Army clashing from right
  stamp('black', 'king', 'attack', 3, 8, 224, 46, true, 2);
  stamp('black', 'queen', 'attack', 4, 8, 290, 48, true, 2);
  stamp('black', 'rook', 'attack', 2, 8, 356, 42, true, 2);

  // Plasma saber clash burst right in the center!
  const sparkCol = [hex('#38d8ff'), hex('#ff3c68'), hex('#ffffff')];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const r = 8 + (i % 3) * 9;
    c.line(240, 104, 240 + Math.cos(a) * r, 104 + Math.sin(a) * r, sparkCol[i % 3], i % 2 === 0 ? 2 : 1);
  }
  c.ellipse(240, 104, 6, 6, hex('#ffffff'));

  c.savePNG(outFile);
}

export function getFuturisticDrawers(PixelCanvas) {
  return {
    pawn: (c, pal, anim, f, n) => drawCyberPawn(c, pal, anim, f, n, PixelCanvas),
    rook: (c, pal, anim, f, n) => drawCyberRook(c, pal, anim, f, n),
    knight: (c, pal, anim, f, n) => drawCyberKnight(c, pal, anim, f, n),
    bishop: (c, pal, anim, f, n) => drawCyberBishop(c, pal, anim, f, n, PixelCanvas),
    queen: (c, pal, anim, f, n) => drawCyberQueen(c, pal, anim, f, n, PixelCanvas),
    king: (c, pal, anim, f, n) => drawCyberKing(c, pal, anim, f, n, PixelCanvas),
  };
}
