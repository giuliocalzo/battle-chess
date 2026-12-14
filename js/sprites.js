// Animated Sprite Sheet Manager for Battle Chess 1988

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${src}`));
    img.src = src;
  });
}

export class SpriteManager {
  constructor() {
    this.manifest = null;
    this.theme = 'medieval';
    this.themes = {
      medieval: { sheets: { w: {}, b: {} }, torchImg: null, torchMeta: null, titleBannerImg: null },
      futuristic: { sheets: { w: {}, b: {} }, torchImg: null, torchMeta: null, titleBannerImg: null },
    };
    this.ready = false;
  }

  get sheets() {
    return this.themes[this.theme].sheets;
  }

  setTheme(theme) {
    if (this.themes[theme]) {
      this.theme = theme;
    }
  }

  getTheme() {
    return this.theme;
  }

  async load() {
    const res = await fetch('./assets/sprites/manifest.json');
    if (!res.ok) throw new Error('Could not load sprite manifest');
    this.manifest = await res.json();

    const manifestThemes = this.manifest.themes || {
      medieval: {
        sheets: this.manifest.sheets,
        torch: this.manifest.torch,
        titleBanner: this.manifest.titleBanner,
      },
    };

    const tasks = [];
    for (const [themeName, themeSpec] of Object.entries(manifestThemes)) {
      if (!this.themes[themeName]) {
        this.themes[themeName] = { sheets: { w: {}, b: {} }, torchImg: null, torchMeta: null, titleBannerImg: null };
      }
      const bucket = this.themes[themeName];
      for (const color of ['w', 'b']) {
        for (const [type, src] of Object.entries(themeSpec.sheets[color])) {
          tasks.push(
            loadImage('./' + src).then(img => {
              bucket.sheets[color][type] = img;
            })
          );
        }
      }
      if (themeSpec.torch?.file) {
        bucket.torchMeta = themeSpec.torch;
        tasks.push(
          loadImage('./' + themeSpec.torch.file).then(img => {
            bucket.torchImg = img;
          })
        );
      }
      if (themeSpec.titleBanner) {
        tasks.push(
          loadImage('./' + themeSpec.titleBanner).then(img => {
            bucket.titleBannerImg = img;
          })
        );
      }
    }

    await Promise.all(tasks);
    this.ready = true;
    return this;
  }

  getAnimSpec(animName) {
    return this.manifest?.animations?.[animName] || { row: 0, frames: 6, fps: 6 };
  }

  // Draws a specific piece animation frame anchored at its feet (footX, footY)
  drawPiece(ctx, color, type, animName, animTimeSec, footX, footY, drawSize, {
    flipX = false,
    alpha = 1,
    loop = true,
    flashWhite = false,
    theme = null,
  } = {}) {
    const activeTheme = theme || this.theme;
    const img = this.themes[activeTheme]?.sheets?.[color]?.[type];
    if (!img || !this.manifest) return;

    const spec = this.getAnimSpec(animName);
    const rawFrame = Math.floor(animTimeSec * spec.fps);
    const frame = loop
      ? ((rawFrame % spec.frames) + spec.frames) % spec.frames
      : Math.max(0, Math.min(spec.frames - 1, rawFrame));

    const fw = this.manifest.frameWidth;
    const fh = this.manifest.frameHeight;
    const sx = frame * fw;
    const sy = spec.row * fh;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = alpha;
    ctx.translate(Math.round(footX), Math.round(footY));
    if (flipX) ctx.scale(-1, 1);

    // Feet sit around y=56 of the 64px frame -> anchor at 56/64
    const anchorY = (56 / fh) * drawSize;
    ctx.drawImage(img, sx, sy, fw, fh, -drawSize / 2, -anchorY, drawSize, drawSize);

    if (flashWhite) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.55;
      ctx.drawImage(img, sx, sy, fw, fh, -drawSize / 2, -anchorY, drawSize, drawSize);
    }
    ctx.restore();
  }

  drawTorch(ctx, timeSec, x, y, scale = 1.4, theme = null) {
    const activeTheme = theme || this.theme;
    const bucket = this.themes[activeTheme];
    const t = bucket?.torchMeta;
    const img = bucket?.torchImg;
    if (!img || !t) return;
    const frame = Math.floor(timeSec * t.fps) % t.frames;
    const w = t.frameWidth * scale;
    const h = t.frameHeight * scale;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const flick = 0.85 + Math.sin(timeSec * 19 + x) * 0.15;
    const grad = ctx.createRadialGradient(x, y - h * 0.15, 2, x, y - h * 0.15, w * 1.45 * flick);
    if (activeTheme === 'futuristic') {
      grad.addColorStop(0, 'rgba(70, 225, 255, 0.38)');
      grad.addColorStop(0.5, 'rgba(20, 140, 240, 0.16)');
      grad.addColorStop(1, 'rgba(10, 90, 210, 0)');
    } else {
      grad.addColorStop(0, 'rgba(255, 195, 70, 0.35)');
      grad.addColorStop(0.5, 'rgba(235, 100, 20, 0.14)');
      grad.addColorStop(1, 'rgba(235, 80, 10, 0)');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y - h * 0.15, w * 1.45 * flick, 0, Math.PI * 2);
    ctx.fill();

    ctx.drawImage(
      img,
      frame * t.frameWidth, 0, t.frameWidth, t.frameHeight,
      Math.round(x - w / 2), Math.round(y - h / 2), Math.round(w), Math.round(h)
    );
    ctx.restore();
  }
}
