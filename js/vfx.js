// Pixel-Art Combat VFX, Particles, Lightning, Screen Shake & Battle Callouts

export class VFXSystem {
  constructor() {
    this.particles = [];
    this.bolts = [];
    this.texts = [];
    this.shakeTime = 0;
    this.shakeAmp = 0;
  }

  clear() {
    this.particles = [];
    this.bolts = [];
    this.texts = [];
    this.shakeTime = 0;
    this.shakeAmp = 0;
  }

  shake(amp = 6, duration = 0.22) {
    this.shakeAmp = Math.max(this.shakeAmp, amp);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  getShakeOffset() {
    if (this.shakeTime <= 0) return { x: 0, y: 0 };
    const mag = this.shakeAmp * Math.min(1, this.shakeTime / 0.15);
    return {
      x: Math.round((Math.random() - 0.5) * 2 * mag),
      y: Math.round((Math.random() - 0.5) * 2 * mag),
    };
  }

  spawnSparks(x, y, count = 14, colors = ['#ffffff', '#ffe066', '#ff8c24']) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 140;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 40,
        gravity: 240,
        size: 3 + Math.floor(Math.random() * 4),
        color: colors[i % colors.length],
        life: 0.28 + Math.random() * 0.25,
        maxLife: 0.5,
      });
    }
  }

  spawnRubble(x, y, isDark = false) {
    const colors = isDark
      ? ['#262936', '#464b60', '#6d748f', '#d62b3e']
      : ['#7c8694', '#adb8c6', '#dce4ee', '#3d82e8'];
    for (let i = 0; i < 22; i++) {
      const a = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
      const spd = 50 + Math.random() * 150;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 18,
        y: y - 10 - Math.random() * 20,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 35,
        gravity: 380,
        size: 4 + Math.floor(Math.random() * 5),
        color: colors[i % colors.length],
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
      });
    }
  }

  spawnDust(x, y, count = 6) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 16,
        y: y - 2 + (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.5) * 35,
        vy: -15 - Math.random() * 25,
        gravity: 20,
        size: 4 + Math.floor(Math.random() * 4),
        color: i % 2 === 0 ? '#d8ceb8' : '#a89f8e',
        life: 0.3 + Math.random() * 0.2,
        maxLife: 0.5,
      });
    }
  }

  spawnPromotionBeam(x, y, isWhite) {
    const colors = isWhite ? ['#ffffff', '#8ce8ff', '#ffe678'] : ['#ffffff', '#ff7066', '#ffd24d'];
    for (let i = 0; i < 28; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 32,
        y: y - Math.random() * 48,
        vx: (Math.random() - 0.5) * 20,
        vy: -60 - Math.random() * 90,
        gravity: -10,
        size: 3 + Math.floor(Math.random() * 4),
        color: colors[i % colors.length],
        life: 0.5 + Math.random() * 0.4,
        maxLife: 0.9,
      });
    }
  }

  spawnLightning(x0, y0, x1, y1, color = '#66e6ff', duration = 0.26) {
    this.bolts.push({
      x0, y0, x1, y1,
      color,
      life: duration,
      maxLife: duration,
      seed: Math.random() * 100,
    });
  }

  spawnCallout(x, y, text, color = '#ffe566') {
    this.texts.push({
      x, y,
      text,
      color,
      life: 1.05,
      maxLife: 1.05,
    });
  }

  update(dt) {
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.shakeTime === 0) this.shakeAmp = 0;
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life -= dt;
      if (b.life <= 0) this.bolts.splice(i, 1);
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      t.y -= 26 * dt;
      if (t.life <= 0) this.texts.splice(i, 1);
    }
  }

  render(ctx) {
    ctx.save();
    // Pixel particles
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x - p.size / 2), Math.round(p.y - p.size / 2), p.size, p.size);
    }

    // Jagged retro lightning bolts
    for (const b of this.bolts) {
      ctx.globalAlpha = Math.max(0, b.life / b.maxLife);
      const segs = 8;
      const pts = [[b.x0, b.y0]];
      for (let i = 1; i < segs; i++) {
        const t = i / segs;
        const j = Math.sin(i * 7.3 + b.seed + b.life * 45) * 12;
        pts.push([
          b.x0 + (b.x1 - b.x0) * t + j * 0.35,
          b.y0 + (b.y1 - b.y0) * t + j,
        ]);
      }
      pts.push([b.x1, b.y1]);

      ctx.strokeStyle = b.color;
      ctx.lineWidth = 5;
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.stroke();
    }

    // Retro pixel callout text
    ctx.globalAlpha = 1;
    ctx.font = 'bold 16px "Courier New", monospace';
    ctx.textAlign = 'center';
    for (const t of this.texts) {
      ctx.globalAlpha = Math.min(1, (t.life / t.maxLife) * 1.6);
      ctx.fillStyle = '#0e0b16';
      ctx.fillText(t.text, Math.round(t.x) + 2, Math.round(t.y) + 2);
      ctx.fillText(t.text, Math.round(t.x) - 1, Math.round(t.y) - 1);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, Math.round(t.x), Math.round(t.y));
    }
    ctx.restore();
  }
}
