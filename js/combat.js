// 1988 Battle Chess — Move & Choreographed Combat Animation Director

import { audio } from './audio.js';
import { PIECE_NAMES } from './chess.js';

const BATTLE_CALLOUTS = {
  p: ['EN GARDE!', 'SLASH!', 'THRUST!'],
  r: ['SMASH!', 'CRUSH!', 'QUAKE!'],
  n: ['CHARGE!', 'JOUST!', 'TRAMPLE!'],
  b: ['SMITE!', 'DIVINE WRATH!', 'BANISH!'],
  q: ['ZAP!', 'ARCANE BLAST!', 'VAPORIZE!'],
  k: ['ROYAL CLEAVE!', 'FOR THE CROWN!', 'DEPOSE!'],
};

function pickCallout(type) {
  const list = BATTLE_CALLOUTS[type] || ['STRIKE!'];
  return list[Math.floor(Math.random() * list.length)];
}

export class AnimationDirector {
  constructor(vfx) {
    this.vfx = vfx;
    this.active = null; // current scripted sequence
    this.speedMultiplier = 1.0; // 1.0 = classic 1988 cinema, 2.2 = brisk
  }

  isBusy() {
    return this.active !== null;
  }

  cancel() {
    this.active = null;
  }

  // Starts an animated move (walk, leap, castle, or full Battle Chess combat!)
  startMove(move, { onComplete, getSquareCenter }) {
    const attacker = { ...move.piece };
    const defender = move.captured ? { ...move.captured } : null;
    const defSq = move.enPassant ? move.epCaptureSq : move.to;

    const fromR = move.from.r, fromC = move.from.c;
    const toR = move.to.r, toC = move.to.c;
    const dist = Math.hypot(toR - fromR, toC - fromC);

    // Direction piece faces initially (right = false, left = true)
    const faceLeft = toC < fromC ? true : (toC > fromC ? false : attacker.color === 'b');

    const actors = [
      {
        id: attacker.id,
        color: attacker.color,
        type: attacker.type,
        r: fromR,
        c: fromC,
        z: 0, // vertical jump height (for Knight leaps!)
        anim: 'walk',
        animTime: 0,
        flipX: faceLeft,
        alpha: 1,
        loop: true,
        flashWhite: false,
      },
    ];

    const hiddenIds = new Set([attacker.id]);

    let rookActor = null;
    if (move.castle) {
      // Find rook piece id from move metadata if provided
      rookActor = {
        id: move.rookId || `${attacker.color}_r_castle`,
        color: attacker.color,
        type: 'r',
        r: move.rookFrom.r,
        c: move.rookFrom.c,
        z: 0,
        anim: 'walk',
        animTime: 0,
        flipX: move.rookTo.c < move.rookFrom.c,
        alpha: 1,
        loop: true,
        flashWhite: false,
      };
      actors.push(rookActor);
      hiddenIds.add(rookActor.id);
    }

    let defActor = null;
    if (defender) {
      defActor = {
        id: defender.id,
        color: defender.color,
        type: defender.type,
        r: defSq.r,
        c: defSq.c,
        z: 0,
        anim: 'idle',
        animTime: 0,
        flipX: !faceLeft,
        alpha: 1,
        loop: true,
        flashWhite: false,
      };
      actors.push(defActor);
      hiddenIds.add(defender.id);
    }

    // Build timeline phases
    const phases = [];
    const stepDur = Math.max(0.28, Math.min(1.05, dist * (attacker.type === 'n' ? 0.24 : 0.22)));

    if (!defender) {
      // Simple Move or Castling
      phases.push({
        name: 'move',
        duration: stepDur,
        onStart: () => {
          if (move.castle) audio.castle();
          else audio.step(attacker.type);
        },
        update: (p, dt, seq) => {
          const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
          actors[0].r = fromR + (toR - fromR) * ease;
          actors[0].c = fromC + (toC - fromC) * ease;
          if (attacker.type === 'n') {
            actors[0].z = Math.sin(p * Math.PI) * 34;
          }
          if (rookActor) {
            rookActor.r = move.rookFrom.r + (move.rookTo.r - move.rookFrom.r) * ease;
            rookActor.c = move.rookFrom.c + (move.rookTo.c - move.rookFrom.c) * ease;
          }
          seq._stepAccum = (seq._stepAccum || 0) + dt;
          if (seq._stepAccum > 0.22) {
            seq._stepAccum = 0;
            audio.step(attacker.type);
            const pt = getSquareCenter(actors[0].r, actors[0].c);
            this.vfx.spawnDust(pt.x, pt.y, attacker.type === 'r' ? 8 : 3);
            if (attacker.type === 'r') this.vfx.shake(2.5, 0.08);
          }
        },
      });
    } else {
      // FULL 1988 BATTLE CHESS COMBAT SEQUENCE!
      const dr = defSq.r - fromR;
      const dc = defSq.c - fromC;
      const len = Math.max(0.001, Math.hypot(dr, dc));
      // Stop right next to defender (or slightly further back for ranged sorceress Queen)
      const combatGap = attacker.type === 'q' ? Math.min(0.95, len) : Math.min(0.58, len);
      const stopR = defSq.r - (dr / len) * combatGap;
      const stopC = defSq.c - (dc / len) * combatGap;

      // Ensure crisp left-vs-right face-off orientation
      const atkOnLeft = stopC <= defSq.c;
      const atkFlip = !atkOnLeft;
      const defFlip = atkOnLeft;

      // Phase 1: March / Leap into battle position
      phases.push({
        name: 'approach',
        duration: Math.max(0.26, Math.min(0.95, Math.hypot(stopR - fromR, stopC - fromC) * 0.22)),
        onStart: () => {
          audio.step(attacker.type);
        },
        update: (p, dt, seq) => {
          const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
          actors[0].r = fromR + (stopR - fromR) * ease;
          actors[0].c = fromC + (stopC - fromC) * ease;
          if (attacker.type === 'n') actors[0].z = Math.sin(p * Math.PI) * 32;
          seq._stepAccum = (seq._stepAccum || 0) + dt;
          if (seq._stepAccum > 0.2) {
            seq._stepAccum = 0;
            audio.step(attacker.type);
            const pt = getSquareCenter(actors[0].r, actors[0].c);
            this.vfx.spawnDust(pt.x, pt.y, attacker.type === 'r' ? 7 : 3);
            if (attacker.type === 'r') this.vfx.shake(2.5, 0.08);
          }
        },
      });

      // Phase 2: Dramatic Face-off & Defender Clash/Parry (for melee duels!)
      const hasParryExchange = attacker.type !== 'q' && defender.type !== 'p';
      if (hasParryExchange) {
        phases.push({
          name: 'exchange',
          duration: 0.48,
          onStart: () => {
            actors[0].z = 0;
            actors[0].flipX = atkFlip;
            actors[0].anim = 'attack';
            actors[0].animTime = 0;
            actors[0].loop = false;
            defActor.flipX = defFlip;
            defActor.anim = 'attack';
            defActor.animTime = 0;
            defActor.loop = false;
          },
          update: (p, _dt, seq) => {
            if (!seq._parried && p >= 0.48) {
              seq._parried = true;
              audio.parry();
              const mid = getSquareCenter((stopR + defSq.r) / 2, (stopC + defSq.c) / 2);
              this.vfx.spawnSparks(mid.x, mid.y - 24, 14, ['#ffffff', '#fff088', '#ff9933']);
              this.vfx.shake(4, 0.12);
              this.vfx.spawnCallout(mid.x, mid.y - 52, 'CLANG!', '#ffffff');
            }
          },
        });
      }

      // Phase 3: Decisive Signature Attack!
      phases.push({
        name: 'strike',
        duration: 0.68,
        onStart: () => {
          actors[0].z = 0;
          actors[0].flipX = atkFlip;
          actors[0].anim = 'attack';
          actors[0].animTime = 0;
          actors[0].loop = false;
          defActor.flipX = defFlip;
          defActor.anim = 'idle';
          defActor.animTime = 0;
        },
        update: (p, _dt, seq) => {
          if (!seq._hitTriggered && p >= 0.42) {
            seq._hitTriggered = true;
            audio.attack(attacker.type);
            defActor.flashWhite = true;

            const atkPt = getSquareCenter(actors[0].r, actors[0].c);
            const defPt = getSquareCenter(defActor.r, defActor.c);

            // Signature Battle Chess VFX per piece type!
            if (attacker.type === 'q') {
              const boltCol = attacker.color === 'w' ? '#58e8ff' : '#ff3d5a';
              this.vfx.spawnLightning(atkPt.x, atkPt.y - 28, defPt.x, defPt.y - 24, boltCol, 0.32);
              this.vfx.spawnLightning(atkPt.x, atkPt.y - 22, defPt.x, defPt.y - 32, boltCol, 0.26);
              this.vfx.spawnSparks(defPt.x, defPt.y - 26, 22, ['#ffffff', boltCol, '#ffe666']);
              this.vfx.shake(7, 0.24);
            } else if (attacker.type === 'b') {
              const boltCol = attacker.color === 'w' ? '#ffe066' : '#ff4d4d';
              this.vfx.spawnLightning(defPt.x, defPt.y - 110, defPt.x, defPt.y - 18, boltCol, 0.30);
              this.vfx.spawnSparks(defPt.x, defPt.y - 24, 18, ['#ffffff', boltCol]);
              this.vfx.shake(6, 0.22);
            } else if (attacker.type === 'r') {
              this.vfx.spawnRubble(defPt.x, defPt.y, defender.color === 'b');
              this.vfx.spawnSparks(defPt.x, defPt.y - 14, 20, ['#ffe066', '#ff8822', '#ffffff']);
              this.vfx.shake(11, 0.30);
            } else if (attacker.type === 'n') {
              this.vfx.spawnSparks(defPt.x, defPt.y - 24, 20, ['#ffffff', '#ffe066', '#ff8c24']);
              this.vfx.spawnDust(atkPt.x, atkPt.y, 8);
              this.vfx.shake(8, 0.22);
            } else {
              this.vfx.spawnSparks(defPt.x, defPt.y - 24, 18, ['#ffffff', '#ffe066', '#ff6622']);
              this.vfx.shake(7, 0.20);
            }

            this.vfx.spawnCallout(defPt.x, defPt.y - 54, pickCallout(attacker.type), '#ffe566');
          }
          if (p >= 0.62) {
            defActor.flashWhite = false;
          }
        },
      });

      // Phase 4: Defender Death Animation!
      phases.push({
        name: 'death',
        duration: 0.78,
        onStart: () => {
          defActor.flashWhite = false;
          defActor.anim = 'death';
          defActor.animTime = 0;
          defActor.loop = false;
          audio.death(defender.type);
          const defPt = getSquareCenter(defActor.r, defActor.c);
          if (defender.type === 'r') {
            this.vfx.spawnRubble(defPt.x, defPt.y, defender.color === 'b');
          } else {
            this.vfx.spawnDust(defPt.x, defPt.y, 10);
          }
          // Attacker celebrates victory!
          actors[0].anim = 'victory';
          actors[0].animTime = 0;
          actors[0].loop = true;
        },
        update: (p) => {
          if (p > 0.68) {
            defActor.alpha = Math.max(0, 1 - (p - 0.68) / 0.32);
          }
        },
      });

      // Phase 5: Attacker claims the conquered square
      phases.push({
        name: 'claim',
        duration: 0.28,
        onStart: () => {
          defActor.alpha = 0;
          actors[0].anim = 'walk';
          actors[0].animTime = 0;
          actors[0].loop = true;
        },
        update: (p) => {
          const ease = p * (2 - p);
          actors[0].r = stopR + (toR - stopR) * ease;
          actors[0].c = stopC + (toC - stopC) * ease;
        },
      });
    }

    // Promotion sparkle phase!
    if (move.promotion) {
      phases.push({
        name: 'promote',
        duration: 0.55,
        onStart: () => {
          actors[0].type = move.promotion;
          actors[0].anim = 'victory';
          actors[0].animTime = 0;
          audio.promote();
          const pt = getSquareCenter(toR, toC);
          this.vfx.spawnPromotionBeam(pt.x, pt.y, attacker.color === 'w');
          this.vfx.spawnCallout(pt.x, pt.y - 58, `${PIECE_NAMES[move.promotion].toUpperCase()}!`, '#8ef5ff');
        },
        update: () => {},
      });
    }

    this.active = {
      move,
      actors,
      hiddenIds,
      phases,
      phaseIdx: 0,
      phaseElapsed: 0,
      phaseStarted: false,
      onComplete,
    };
  }

  update(dt) {
    if (!this.active) return;
    const seq = this.active;
    const scaledDt = dt * this.speedMultiplier;

    // Advance sprite animation clocks
    for (const a of seq.actors) {
      a.animTime += scaledDt;
    }

    const phase = seq.phases[seq.phaseIdx];
    if (!phase) {
      const done = seq.onComplete;
      this.active = null;
      if (done) done();
      return;
    }

    if (!seq.phaseStarted) {
      seq.phaseStarted = true;
      if (phase.onStart) phase.onStart(seq);
    }

    seq.phaseElapsed += scaledDt;
    const p = Math.min(1, seq.phaseElapsed / Math.max(0.01, phase.duration));
    if (phase.update) phase.update(p, scaledDt, seq);

    if (seq.phaseElapsed >= phase.duration) {
      seq.phaseIdx++;
      seq.phaseElapsed = 0;
      seq.phaseStarted = false;
      if (seq.phaseIdx >= seq.phases.length) {
        const done = seq.onComplete;
        this.active = null;
        if (done) done();
      }
    }
  }
}
