// 1988 Battle Chess — 2.5D Perspective Stone Courtyard & Classic 2D Board Renderer

import { FILES, RANKS } from './chess.js';

export class BoardRenderer {
  constructor(canvas, sprites, vfx) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sprites = sprites;
    this.vfx = vfx;
    this.mode3D = true; // true = Iconic 1988 2.5D perspective stone board; false = Classic 2D
    this.flipped = false; // false = White at bottom; true = Black at bottom
    this.time = 0;
    this.layout = null;
    this._lastHoverKey = null;
    this._hoverTime = 0;
  }

  // Computes board geometry for current canvas pixel size
  _computeLayout() {
    const W = this.canvas.width;
    const H = this.canvas.height;
    if (this.mode3D) {
      // Classic 1988 elevated 3/4 trapezoidal courtyard chessboard
      const topY = H * 0.175;
      const botY = H * 0.895;
      const topHalfW = W * 0.305;
      const botHalfW = W * 0.445;
      const cx = W * 0.5;
      return { W, H, cx, topY, botY, topHalfW, botHalfW };
    } else {
      const margin = Math.min(W, H) * 0.085;
      const size = Math.min(W - margin * 2, H - margin * 2);
      const left = (W - size) / 2;
      const top = (H - size) / 2;
      return { W, H, left, top, size, tile: size / 8 };
    }
  }

  // Maps logical board coordinates (r, c in [0..8]) -> screen (x, y)
  // Visual row 0 is top of board, visual row 8 is bottom of board
  _projectCorner(vr, vc) {
    const L = this.layout;
    if (!this.mode3D) {
      return {
        x: L.left + vc * L.tile,
        y: L.top + vr * L.tile,
      };
    }
    // Non-linear foreshortening for authentic 3D perspective depth!
    const tLin = vr / 8;
    const tPersp = Math.pow(tLin, 1.16);
    const y = L.topY + (L.botY - L.topY) * tPersp;
    const halfW = L.topHalfW + (L.botHalfW - L.topHalfW) * tPersp;
    const x = L.cx - halfW + (vc / 8) * (halfW * 2);
    return { x, y };
  }

  // Convert logical (r, c) to visual (vr, vc) respecting board flip
  _toVisual(r, c) {
    return this.flipped ? { vr: 7 - r, vc: 7 - c } : { vr: r, vc: c };
  }

  // Center of logical square (r, c) (accepts fractional r, c for walking animations!)
  getSquareCenter(r, c) {
    if (!this.layout) this.layout = this._computeLayout();
    const vr = this.flipped ? (7 - r) + 0.5 : r + 0.5;
    const vc = this.flipped ? (7 - c) + 0.5 : c + 0.5;
    const pt = this._projectCorner(vr, vc);
    if (this.mode3D) {
      // Shift foot anchor slightly lower within tile for natural 3D standing
      const pTop = this._projectCorner(vr - 0.5, vc);
      const pBot = this._projectCorner(vr + 0.5, vc);
      pt.y = pTop.y + (pBot.y - pTop.y) * 0.62;
    } else {
      pt.y += this.layout.tile * 0.24;
    }
    return pt;
  }

  // Approximate sprite scale at fractional logical row r
  getPieceSizeAt(r) {
    if (!this.layout) this.layout = this._computeLayout();
    if (!this.mode3D) return this.layout.tile * 1.05;
    const vr = this.flipped ? 7 - r : r;
    const depth = Math.max(0, Math.min(1, (vr + 0.5) / 8));
    const baseTileW = ((this.layout.topHalfW + (this.layout.botHalfW - this.layout.topHalfW) * depth) * 2) / 8;
    return baseTileW * 1.28;
  }

  // Inverse perspective: screen pixel (sx, sy) -> logical { r, c } or null
  screenToSquare(sx, sy) {
    if (!this.layout) this.layout = this._computeLayout();
    const L = this.layout;
    if (!this.mode3D) {
      const vc = Math.floor((sx - L.left) / L.tile);
      const vr = Math.floor((sy - L.top) / L.tile);
      if (vr < 0 || vr > 7 || vc < 0 || vc > 7) return null;
      return this.flipped ? { r: 7 - vr, c: 7 - vc } : { r: vr, c: vc };
    }
    if (sy < L.topY || sy > L.botY) return null;
    const tPersp = (sy - L.topY) / (L.botY - L.topY);
    const tLin = Math.pow(Math.max(0, Math.min(1, tPersp)), 1 / 1.16);
    const halfW = L.topHalfW + (L.botHalfW - L.topHalfW) * tPersp;
    const u = (sx - (L.cx - halfW)) / (halfW * 2);
    if (u < 0 || u >= 1) return null;
    const vr = Math.min(7, Math.max(0, Math.floor(tLin * 8)));
    const vc = Math.min(7, Math.max(0, Math.floor(u * 8)));
    return this.flipped ? { r: 7 - vr, c: 7 - vc } : { r: vr, c: vc };
  }

  _drawQuad(ctx, p0, p1, p2, p3, fillStyle, strokeStyle = null) {
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.closePath();
    if (fillStyle) {
      ctx.fillStyle = fillStyle;
      ctx.fill();
    }
    if (strokeStyle) {
      ctx.strokeStyle = strokeStyle;
      ctx.stroke();
    }
  }

  _drawBackdrop(ctx, L) {
    const isFut = this.sprites.getTheme() === 'futuristic';

    if (isFut) {
      // 2188 Starship Command Bridge & Deep Space Backdrop
      const bgGrad = ctx.createLinearGradient(0, 0, 0, L.H);
      bgGrad.addColorStop(0, '#050914');
      bgGrad.addColorStop(0.42, '#0c1830');
      bgGrad.addColorStop(1, '#050811');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, L.W, L.H);

      const wallH = this.mode3D ? L.topY * 1.15 : L.H;
      // Metallic starship bulkhead panels
      ctx.fillStyle = '#0c1426';
      ctx.fillRect(0, 0, L.W, wallH);
      ctx.strokeStyle = 'rgba(42, 168, 255, 0.14)';
      ctx.lineWidth = 1;
      for (let x = 0; x < L.W; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, wallH);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(0, wallH - 3);
      ctx.lineTo(L.W, wallH - 3);
      ctx.strokeStyle = 'rgba(56, 216, 255, 0.4)';
      ctx.lineWidth = 2;
      ctx.stroke();

      if (this.mode3D) {
        // Bridge observation viewport looking out into deep space!
        const vx = L.cx - L.topHalfW * 0.62;
        const vw = L.topHalfW * 1.24;
        const vh = wallH - 22;
        const vGrad = ctx.createLinearGradient(0, 12, 0, 12 + vh);
        vGrad.addColorStop(0, '#03060f');
        vGrad.addColorStop(1, '#102145');
        ctx.fillStyle = vGrad;
        ctx.fillRect(vx, 12, vw, vh);
        ctx.strokeStyle = '#26b8ff';
        ctx.lineWidth = 2;
        ctx.strokeRect(vx, 12, vw, vh);

        // Twinkling stars inside viewport
        for (let i = 0; i < 24; i++) {
          const sx = vx + 10 + ((i * 73) % Math.max(20, Math.floor(vw - 20)));
          const sy = 20 + ((i * 37) % Math.max(12, Math.floor(vh - 16)));
          const tw = 0.4 + 0.6 * Math.abs(Math.sin(this.time * 2.2 + i * 1.7));
          ctx.fillStyle = `rgba(180, 240, 255, ${tw})`;
          ctx.fillRect(sx, sy, i % 3 === 0 ? 2 : 1, i % 3 === 0 ? 2 : 1);
        }

        // Holographic faction emblems on left (Cyan) and right (Crimson)
        const drawHoloEmblem = (bx, glow, core) => {
          ctx.save();
          ctx.strokeStyle = glow;
          ctx.fillStyle = core;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(bx, 22);
          ctx.lineTo(bx + 18, 46);
          ctx.lineTo(bx, 76);
          ctx.lineTo(bx - 18, 46);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(bx - 9, 46);
          ctx.lineTo(bx + 9, 46);
          ctx.moveTo(bx, 33);
          ctx.lineTo(bx, 60);
          ctx.stroke();
          ctx.restore();
        };
        drawHoloEmblem(L.cx - L.topHalfW * 0.82, '#34d8ff', 'rgba(20, 130, 230, 0.25)');
        drawHoloEmblem(L.cx + L.topHalfW * 0.82, '#ff3c62', 'rgba(220, 30, 70, 0.25)');

        const beaconScale = Math.max(1.0, L.W / 720);
        this.sprites.drawTorch(ctx, this.time, L.cx - L.topHalfW * 1.08, L.topY * 0.62, beaconScale);
        this.sprites.drawTorch(ctx, this.time + 0.4, L.cx + L.topHalfW * 1.08, L.topY * 0.62, beaconScale);
      }
      return;
    }

    // Rich 1988 medieval stone dungeon / great-hall backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, 0, L.H);
    bgGrad.addColorStop(0, '#131020');
    bgGrad.addColorStop(0.42, '#221c33');
    bgGrad.addColorStop(1, '#0e0b16');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, L.W, L.H);

    // Subtle stone masonry blocks along the back castle wall
    const wallH = this.mode3D ? L.topY * 1.15 : L.H;
    ctx.fillStyle = '#1c182a';
    ctx.fillRect(0, 0, L.W, wallH);
    ctx.strokeStyle = 'rgba(10, 8, 18, 0.55)';
    ctx.lineWidth = 1;
    const bh = 22, bw = 48;
    for (let y = 0; y < wallH; y += bh) {
      const off = ((y / bh) % 2) * (bw / 2);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(L.W, y);
      ctx.stroke();
      for (let x = -off; x < L.W; x += bw) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + bh);
        ctx.stroke();
      }
    }

    // Castle battlements & flickering wall torches in 3D view!
    if (this.mode3D) {
      // Decorative gothic stone arch behind top of board
      ctx.fillStyle = '#161224';
      ctx.fillRect(L.cx - L.topHalfW * 0.55, 14, L.topHalfW * 1.1, wallH - 14);
      ctx.strokeStyle = '#38304d';
      ctx.lineWidth = 3;
      ctx.strokeRect(L.cx - L.topHalfW * 0.55, 14, L.topHalfW * 1.1, wallH - 14);

      // Faction heraldic banners on left (Blue/Silver) and right (Crimson/Gold)
      const drawBanner = (bx, primary, trim) => {
        ctx.fillStyle = primary;
        ctx.beginPath();
        ctx.moveTo(bx - 16, 18);
        ctx.lineTo(bx + 16, 18);
        ctx.lineTo(bx + 16, 76);
        ctx.lineTo(bx, 90);
        ctx.lineTo(bx - 16, 76);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = trim;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = trim;
        ctx.fillRect(bx - 3, 30, 6, 36);
        ctx.fillRect(bx - 9, 40, 18, 5);
      };
      drawBanner(L.cx - L.topHalfW * 0.78, '#1e48a8', '#f2c844');
      drawBanner(L.cx + L.topHalfW * 0.78, '#96192a', '#df9f2e');

      // Animated pixel torches!
      const torchScale = Math.max(1.0, L.W / 720);
      this.sprites.drawTorch(ctx, this.time, L.cx - L.topHalfW * 1.08, L.topY * 0.62, torchScale);
      this.sprites.drawTorch(ctx, this.time + 0.4, L.cx + L.topHalfW * 1.08, L.topY * 0.62, torchScale);
    }
  }

  _drawBoardBase(ctx, L) {
    const isFut = this.sprites.getTheme() === 'futuristic';
    if (this.mode3D) {
      // Heavy 3D carved marble/granite plinth OR titanium starship holo-table
      const padT = 18;
      const padB = 26;
      const slabH = 26;

      const tl = { x: L.cx - L.topHalfW - padT, y: L.topY - 12 };
      const tr = { x: L.cx + L.topHalfW + padT, y: L.topY - 12 };
      const br = { x: L.cx + L.botHalfW + padB, y: L.botY + 14 };
      const bl = { x: L.cx - L.botHalfW - padB, y: L.botY + 14 };

      // Ground drop shadow beneath plinth
      ctx.fillStyle = isFut ? 'rgba(0, 180, 255, 0.12)' : 'rgba(0, 0, 0, 0.55)';
      ctx.beginPath();
      ctx.moveTo(bl.x - 10, bl.y + slabH + 8);
      ctx.lineTo(br.x + 10, br.y + slabH + 8);
      ctx.lineTo(br.x + 18, br.y + slabH - 4);
      ctx.lineTo(bl.x - 18, bl.y + slabH - 4);
      ctx.closePath();
      ctx.fill();

      // Front thickness (3D slab!)
      const frontGrad = ctx.createLinearGradient(0, bl.y, 0, bl.y + slabH);
      if (isFut) {
        frontGrad.addColorStop(0, '#2a3d5e');
        frontGrad.addColorStop(0.35, '#19253b');
        frontGrad.addColorStop(1, '#0d1422');
      } else {
        frontGrad.addColorStop(0, '#5d5768');
        frontGrad.addColorStop(0.35, '#413c4b');
        frontGrad.addColorStop(1, '#25212d');
      }
      this._drawQuad(
        ctx,
        bl,
        br,
        { x: br.x - 4, y: br.y + slabH },
        { x: bl.x + 4, y: bl.y + slabH },
        frontGrad,
        isFut ? '#0b1930' : '#14111b'
      );

      // Decorative seams or neon power strips on front slab
      ctx.strokeStyle = isFut ? 'rgba(52, 216, 255, 0.45)' : 'rgba(18,15,24,0.65)';
      ctx.lineWidth = 1.5;
      for (let i = 1; i < 8; i++) {
        const fx = bl.x + (br.x - bl.x) * (i / 8);
        ctx.beginPath();
        ctx.moveTo(fx, bl.y);
        ctx.lineTo(fx, bl.y + slabH);
        ctx.stroke();
      }
      if (isFut) {
        ctx.strokeStyle = '#32d4ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bl.x + 16, bl.y + slabH * 0.5);
        ctx.lineTo(br.x - 16, br.y + slabH * 0.5);
        ctx.stroke();
      }

      // Top border bevel
      const borderGrad = ctx.createLinearGradient(0, tl.y, 0, bl.y);
      if (isFut) {
        borderGrad.addColorStop(0, '#18253d');
        borderGrad.addColorStop(0.5, '#253858');
        borderGrad.addColorStop(1, '#365078');
      } else {
        borderGrad.addColorStop(0, '#4f495c');
        borderGrad.addColorStop(0.5, '#686175');
        borderGrad.addColorStop(1, '#847c8e');
      }
      this._drawQuad(ctx, tl, tr, br, bl, borderGrad, isFut ? '#0c1628' : '#1b1724');

      // Inner trim line (Gold for Medieval, Neon Cyan for Futuristic)
      const iTL = this._projectCorner(0, 0);
      const iTR = this._projectCorner(0, 8);
      const iBR = this._projectCorner(8, 8);
      const iBL = this._projectCorner(8, 0);
      ctx.lineWidth = 3;
      this._drawQuad(ctx, iTL, iTR, iBR, iBL, null, isFut ? '#32d4ff' : '#c99b38');
    } else {
      const pad = 16;
      ctx.fillStyle = isFut ? '#1b2942' : '#4a4456';
      ctx.fillRect(L.left - pad, L.top - pad, L.size + pad * 2, L.size + pad * 2);
      ctx.strokeStyle = isFut ? '#32d4ff' : '#c99b38';
      ctx.lineWidth = 3;
      ctx.strokeRect(L.left - 2, L.top - 2, L.size + 4, L.size + 4);
    }
  }

  _drawTilesAndHighlights(ctx, state) {
    const { game, selected, legalMoves, hoverSq, lastMove } = state;
    const legalMap = new Map();
    for (const m of legalMoves || []) {
      const k = `${m.to.r},${m.to.c}`;
      if (!legalMap.has(k)) legalMap.set(k, m);
    }
    const checkKingSq = game.isInCheck(game.turn) ? game.findKing(game.turn) : null;

    for (let vr = 0; vr < 8; vr++) {
      for (let vc = 0; vc < 8; vc++) {
        const r = this.flipped ? 7 - vr : vr;
        const c = this.flipped ? 7 - vc : vc;
        const isLight = (r + c) % 2 === 0;

        const p0 = this._projectCorner(vr, vc);
        const p1 = this._projectCorner(vr, vc + 1);
        const p2 = this._projectCorner(vr + 1, vc + 1);
        const p3 = this._projectCorner(vr + 1, vc);

        const isFut = this.sprites.getTheme() === 'futuristic';
        const depthBoost = this.mode3D ? (vr / 7) * 18 : 0;
        let baseFill;
        if (isFut) {
          if (isLight) {
            const R = Math.round(142 + depthBoost);
            const G = Math.round(168 + depthBoost);
            const B = Math.round(196 + depthBoost);
            baseFill = `rgb(${R},${G},${B})`;
          } else {
            const R = Math.round(22 + depthBoost * 0.6);
            const G = Math.round(35 + depthBoost * 0.8);
            const B = Math.round(60 + depthBoost * 1.1);
            baseFill = `rgb(${R},${G},${B})`;
          }
        } else if (isLight) {
          const R = Math.round(202 + depthBoost);
          const G = Math.round(191 + depthBoost);
          const B = Math.round(168 + depthBoost);
          baseFill = `rgb(${R},${G},${B})`;
        } else {
          const R = Math.round(58 + depthBoost * 0.7);
          const G = Math.round(69 + depthBoost * 0.8);
          const B = Math.round(92 + depthBoost * 0.9);
          baseFill = `rgb(${R},${G},${B})`;
        }

        ctx.lineWidth = 1;
        this._drawQuad(
          ctx, p0, p1, p2, p3, baseFill,
          isFut ? 'rgba(56, 210, 255, 0.25)' : 'rgba(18, 16, 28, 0.35)'
        );

        // Subtle bevel highlight along top-left edge of every tile
        ctx.strokeStyle = isFut
          ? (isLight ? 'rgba(210,245,255,0.45)' : 'rgba(56,200,255,0.22)')
          : (isLight ? 'rgba(255,250,235,0.45)' : 'rgba(130,155,195,0.22)');
        ctx.beginPath();
        ctx.moveTo(p3.x, p3.y);
        ctx.lineTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();

        // Last move highlight
        if (lastMove && ((lastMove.from.r === r && lastMove.from.c === c) || (lastMove.to.r === r && lastMove.to.c === c))) {
          this._drawQuad(ctx, p0, p1, p2, p3, 'rgba(245, 200, 66, 0.28)');
        }

        // Hover highlight
        if (hoverSq && hoverSq.r === r && hoverSq.c === c) {
          this._drawQuad(ctx, p0, p1, p2, p3, 'rgba(255, 255, 255, 0.14)');
        }

        // Selected square
        if (selected && selected.r === r && selected.c === c) {
          ctx.lineWidth = 2.5;
          this._drawQuad(ctx, p0, p1, p2, p3, 'rgba(255, 215, 70, 0.38)', '#ffe36e');
        }

        // King in CHECK pulsing crimson alert!
        if (checkKingSq && checkKingSq.r === r && checkKingSq.c === c) {
          const pulse = 0.35 + Math.sin(this.time * 9) * 0.2;
          ctx.lineWidth = 3;
          this._drawQuad(ctx, p0, p1, p2, p3, `rgba(235, 30, 45, ${pulse})`, '#ff4455');
        }

        // Legal move target markers
        const lm = legalMap.get(`${r},${c}`);
        if (lm) {
          const cx = (p0.x + p1.x + p2.x + p3.x) / 4;
          const cy = (p0.y + p1.y + p2.y + p3.y) / 4;
          const tw = Math.hypot(p1.x - p0.x, p1.y - p0.y);
          if (lm.captured) {
            // Battle Capture indicator — pulsing crimson combat ring!
            const pScale = 1 + Math.sin(this.time * 7) * 0.08;
            ctx.save();
            ctx.strokeStyle = '#ff3848';
            ctx.fillStyle = 'rgba(255, 45, 65, 0.25)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.ellipse(cx, cy, tw * 0.34 * pScale, tw * (this.mode3D ? 0.21 : 0.34) * pScale, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          } else {
            // Normal legal move gem
            ctx.save();
            ctx.fillStyle = 'rgba(110, 235, 160, 0.85)';
            ctx.strokeStyle = '#123022';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(cx, cy, tw * 0.14, tw * (this.mode3D ? 0.09 : 0.14), 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
        }
      }
    }

    // Carved gold coordinates (A-H, 1-8) along board border
    ctx.save();
    ctx.font = 'bold 12px "Courier New", monospace';
    ctx.fillStyle = '#e8cf86';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < 8; i++) {
      const fileIdx = this.flipped ? 7 - i : i;
      const b0 = this._projectCorner(8, i);
      const b1 = this._projectCorner(8, i + 1);
      ctx.fillText(FILES[fileIdx].toUpperCase(), (b0.x + b1.x) / 2, (b0.y + b1.y) / 2 + 10);

      const rankIdx = this.flipped ? 7 - i : i;
      const l0 = this._projectCorner(i, 0);
      const l1 = this._projectCorner(i + 1, 0);
      ctx.fillText(RANKS[rankIdx], (l0.x + l1.x) / 2 - 12, (l0.y + l1.y) / 2);
    }
    ctx.restore();
  }

  _drawPieces(ctx, state) {
    const { game, director, dragging, hoverSq } = state;
    const hiddenIds = director.active ? director.active.hiddenIds : new Set();

    const hoverKey = hoverSq ? `${hoverSq.r},${hoverSq.c}` : null;
    if (hoverKey !== this._lastHoverKey) {
      this._lastHoverKey = hoverKey;
      this._hoverTime = this.time;
    }

    const drawList = [];

    // Static board pieces — completely still by default, animate only when hovered!
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = game.board[r][c];
        if (!p || hiddenIds.has(p.id)) continue;
        if (dragging && dragging.from.r === r && dragging.from.c === c) continue;

        const pt = this.getSquareCenter(r, c);
        const size = this.getPieceSizeAt(r);
        const isHovered = Boolean(hoverSq && hoverSq.r === r && hoverSq.c === c);
        drawList.push({
          sortY: pt.y,
          x: pt.x,
          y: pt.y,
          z: 0,
          size,
          color: p.color,
          type: p.type,
          anim: 'idle',
          animTime: isHovered ? (this.time - this._hoverTime) : 0,
          flipX: p.color === 'b', // White faces right, Black faces left toward enemy
          alpha: 1,
          loop: true,
          flashWhite: false,
        });
      }
    }

    // Active animated actors from Combat / Move Director
    if (director.active) {
      for (const a of director.active.actors) {
        if (a.alpha <= 0.01) continue;
        const pt = this.getSquareCenter(a.r, a.c);
        const size = this.getPieceSizeAt(a.r);
        drawList.push({
          sortY: pt.y + (a.anim === 'death' ? -1 : 2),
          x: pt.x,
          y: pt.y,
          z: a.z || 0,
          size,
          color: a.color,
          type: a.type,
          anim: a.anim,
          animTime: a.animTime,
          flipX: a.flipX,
          alpha: a.alpha,
          loop: a.loop,
          flashWhite: a.flashWhite,
        });
      }
    }

    // Painter's algorithm depth sort (back rows drawn first, front rows overlap naturally!)
    drawList.sort((a, b) => a.sortY - b.sortY);

    for (const item of drawList) {
      // Soft ground contact shadow
      ctx.save();
      ctx.globalAlpha = item.alpha * (item.z > 0 ? 0.24 : 0.42);
      ctx.fillStyle = '#09070f';
      const sr = item.size * (0.28 - Math.min(0.1, item.z * 0.002));
      ctx.beginPath();
      ctx.ellipse(item.x, item.y + 2, sr, sr * (this.mode3D ? 0.42 : 0.55), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Animated pixel sprite
      this.sprites.drawPiece(
        ctx,
        item.color,
        item.type,
        item.anim,
        item.animTime,
        item.x,
        item.y - item.z,
        item.size,
        {
          flipX: item.flipX,
          alpha: item.alpha,
          loop: item.loop,
          flashWhite: item.flashWhite,
        }
      );
    }

    // Dragged piece drawn floating on top under cursor
    if (dragging) {
      const p = dragging.piece;
      const size = this.getPieceSizeAt(dragging.from.r) * 1.12;
      ctx.save();
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.ellipse(dragging.x, dragging.y + 14, size * 0.24, size * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      this.sprites.drawPiece(
        ctx,
        p.color,
        p.type,
        'walk',
        this.time,
        dragging.x,
        dragging.y + 6,
        size,
        { flipX: p.color === 'b' }
      );
    }
  }

  render(dt, state) {
    this.time += dt;
    this.layout = this._computeLayout();
    const ctx = this.ctx;
    const shake = this.vfx.getShakeOffset();

    ctx.save();
    ctx.clearRect(0, 0, this.layout.W, this.layout.H);
    ctx.translate(shake.x, shake.y);

    this._drawBackdrop(ctx, this.layout);
    this._drawBoardBase(ctx, this.layout);
    this._drawTilesAndHighlights(ctx, state);
    this._drawPieces(ctx, state);
    this.vfx.render(ctx);

    ctx.restore();
  }
}
