// tslint:disable
/* eslint-disable */
import {ELEMENT_COLORS, MonsterBlueprint, MonsterElement} from './monsterDatabase';
import {drawGlowSprite, releaseOffscreenCanvas} from './perfCache';
import {WorshipMonster} from './types';

export type MonsterAnimState = 'idle' | 'move' | 'attack';

export const MAX_CACHED_MONSTERS = 64;
const INK = '#090c14';

// Precomputed elemental glow colors (zero per-frame string concat allocations!)
const ELEMENT_GLOW_INNER: Record<MonsterElement, string> = {
  physical: `${ELEMENT_COLORS.physical}55`,
  fire: `${ELEMENT_COLORS.fire}55`,
  ice: `${ELEMENT_COLORS.ice}55`,
  lightning: `${ELEMENT_COLORS.lightning}55`,
  poison: `${ELEMENT_COLORS.poison}55`,
  shadow: `${ELEMENT_COLORS.shadow}55`,
  light: `${ELEMENT_COLORS.light}55`,
};
const ELEMENT_GLOW_OUTER: Record<MonsterElement, string> = {
  physical: `${ELEMENT_COLORS.physical}00`,
  fire: `${ELEMENT_COLORS.fire}00`,
  ice: `${ELEMENT_COLORS.ice}00`,
  lightning: `${ELEMENT_COLORS.lightning}00`,
  poison: `${ELEMENT_COLORS.poison}00`,
  shadow: `${ELEMENT_COLORS.shadow}00`,
  light: `${ELEMENT_COLORS.light}00`,
};

// LRU cache for static monster thumbnails / idle renders
const thumbCache = new Map<string, HTMLCanvasElement>();
let thumbCacheHits = 0;
let thumbCacheMisses = 0;
let thumbEstBytes = 0;

export function getMonsterCacheStats(): {
  cached: number;
  max: number;
  hits: number;
  misses: number;
  estBytes: number;
} {
  return {
    cached: thumbCache.size,
    max: MAX_CACHED_MONSTERS,
    hits: thumbCacheHits,
    misses: thumbCacheMisses,
    estBytes: thumbEstBytes,
  };
}

export function resetMonsterCacheCounters(): void {
  thumbCacheHits = 0;
  thumbCacheMisses = 0;
}

export function clearMonsterCaches(): void {
  thumbCache.forEach((c) => releaseOffscreenCanvas(c));
  thumbCache.clear();
  thumbEstBytes = 0;
}

function safeR(r: number): number {
  return Math.max(0.5, Number.isFinite(r) ? r : 1);
}

function drawSurfaceOverlay(
  ctx: CanvasRenderingContext2D,
  m: MonsterBlueprint,
  rx: number,
  ry: number,
): void {
  if (m.surfacePattern === 'scales') {
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.arc(i * rx * 0.35, -ry * 0.1 + Math.abs(i) * 3, safeR(rx * 0.24), 0.2, Math.PI - 0.2);
      ctx.stroke();
    }
  } else if (m.surfacePattern === 'shell') {
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, -ry * 0.25, safeR(rx * 0.65), safeR(ry * 0.25), 0, Math.PI, Math.PI * 2);
    ctx.stroke();
  } else if (m.surfacePattern === 'crystal') {
    ctx.fillStyle = 'rgba(255,255,255,0.34)';
    ctx.beginPath();
    ctx.moveTo(-rx * 0.3, -ry * 0.55);
    ctx.lineTo(rx * 0.12, -ry * 0.1);
    ctx.lineTo(-rx * 0.45, ry * 0.1);
    ctx.closePath();
    ctx.fill();
  } else if (m.surfacePattern === 'metal') {
    ctx.fillStyle = 'rgba(226,232,240,0.45)';
    ctx.beginPath();
    ctx.arc(-rx * 0.38, -ry * 0.2, 1.8, 0, Math.PI * 2);
    ctx.moveTo(rx * 0.38 + 1.8, -ry * 0.2);
    ctx.arc(rx * 0.38, -ry * 0.2, 1.8, 0, Math.PI * 2);
    ctx.moveTo(1.8, ry * 0.2);
    ctx.arc(0, ry * 0.2, 1.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (m.surfacePattern === 'veins') {
    const prevA = ctx.globalAlpha;
    ctx.strokeStyle = m.glowColor;
    ctx.globalAlpha = prevA * 0.55;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-rx * 0.4, -ry * 0.3);
    ctx.lineTo(-rx * 0.08, 0);
    ctx.lineTo(rx * 0.35, -ry * 0.18);
    ctx.moveTo(-rx * 0.08, 0);
    ctx.lineTo(rx * 0.12, ry * 0.32);
    ctx.stroke();
    ctx.globalAlpha = prevA;
  } else if (m.surfacePattern === 'gel') {
    ctx.fillStyle = 'rgba(255,255,255,0.36)';
    ctx.beginPath();
    ctx.ellipse(-rx * 0.28, -ry * 0.38, safeR(rx * 0.28), safeR(ry * 0.14), -0.35, 0, Math.PI * 2);
    ctx.fill();
  } else if (m.surfacePattern === 'fur') {
    const prevA = ctx.globalAlpha;
    ctx.strokeStyle = m.accentColor;
    ctx.globalAlpha = prevA * 0.5;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = -2; i <= 2; i++) {
      ctx.moveTo(i * rx * 0.22, -ry * 0.65);
      ctx.lineTo(i * rx * 0.26, -ry * 0.92);
    }
    ctx.stroke();
    ctx.globalAlpha = prevA;
  }
}

function drawEyes(
  ctx: CanvasRenderingContext2D,
  m: MonsterBlueprint,
  cx: number,
  cy: number,
  spread: number,
  r: number,
): void {
  const count = Math.max(0, Math.min(6, m.eyeCount));
  if (count === 0) return;
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
    const ex = cx + t * spread;
    const ey = cy + (m.eyeOrgan === 'asymmetric' ? ((i % 2) * 3 - 1.5) : Math.abs(t) * -1.8);
    const er = safeR(r * (m.eyeOrgan === 'single_core' ? 1.4 : i % 2 === 0 ? 1 : 0.72));
    ctx.fillStyle = m.glowColor;
    ctx.beginPath();
    ctx.arc(ex, ey, er + 1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#090c14';
    ctx.beginPath();
    if (m.eyeOrgan === 'slit_glow') {
      ctx.ellipse(ex, ey, safeR(er * 0.4), er, 0, 0, Math.PI * 2);
    } else {
      ctx.arc(ex, ey, safeR(er * 0.55), 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - er * 0.25, ey - er * 0.25, safeR(er * 0.28), 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * 16 Bespoke Non-Human 2D Isometric Vector/Cel-Shaded Anatomical Renderers.
 * Draws centered around (0, 0) where y=0 is the entity's ground contact anchor.
 */
function drawNonHumanAnatomy(
  ctx: CanvasRenderingContext2D,
  m: MonsterBlueprint,
  animState: MonsterAnimState,
  t: number,
  facingLeft: boolean,
  flash: boolean,
): void {
  const s = Math.max(0.72, Math.min(1.85, m.sizeScale));
  const moveRate = animState === 'attack' ? 11 : animState === 'move' ? 7 : 3;
  const phase = t * moveRate + m.index * 0.73;
  const swing = Math.sin(phase);
  const pulse = 0.5 + 0.5 * Math.sin(t * 4.5 + m.index);
  const atk = animState === 'attack' ? Math.sin(phase * 1.6) * 0.5 + 0.5 : 0;

  // Locomotion-driven height lift & tilt
  let liftY = 0;
  let rot = 0;
  if (m.locomotion === 'fly') {
    liftY = -20 - Math.sin(phase * 0.85) * 6;
  } else if (m.locomotion === 'float') {
    liftY = -12 - Math.sin(phase * 0.65) * 5;
  } else if (m.locomotion === 'roll' && animState === 'move') {
    rot = t * 5.2;
    liftY = -Math.abs(Math.sin(phase)) * 3;
  } else if (m.locomotion === 'burrow') {
    liftY = animState === 'move' ? 4 + Math.sin(phase) * 2 : 0;
  } else if (m.locomotion === 'lunge' && animState === 'attack') {
    liftY = -8 * atk;
  } else if (m.locomotion === 'swim' || m.locomotion === 'slither') {
    liftY = -2 + Math.sin(phase) * 2;
  }

  const primary = flash ? '#ffffff' : m.primaryColor;
  const secondary = flash ? '#e2e8f0' : m.secondaryColor;
  const accent = flash ? '#fef08a' : m.accentColor;
  const glow = flash ? '#ffffff' : m.glowColor;

  ctx.save();
  ctx.translate(0, liftY * s);
  ctx.scale((facingLeft ? -1 : 1) * s, s);
  ctx.rotate(rot);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Elemental ambient halo behind non-human silhouette (cached full-res glow sprite!)
  if (!flash && (m.element !== 'physical' || m.isBoss)) {
    drawGlowSprite(
      ctx,
      0,
      -18,
      m.isBoss ? 36 : 24,
      ELEMENT_GLOW_INNER[m.element],
      undefined,
      0.5,
      ELEMENT_GLOW_OUTER[m.element],
    );
  }

  switch (m.category) {
    // 1. GIANT INSECTS: Segmented thorax/abdomen, 6 jointed legs, antennae, mandibles
    case 'insect': {
      for (let side = -1; side <= 1; side += 2) {
        for (let i = 0; i < 3; i++) {
          const lx = -10 + i * 9;
          const step = Math.sin(phase + i * 2 + (side > 0 ? Math.PI : 0)) * (animState === 'idle' ? 1.5 : 5);
          ctx.beginPath();
          ctx.moveTo(lx, -13);
          ctx.lineTo(lx + side * 6, -21 + step * 0.4);
          ctx.lineTo(lx + side * 14, -2 + step);
          ctx.stroke();
        }
      }
      // Segmented abdomen
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.ellipse(-12, -16, 12, 8.5, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Stripes
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-16, -22); ctx.lineTo(-14, -9);
      ctx.moveTo(-9, -23); ctx.lineTo(-7, -9);
      ctx.stroke();
      ctx.strokeStyle = INK;
      // Thorax
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.ellipse(2, -15, 9, 7, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawSurfaceOverlay(ctx, m, 9, 7);
      // Head + antennae + mandibles
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.ellipse(12 + atk * 4, -15, 6.5, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Antennae
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(14, -20); ctx.quadraticCurveTo(21, -29 + swing * 2, 26, -26);
      ctx.moveTo(11, -20); ctx.quadraticCurveTo(15, -31 - swing * 2, 21, -30);
      ctx.stroke();
      // Mandibles
      ctx.fillStyle = accent;
      ctx.strokeStyle = INK;
      ctx.beginPath();
      ctx.moveTo(16 + atk * 4, -14); ctx.lineTo(25 + atk * 6, -11 - atk * 3); ctx.lineTo(18 + atk * 4, -10);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      drawEyes(ctx, m, 13 + atk * 4, -17, 3, 2.2);
      break;
    }

    // 2. MUTATED ARACHNIDS: Bulbous orb abdomen, 8 splayed arched legs, chelicerae fangs
    case 'arachnid': {
      for (let i = 0; i < 4; i++) {
        const spread = -12 + i * 7.5;
        const step = Math.sin(phase + i * 1.4) * (animState === 'idle' ? 1.5 : 5);
        for (let side = -1; side <= 1; side += 2) {
          ctx.strokeStyle = INK;
          ctx.lineWidth = 3.6;
          ctx.beginPath();
          ctx.moveTo(spread * 0.4, -12);
          ctx.lineTo(spread * 0.9 + side * 12, -24 + i * 1.5 + step * 0.5);
          ctx.lineTo(spread * 1.1 + side * 20, -2 + step * (side > 0 ? 1 : -1) * 0.6);
          ctx.stroke();
          ctx.strokeStyle = secondary;
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      // Bulbous abdomen
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.ellipse(-9, -18, 12.5, 11, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Glowing venom markings
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(-12, -23); ctx.lineTo(-7, -18); ctx.lineTo(-12, -13); ctx.lineTo(-16, -18);
      ctx.closePath(); ctx.fill();
      // Cephalothorax
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.ellipse(6 + atk * 3, -13, 8, 6.5, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawSurfaceOverlay(ctx, m, 10, 8);
      // Fangs
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.moveTo(11 + atk * 4, -11); ctx.lineTo(18 + atk * 5, -5); ctx.lineTo(12, -8);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      drawEyes(ctx, m, 8 + atk * 3, -15.5, 4.2, 2);
      break;
    }

    // 3. UNDERGROUND CREATURES: Armored segmented burrower, wide digging claws, dust ring
    case 'underground': {
      // Erupting soil mound ring
      ctx.fillStyle = '#3b2f24';
      ctx.beginPath();
      ctx.ellipse(0, -1, 20 + pulse * 2, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Segmented arched armor worm
      for (let i = 0; i < 4; i++) {
        const sx = -12 + i * 7.5;
        const sy = -7 - Math.sin((i / 3) * Math.PI) * 14 + Math.sin(phase + i) * 2;
        const r = 7 + (i === 3 ? 2 : 0);
        ctx.fillStyle = i % 2 === 0 ? primary : secondary;
        ctx.beginPath();
        ctx.ellipse(sx, sy, safeR(r), safeR(r * 0.85), 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Dorsal ridge plate
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.ellipse(sx, sy - r * 0.65, safeR(r * 0.55), safeR(r * 0.25), 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Massive digging claws + blind crest maw
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(12 + atk * 5, -14); ctx.lineTo(24 + atk * 6, -8); ctx.lineTo(18 + atk * 4, -2); ctx.lineTo(10, -8);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.ellipse(15 + atk * 3, -12, 4, 5.5, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(16 + atk * 3, -14, 1.4, 0, Math.PI * 2);
      ctx.arc(16 + atk * 3, -10, 1.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    // 4. ALIEN ORGANISMS: Hovering bulbous cephalopod, asymmetrical eyestalks, glowing tendrils
    case 'alien': {
      // Sweeping floating tendrils
      for (let i = -2; i <= 2; i++) {
        const wave = Math.sin(phase + i * 0.9) * 6;
        ctx.strokeStyle = i % 2 === 0 ? accent : secondary;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(i * 4.5, -16);
        ctx.quadraticCurveTo(i * 6 + wave, -6, i * 4 - wave * 0.7, 2);
        ctx.stroke();
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      // Bulbous translucent alien bell
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.ellipse(0, -24, 15, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.ellipse(-3, -27, 9, 6, -0.2, 0, Math.PI * 2);
      ctx.fill();
      // Asymmetrical glowing eyestalks
      for (let i = -1; i <= 1; i += 2) {
        const tipX = i * 9 + Math.sin(phase + i) * 3;
        const tipY = -42 + (i > 0 ? 4 : 0);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(i * 5, -34); ctx.lineTo(tipX, tipY);
        ctx.stroke();
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(tipX, tipY, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(tipX + 0.8, tipY, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Central psychic crest core
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(3, -22, 4.2 + pulse * 1.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    // 5. PARASITIC ORGANISMS: Pulsing spore cysts, latching hooks, writhing tendrils
    case 'parasitic': {
      // Latching hooked roots
      for (let i = -2; i <= 2; i++) {
        const sw = Math.sin(phase + i * 1.3) * 4;
        ctx.strokeStyle = secondary;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, -14);
        ctx.quadraticCurveTo(i * 9 + sw, -8, i * 13, 1);
        ctx.stroke();
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      // Cluster of pulsing spore sacs
      const sacs = [[-8, -14, 9], [7, -15, 8.5], [0, -24, 10.5]];
      for (let i = 0; i < sacs.length; i++) {
        const [sx, sy, sr] = sacs[i];
        const beat = Math.sin(phase * 1.2 + i * 1.8) * 1.6;
        ctx.fillStyle = i === 2 ? accent : primary;
        ctx.beginPath();
        ctx.arc(sx, sy, safeR(sr + beat), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // Spore ring vents
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -26, 4 + pulse * 1.8, 0, Math.PI * 2);
      ctx.fill();
      drawEyes(ctx, m, 6 + atk * 3, -15, 4, 1.8);
      // Floating spore motes
      for (let i = 0; i < 3; i++) {
        const ang = t * 2 + i * 2.1;
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * 16, -24 + Math.sin(ang) * 9, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    // 6. CRYSTAL-BASED CREATURES: Floating geometric mineral shards & refracting prisms
    case 'crystal': {
      // Orbiting mineral shards
      for (let i = 0; i < 3; i++) {
        const ang = t * 1.8 + i * (Math.PI * 2 / 3);
        const sx = Math.cos(ang) * 18;
        const sy = -18 + Math.sin(ang) * 7;
        ctx.fillStyle = i % 2 === 0 ? accent : glow;
        ctx.beginPath();
        ctx.moveTo(sx, sy - 7); ctx.lineTo(sx + 4, sy); ctx.lineTo(sx, sy + 7); ctx.lineTo(sx - 4, sy);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      // Central prism monolith
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.moveTo(0, -40); ctx.lineTo(13, -18); ctx.lineTo(0, -2); ctx.lineTo(-13, -18);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Refracted facet highlights
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(0, -40); ctx.lineTo(13, -18); ctx.lineTo(0, -18);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = glow;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.moveTo(0, -34); ctx.lineTo(6, -18); ctx.lineTo(-4, -18);
      ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      drawEyes(ctx, m, 0, -20, 4.5, 2.2);
      break;
    }

    // 7. ELEMENTAL MONSTERS: Swirling energy vortex core & orbiting sparks
    case 'elemental': {
      // Swirling spiral ribbons
      for (let i = 0; i < 3; i++) {
        const r = 10 + i * 5.5;
        ctx.strokeStyle = i === 0 ? glow : i === 1 ? accent : primary;
        ctx.lineWidth = 4 - i * 0.8;
        ctx.beginPath();
        ctx.ellipse(0, -18 + i * 2, safeR(r), safeR(r * 0.48), Math.sin(t * 2 + i) * 0.25, t * 2 + i, t * 2 + i + Math.PI * 1.35);
        ctx.stroke();
      }
      // Floating fractured core
      ctx.fillStyle = primary;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, -20, safeR(11 + pulse * 1.6), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -20, safeR(6 + pulse), 0, Math.PI * 2);
      ctx.fill();
      drawEyes(ctx, m, 2, -21, 4, 2);
      break;
    }

    // 8. SHADOW CREATURES: Jagged smoke-ribboned void wisps & floating halo horns
    case 'shadow': {
      // Trailing jagged shadow cloak wisps
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.moveTo(0, -38);
      ctx.quadraticCurveTo(15, -24, 16 + swing * 4, -2);
      ctx.lineTo(7, -8); ctx.lineTo(2, -1); ctx.lineTo(-5, -10); ctx.lineTo(-14 + swing * 3, -1);
      ctx.quadraticCurveTo(-15, -24, 0, -38);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Floating curved void horns
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-7, -34); ctx.quadraticCurveTo(-16, -45, -8, -48);
      ctx.moveTo(7, -34); ctx.quadraticCurveTo(16, -45, 8, -48);
      ctx.stroke();
      // Glowing slit eyes inside darkness
      drawEyes(ctx, m, 1, -24, 5, 2.5);
      // Orbiting shadow halo ring
      ctx.strokeStyle = glow;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, -40, 11, 3.8, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    // 9. AMORPHOUS CREATURES: Undulating translucent gelatinous blob & internal nuclei
    case 'amorphous': {
      const squish = Math.sin(phase) * 3.5;
      ctx.save();
      ctx.globalAlpha = flash ? 1 : 0.86;
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.moveTo(-18 - squish, -2);
      ctx.quadraticCurveTo(-20, -24 + squish, 0, -26 + squish * 0.8);
      ctx.quadraticCurveTo(20, -24 - squish * 0.4, 18 + squish, -2);
      ctx.quadraticCurveTo(0, 4, -18 - squish, -2);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Glossy rim
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.52;
      ctx.beginPath();
      ctx.ellipse(-6, -18 + squish * 0.5, 6, 3.2, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      // Internal pulsing nuclei bubbles
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(-4 + Math.sin(t * 2.5) * 2, -12, 4.5, 0, Math.PI * 2);
      ctx.arc(6 - Math.cos(t * 2.2) * 2, -10, 2.8, 0, Math.PI * 2);
      ctx.fill();
      // Extending pseudopod during attack
      if (animState === 'attack') {
        ctx.strokeStyle = accent;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(10, -10);
        ctx.lineTo(26 + atk * 8, -14);
        ctx.stroke();
      }
      ctx.restore();
      break;
    }

    // 10. MULTI-LIMBED BEASTS: Predator quadruped/hexapod hound w/ spines & tail
    case 'multilimbed': {
      // Sweeping spiked tail
      ctx.strokeStyle = primary;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(-13, -15);
      ctx.quadraticCurveTo(-24, -22 + swing * 5, -28, -10);
      ctx.stroke();
      // Multiple muscular legs
      const legs = Math.max(4, Math.min(8, m.limbCount));
      const pairs = Math.floor(legs / 2);
      for (let i = 0; i < pairs; i++) {
        const lx = -10 + (i / Math.max(1, pairs - 1)) * 20;
        const step = Math.sin(phase + i * 1.9) * (animState === 'idle' ? 1.5 : 6);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(lx, -13); ctx.lineTo(lx + step, -1);
        ctx.stroke();
        ctx.strokeStyle = secondary;
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }
      // Low beast body
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.ellipse(0, -16, 15, 7.5, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Dorsal spines
      ctx.fillStyle = accent;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 6 - 3, -22); ctx.lineTo(i * 6 - 1, -30); ctx.lineTo(i * 6 + 3, -22);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      // Snout head w/ fangs
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.ellipse(14 + atk * 4, -18, 8, 5.5, 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawEyes(ctx, m, 15 + atk * 4, -20, 3, 2);
      break;
    }

    // 11. AQUATIC HORRORS: Fin-frilled leviathan, barnacle carapace, tentacle maw
    case 'aquatic': {
      // Sweeping caudal tail fin
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(-14, -16);
      ctx.lineTo(-27, -25 + swing * 4);
      ctx.lineTo(-22, -16);
      ctx.lineTo(-27, -7 + swing * 4);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Translucent finned dorsal crest
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.moveTo(-8, -22); ctx.quadraticCurveTo(0, -36, 10, -22);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Torpedo carapace body
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.ellipse(0, -16, 16, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawSurfaceOverlay(ctx, m, 14, 8);
      // Tentacle maw whiskers
      for (let i = -1; i <= 1; i++) {
        ctx.strokeStyle = glow;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(14, -15 + i * 3);
        ctx.quadraticCurveTo(22, -12 + i * 6 + swing * 2, 24, -4 + i * 3);
        ctx.stroke();
      }
      drawEyes(ctx, m, 9, -19, 3.5, 2.3);
      break;
    }

    // 12. FLYING PREDATORS: Wide articulated bat/chitin/spectral wings & talons
    case 'flying': {
      const flap = Math.sin(phase * 1.1) * 14;
      // Wide articulated wings
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(-24, -30 + flap);
      ctx.lineTo(-18, -12 + flap * 0.4);
      ctx.lineTo(-8, -14);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(24, -30 + flap);
      ctx.lineTo(18, -12 + flap * 0.4);
      ctx.lineTo(8, -14);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Wing glowing vein accents
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-4, -18); ctx.lineTo(-21, -28 + flap);
      ctx.moveTo(4, -18); ctx.lineTo(21, -28 + flap);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      // Streamlined avian-dragon body
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.ellipse(0, -16, 9, 12, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Hovering talons
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-3, -6); ctx.lineTo(-5, 0);
      ctx.moveTo(3, -6); ctx.lineTo(5, 0);
      ctx.stroke();
      drawEyes(ctx, m, 3, -22, 3.2, 2.1);
      break;
    }

    // 13. MECHANICAL-ORGANIC HYBRIDS: Brass/steel pistons, turbine eye, fused cables
    case 'mech_organic': {
      // Articulated steel spider piston legs
      for (let side = -1; side <= 1; side += 2) {
        for (let i = 0; i < 2; i++) {
          const step = Math.sin(phase + i * 2 + (side > 0 ? Math.PI : 0)) * 3.5;
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(side * 9, -15);
          ctx.lineTo(side * (16 + i * 4), -22 + step * 0.4);
          ctx.lineTo(side * (18 + i * 4), -1 + step);
          ctx.stroke();
        }
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      // Armored chassis shell with organic grafted sinew
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.roundRect(-13, -29, 26, 20, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.ellipse(0, -19, 9, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Glowing turbine cyclops eye
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -19, safeR(5.5 + pulse * 0.8), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(0, -19, 2.2, 0, Math.PI * 2);
      ctx.fill();
      // Exhaust stack chimney
      ctx.fillStyle = '#475569';
      ctx.fillRect(-10, -37, 5, 9);
      ctx.strokeRect(-10, -37, 5, 9);
      ctx.fillStyle = accent;
      ctx.fillRect(5, -35, 5, 7);
      ctx.strokeRect(5, -35, 5, 7);
      break;
    }

    // 14. ANCIENT SUPERNATURAL ENTITIES: Floating concentric runic mask & orbit sigils
    case 'ancient': {
      // Orbiting sigil stones
      for (let i = 0; i < 4; i++) {
        const ang = t * 1.4 + i * (Math.PI / 2);
        const sx = Math.cos(ang) * 20;
        const sy = -22 + Math.sin(ang) * 8;
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.rect(sx - 3, sy - 4, 6, 8);
        ctx.fill();
        ctx.stroke();
      }
      // Tattered floating shroud tails
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.moveTo(-10, -20);
      ctx.lineTo(-14, -1 + swing * 2);
      ctx.lineTo(-4, -8);
      ctx.lineTo(0, 1);
      ctx.lineTo(5, -9);
      ctx.lineTo(14, -2 - swing * 2);
      ctx.lineTo(10, -20);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Concentric runic golden halo ring
      ctx.strokeStyle = glow;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, -26, 17, 0, Math.PI * 2);
      ctx.stroke();
      // Floating geometric mask visage
      ctx.fillStyle = secondary;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -40); ctx.lineTo(11, -26); ctx.lineTo(0, -14); ctx.lineTo(-11, -26);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      drawEyes(ctx, m, 0, -27, 4.5, 2.2);
      break;
    }

    // 15. MASSIVE BOSS CREATURES: Towering multi-appendage titan with armored plates & core
    case 'boss': {
      // Wide multi-appendage back arms / crystal wings
      for (let side = -1; side <= 1; side += 2) {
        const sw = Math.sin(phase + (side > 0 ? 0 : Math.PI)) * 4;
        ctx.fillStyle = secondary;
        ctx.beginPath();
        ctx.moveTo(side * 10, -26);
        ctx.lineTo(side * 28, -36 + sw);
        ctx.lineTo(side * 26, -14 + sw);
        ctx.lineTo(side * 12, -16);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        // Heavy front slam claws
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.moveTo(side * 12, -18);
        ctx.lineTo(side * (20 + atk * 5), -6);
        ctx.lineTo(side * 14, 0);
        ctx.lineTo(side * 8, -10);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      // Armored titan hull
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.ellipse(0, -21, 17, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawSurfaceOverlay(ctx, m, 16, 13);
      // Towering horn crown
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(-12, -31); ctx.lineTo(-19, -46); ctx.lineTo(-5, -35);
      ctx.moveTo(12, -31); ctx.lineTo(19, -46); ctx.lineTo(5, -35);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Pulsing boss chest core
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -20, safeR(6.2 + pulse * 2.2), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.stroke();
      drawEyes(ctx, m, 0, -30, 6, 2.5);
      break;
    }

    // 16. ORIGINAL EXPERIMENTAL SPECIES: Rotating bio-cube, dual-ring containment halo & prisms
    case 'experimental': {
      // Dual rotating containment rings
      ctx.save();
      ctx.translate(0, -22);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.4;
      ctx.save();
      ctx.rotate(t * 1.6);
      ctx.beginPath();
      ctx.ellipse(0, 0, 21, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.rotate(-t * 1.2 + 0.9);
      ctx.strokeStyle = glow;
      ctx.beginPath();
      ctx.ellipse(0, 0, 19, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      // Rotating isometric bio-cube core
      ctx.rotate(Math.sin(t * 1.8) * 0.2);
      ctx.fillStyle = primary;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -13); ctx.lineTo(12, -6); ctx.lineTo(12, 7); ctx.lineTo(0, 13); ctx.lineTo(-12, 7); ctx.lineTo(-12, -6);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.moveTo(0, -13); ctx.lineTo(12, -6); ctx.lineTo(0, 1); ctx.lineTo(-12, -6);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, safeR(4.2 + pulse * 1.5), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      drawEyes(ctx, m, 0, -22, 4, 1.8);
      break;
    }
  }

  ctx.restore();
}

/**
 * Draws a monster live in the 2D isometric world with locomotion shadow offsets,
 * element glow badge, regen ticks, and explosive telegraph!
 */
export function drawMonsterEntity(
  ctx: CanvasRenderingContext2D,
  m: MonsterBlueprint,
  sx: number,
  sy: number,
  animState: MonsterAnimState,
  t: number,
  facingLeft: boolean,
  flash: boolean,
  explosiveTelegraph = 0,
  skipShadow = false,
): void {
  const s = Math.max(0.72, Math.min(1.85, m.sizeScale));
  if (!skipShadow) {
    const shadowScale = m.locomotion === 'fly' ? 0.72 : 1.0;
    // Ground contact shadow (shrinks subtly when flying predators hover high!)
    ctx.fillStyle = 'rgba(4, 7, 16, 0.56)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 4, safeR(16 * s * shadowScale), safeR(8 * s * shadowScale), 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Explosive monster warning telegraph ring (zero per-frame rgba string alloc!)
  if (explosiveTelegraph > 0) {
    const r = safeR(20 + (1 - explosiveTelegraph) * 44);
    const prevA = ctx.globalAlpha;
    ctx.fillStyle = 'rgba(244, 63, 94, 0.16)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, r, r * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = prevA * (0.5 + 0.5 * Math.sin(t * 24));
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.globalAlpha = prevA;
  }

  ctx.save();
  ctx.translate(sx, sy);
  drawNonHumanAnatomy(ctx, m, animState, t, facingLeft, flash);
  ctx.restore();
}

/**
 * Cached thumbnail helper using LRU cap MAX_CACHED_MONSTERS = 64
 */
export function getCachedMonsterThumb(m: MonsterBlueprint): HTMLCanvasElement {
  const existing = thumbCache.get(m.id);
  if (existing) {
    thumbCacheHits++;
    // Refresh LRU position
    thumbCache.delete(m.id);
    thumbCache.set(m.id, existing);
    return existing;
  }
  thumbCacheMisses++;
  while (thumbCache.size >= MAX_CACHED_MONSTERS) {
    const oldest = thumbCache.keys().next().value;
    if (oldest === undefined) break;
    const oldCanvas = thumbCache.get(oldest);
    if (oldCanvas) {
      thumbEstBytes = Math.max(0, thumbEstBytes - oldCanvas.width * oldCanvas.height * 4);
    }
    releaseOffscreenCanvas(oldCanvas);
    thumbCache.delete(oldest);
  }
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const ctx = c.getContext('2d');
  if (ctx) {
    drawMonsterPreview(ctx, m, c.width, c.height, 'idle', 0.35);
  }
  thumbCache.set(m.id, c);
  thumbEstBytes += c.width * c.height * 4;
  return c;
}

/**
 * Live animated preview renderer for the 8,000-Monster Encyclopedia modal.
 */
export function drawMonsterPreview(
  ctx: CanvasRenderingContext2D,
  m: MonsterBlueprint,
  w: number,
  h: number,
  animState: MonsterAnimState,
  time: number,
): void {
  ctx.clearRect(0, 0, w, h);

  // Subtle isometric pedestal diamond beneath the monster
  const cx = w * 0.5;
  const baseY = h * 0.78;
  const scaleFit = Math.min(w, h) / 100;

  ctx.save();
  const ec = ELEMENT_COLORS[m.element];
  const bg = ctx.createRadialGradient(cx, h * 0.45, 4, cx, h * 0.45, Math.max(w, h) * 0.55);
  bg.addColorStop(0, ec + '26');
  bg.addColorStop(1, 'rgba(9,13,25,0)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.strokeStyle = ec + '88';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx, baseY - 12 * scaleFit);
  ctx.lineTo(cx + 30 * scaleFit, baseY);
  ctx.lineTo(cx, baseY + 12 * scaleFit);
  ctx.lineTo(cx - 30 * scaleFit, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Contact shadow
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 1, safeR(15 * scaleFit), safeR(6.5 * scaleFit), 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(cx, baseY);
  const drawScale = scaleFit * (m.isBoss ? 0.78 : 1.08);
  ctx.scale(drawScale, drawScale);
  drawNonHumanAnatomy(ctx, m, animState, time, false, false);
  ctx.restore();
}

/** Precomputed dim ambient worship eye/rune glow stops (zero per-frame string concat!) */
const WORSHIP_GLOW_INNER: Record<WorshipMonster['archetype'], string> = {
  antler_fiend: 'rgba(147, 197, 253, 0.34)',
  reliquary_beetle: 'rgba(245, 158, 11, 0.36)',
  abyssal_stalker: 'rgba(34, 211, 238, 0.36)',
  obsidian_gargoyle: 'rgba(167, 139, 250, 0.34)',
  spore_myceloid: 'rgba(52, 211, 153, 0.38)',
  serpent_hound: 'rgba(245, 158, 11, 0.38)',
  twin_horn_sentinel: 'rgba(34, 211, 238, 0.42)',
  crystalline_behemoth: 'rgba(192, 132, 252, 0.42)',
};

/**
 * Dedicated zero-allocation renderer for the 8 unique non-human monsters
 * worshipping the Central Plaza monument. Uses crisp cel-shaded 2D isometric
 * ink outlines, multi-stop shading, rim highlights, cached glow sprites (NO
 * shadowBlur, NO createRadialGradient), and continuous breathing/bowing/swaying.
 */
export function drawWorshipMonster(
  ctx: CanvasRenderingContext2D,
  wm: WorshipMonster,
  sx: number,
  sy: number,
  elapsedTime: number,
  skipShadow = false,
): void {
  const s = Math.max(0.75, Math.min(1.25, wm.heightScale));
  const ph = wm.animPhase;
  const p = wm.bodyPalette;
  const glowInner = WORSHIP_GLOW_INNER[wm.archetype];

  // Shared subtle continuous worship motion driven by existing elapsedTime + unique phase
  const breath = Math.sin(elapsedTime * 1.65 + ph);
  const bowWave = Math.sin(elapsedTime * 0.92 + ph * 1.3);
  const deepPulseRaw = Math.max(0, Math.sin(elapsedTime * 0.44 + ph * 0.7));
  const deepBow = deepPulseRaw * deepPulseRaw * deepPulseRaw * deepPulseRaw; // pow(max(0,sin), 4)
  const sway = Math.sin(elapsedTime * 0.8 + ph * 1.9);
  const armTremble = Math.sin(elapsedTime * 5.6 + ph * 2.3) * 0.9;
  const slowLift = Math.sin(elapsedTime * 1.25 + ph) * 2.6;
  const glowPulse = 0.52 + 0.28 * Math.sin(elapsedTime * 2.1 + ph);

  if (!skipShadow) {
    ctx.fillStyle = 'rgba(4, 7, 16, 0.58)';
    ctx.beginPath();
    if (wm.pose === 'prone') {
      ctx.ellipse(sx, sy + 2, 26 * s, 10 * s, 0, 0, Math.PI * 2);
    } else {
      ctx.ellipse(sx, sy + 3, 18 * s, 8.5 * s, 0, 0, Math.PI * 2);
    }
    ctx.fill();
  }

  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale((wm.facingLeft ? -1 : 1) * s, s);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Subtle grounded dim rune aura (cached glow sprite!)
  const prevA = ctx.globalAlpha;
  ctx.globalAlpha = prevA * (0.28 + glowPulse * 0.24);
  drawGlowSprite(ctx, 0, wm.pose === 'prone' ? -6 : -18, wm.pose === 'standing_arms_raised' ? 28 : 22, glowInner);
  ctx.globalAlpha = prevA;

  switch (wm.archetype) {
    // WRM-01 — Hollow Antler-Fiend (kneeling on both knees, swaying, clasped claws)
    case 'antler_fiend': {
      const nod = bowWave * 2.8 + deepBow * 5.5;
      const bodySway = sway * 1.9;
      // Folded kneeling hind shins resting flat on pavement
      ctx.fillStyle = p.shadow;
      ctx.beginPath();
      ctx.roundRect(-14, -7, 17, 7, 3);
      ctx.roundRect(-11, -5, 16, 6, 3);
      ctx.fill();
      ctx.stroke();
      // Gaunt rib-ridged torso leaning forward
      ctx.save();
      ctx.translate(-2 + bodySway * 0.4, -7);
      ctx.rotate(0.26 + nod * 0.02);
      ctx.fillStyle = p.primary;
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.quadraticCurveTo(-9, -15, -2, -24 - breath * 1.0);
      ctx.quadraticCurveTo(8, -22 - breath * 0.8, 9, -10);
      ctx.lineTo(4, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Carved bone ribs highlight
      ctx.strokeStyle = p.highlight;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(-4, -18); ctx.quadraticCurveTo(2, -16, 6, -15);
      ctx.moveTo(-5, -13); ctx.quadraticCurveTo(1, -11, 6, -10);
      ctx.moveTo(-5, -8); ctx.quadraticCurveTo(1, -6.5, 5, -6);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      // Long clawed forelimbs clasped down toward stone
      ctx.fillStyle = p.secondary;
      ctx.beginPath();
      ctx.moveTo(4, -20 - breath * 0.6);
      ctx.lineTo(14, -9 + armTremble * 0.5);
      ctx.lineTo(17, 3);
      ctx.lineTo(12, 4);
      ctx.lineTo(9, -7);
      ctx.lineTo(2, -15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Elongated bowed neck + hollow skull
      ctx.save();
      ctx.translate(2, -24 - breath * 0.9);
      ctx.rotate(0.32 + nod * 0.03);
      ctx.fillStyle = p.primary;
      ctx.beginPath();
      ctx.roundRect(-3.5, -10, 7, 11, 3);
      ctx.fill();
      ctx.stroke();
      // Branching pale bone antlers sweeping back
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(0, -13); ctx.quadraticCurveTo(-8, -26, -18, -28);
      ctx.moveTo(-8, -23); ctx.lineTo(-10, -33);
      ctx.moveTo(1, -13); ctx.quadraticCurveTo(-2, -27, -7, -36);
      ctx.moveTo(-2, -26); ctx.lineTo(5, -33);
      ctx.stroke();
      ctx.strokeStyle = p.highlight;
      ctx.lineWidth = 2.0;
      ctx.stroke();
      // Hollow skull mask facing down toward monument
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.7;
      ctx.fillStyle = p.secondary;
      ctx.beginPath();
      ctx.moveTo(-4, -14); ctx.lineTo(7, -11); ctx.lineTo(11, -5); ctx.lineTo(3, -3); ctx.lineTo(-5, -8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Glowing recessed eye slit
      ctx.fillStyle = wm.accentGlow;
      ctx.beginPath();
      ctx.arc(4.5, -8.5, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.restore();
      break;
    }

    // WRM-02 — Chitin Reliquary Beetle (kneeling broad crimson-bronze armored insectoid)
    case 'reliquary_beetle': {
      const nod = bowWave * 2.1 + deepBow * 4.2;
      const bodySway = sway * 1.4;
      // Folded kneeling rear & mid legs
      ctx.fillStyle = p.shadow;
      ctx.beginPath();
      ctx.ellipse(-8, -3, 10, 4.5, 0, 0, Math.PI * 2);
      ctx.ellipse(2, -2.5, 8, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Hunched praying forelegs pressed forward onto stone
      ctx.fillStyle = p.secondary;
      ctx.beginPath();
      ctx.moveTo(6, -12 + breath * 0.5);
      ctx.lineTo(16, -6 + armTremble * 0.4);
      ctx.lineTo(18, 1);
      ctx.lineTo(12, 2);
      ctx.lineTo(10, -5);
      ctx.lineTo(3, -9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Broad segmented crimson-bronze wing-case abdomen
      ctx.save();
      ctx.translate(-3 + bodySway * 0.35, -13 - breath * 0.7);
      ctx.rotate(0.14 + nod * 0.015);
      ctx.fillStyle = p.primary;
      ctx.beginPath();
      ctx.ellipse(-5, -2, 14, 11 + breath * 0.4, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Bronze carapace highlight band & armor seam
      ctx.fillStyle = p.secondary;
      ctx.beginPath();
      ctx.ellipse(-4, -6, 11, 5.5, -0.25, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = p.highlight;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-13, -7); ctx.lineTo(-10, 5);
      ctx.moveTo(-5, -11); ctx.lineTo(-3, 5);
      ctx.stroke();
      // Reliquary amber rune slit glowing on shell
      ctx.fillStyle = wm.accentGlow;
      ctx.beginPath();
      ctx.ellipse(-4, -3, 2.2, 4.5, -0.2, 0, Math.PI * 2);
      ctx.fill();
      // Bowed armored thorax/head & curved mandibles
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.fillStyle = p.secondary;
      ctx.beginPath();
      ctx.ellipse(9, 1 + nod * 0.35, 8, 6.2, 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = p.highlight;
      ctx.beginPath();
      ctx.moveTo(14, 1 + nod * 0.35);
      ctx.quadraticCurveTo(21, -1 + nod * 0.4, 22, 5 + nod * 0.4);
      ctx.lineTo(15, 4 + nod * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = wm.accentGlow;
      ctx.beginPath();
      ctx.arc(11, -1 + nod * 0.35, 1.8, 0, Math.PI * 2);
      ctx.arc(14, 0.5 + nod * 0.35, 1.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    // WRM-03 — Pale Abyssal Acolyte-Stalker (kneeling spectral-teal eyeless fin-skull)
    case 'abyssal_stalker': {
      const nod = bowWave * 2.5 + deepBow * 5.0;
      const bodySway = sway * 2.2;
      // Folded bony kneeling knees on ground
      ctx.fillStyle = p.shadow;
      ctx.beginPath();
      ctx.roundRect(-12, -7, 16, 7, 3);
      ctx.fill();
      ctx.stroke();
      // Trailing translucent membrane tendrils waving gently behind
      ctx.strokeStyle = p.secondary;
      ctx.lineWidth = 2.6;
      for (let i = 0; i < 3; i++) {
        const wave = Math.sin(elapsedTime * 1.9 + ph + i * 1.4) * 3.5;
        ctx.beginPath();
        ctx.moveTo(-6, -20 + i * 4);
        ctx.quadraticCurveTo(-17, -16 + i * 5 + wave, -22, -4 + i * 3 + wave * 0.5);
        ctx.stroke();
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      // Slender hunched spectral torso
      ctx.save();
      ctx.translate(-1 + bodySway * 0.45, -7);
      ctx.rotate(0.28 + nod * 0.02);
      ctx.fillStyle = p.primary;
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.quadraticCurveTo(-9, -15, -3, -24 - breath * 0.9);
      ctx.quadraticCurveTo(6, -21, 7, -8);
      ctx.lineTo(3, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Jagged dorsal fin-spines along bowed back
      ctx.fillStyle = p.highlight;
      for (let i = 0; i < 3; i++) {
        const fy = -7 - i * 6;
        ctx.beginPath();
        ctx.moveTo(-5, fy);
        ctx.lineTo(-13 + i, fy - 4.5);
        ctx.lineTo(-4, fy - 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      // Slender folded praying forelimbs
      ctx.fillStyle = p.secondary;
      ctx.beginPath();
      ctx.moveTo(4, -18 - breath * 0.4);
      ctx.lineTo(13, -8 + armTremble * 0.4);
      ctx.lineTo(15, 2);
      ctx.lineTo(10, 3);
      ctx.lineTo(8, -7);
      ctx.lineTo(2, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Elongated eyeless split-fin skull bowed toward monument
      ctx.save();
      ctx.translate(2, -24 - breath * 0.8);
      ctx.rotate(0.36 + nod * 0.032);
      ctx.fillStyle = p.highlight;
      ctx.beginPath();
      ctx.moveTo(-3, -12);
      ctx.lineTo(12, -8);
      ctx.lineTo(15, -4);
      ctx.lineTo(6, -3);
      ctx.lineTo(13, 0);
      ctx.lineTo(1, 0);
      ctx.lineTo(-5, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Subtle cyan gill-glow seam (eyeless!)
      ctx.strokeStyle = wm.accentGlow;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -6.5);
      ctx.lineTo(9, -5.2);
      ctx.stroke();
      ctx.restore();
      ctx.restore();
      break;
    }

    // WRM-04 — Obsidian Horned Gargoyle (deeply bowing, heavy broad basalt shoulders, tucked wings)
    case 'obsidian_gargoyle': {
      const nod = 3.2 + bowWave * 2.2 + deepBow * 7.2;
      // Heavy braced legs behind
      ctx.fillStyle = p.shadow;
      ctx.beginPath();
      ctx.roundRect(-16, -12, 10, 12, 3);
      ctx.roundRect(-8, -11, 9, 11, 3);
      ctx.fill();
      ctx.stroke();
      // Muscular knuckles braced far forward on ground
      ctx.fillStyle = p.primary;
      ctx.beginPath();
      ctx.moveTo(3, -19 + nod * 0.35);
      ctx.lineTo(16, -9 + nod * 0.3);
      ctx.lineTo(18, 1);
      ctx.lineTo(10, 2);
      ctx.lineTo(9, -7);
      ctx.lineTo(-1, -13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Broad bowed basalt torso & hunched leathery bat-wings tucked high
      ctx.save();
      ctx.translate(-3, -13 - breath * 0.5);
      ctx.rotate(0.46 + nod * 0.025);
      // Tucked sculpted bat-wing arching above back
      ctx.fillStyle = p.shadow;
      ctx.beginPath();
      ctx.moveTo(-6, -12);
      ctx.quadraticCurveTo(-18, -28 + breath, -25, -13);
      ctx.lineTo(-19, -4);
      ctx.lineTo(-10, -8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = p.highlight;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-8, -13);
      ctx.quadraticCurveTo(-16, -24 + breath, -23, -13);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.9;
      // Broad shoulder hull
      ctx.fillStyle = p.primary;
      ctx.beginPath();
      ctx.ellipse(0, -10, 12, 10 + breath * 0.5, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = p.secondary;
      ctx.beginPath();
      ctx.ellipse(-2, -13, 8, 5, 0.25, Math.PI, Math.PI * 2);
      ctx.fill();
      // Lowered head with swept stone-violet horns
      ctx.save();
      ctx.translate(10, -8);
      ctx.rotate(0.4 + nod * 0.02);
      ctx.fillStyle = p.primary;
      ctx.beginPath();
      ctx.roundRect(-4, -6, 12, 10, 3);
      ctx.fill();
      ctx.stroke();
      // Swept violet horns
      ctx.fillStyle = p.highlight;
      ctx.beginPath();
      ctx.moveTo(0, -5); ctx.quadraticCurveTo(-8, -16, -15, -18); ctx.lineTo(-5, -8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = wm.accentGlow;
      ctx.beginPath();
      ctx.arc(4.8, -1.5, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.restore();
      break;
    }

    // WRM-05 — Spore-Crown Myceloid (deeply bowing bulbous emerald-violet fungal horror)
    case 'spore_myceloid': {
      const nod = 3.0 + bowWave * 2.4 + deepBow * 6.8;
      // Curved root-like lower legs planted on stone
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(-8, -12); ctx.quadraticCurveTo(-13, -5, -15, 1);
      ctx.moveTo(-2, -11); ctx.quadraticCurveTo(-4, -4, -3, 2);
      ctx.moveTo(4, -10); ctx.quadraticCurveTo(11, -5, 15, 1);
      ctx.stroke();
      ctx.strokeStyle = p.primary;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.9;
      // Bulbous bowing fungal stalk bending deep toward monument
      ctx.save();
      ctx.translate(-3, -10);
      ctx.rotate(0.42 + nod * 0.025);
      ctx.fillStyle = p.primary;
      ctx.beginPath();
      ctx.moveTo(-7, 0);
      ctx.quadraticCurveTo(-10, -14, -4, -22 - breath * 0.8);
      ctx.lineTo(5, -20 - breath * 0.8);
      ctx.quadraticCurveTo(9, -11, 5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Wide bioluminescent cap-hood tilted steeply downward in reverence
      ctx.save();
      ctx.translate(2, -22 - breath * 0.8);
      ctx.rotate(0.45 + nod * 0.025);
      ctx.fillStyle = p.secondary;
      ctx.beginPath();
      ctx.ellipse(0, -4, 17, 10 + breath * 0.5, 0, Math.PI, Math.PI * 2);
      ctx.quadraticCurveTo(17, 3, 0, 2);
      ctx.quadraticCurveTo(-17, 3, -17, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Glowing emerald cap spots
      ctx.fillStyle = wm.accentGlow;
      ctx.beginPath();
      ctx.arc(-7, -7, 2.5, 0, Math.PI * 2);
      ctx.arc(2, -10, 3.0, 0, Math.PI * 2);
      ctx.arc(9, -6, 2.0, 0, Math.PI * 2);
      ctx.fill();
      // Hanging bioluminescent filaments swaying beneath cap rim
      ctx.strokeStyle = p.highlight;
      ctx.lineWidth = 1.5;
      for (let i = -2; i <= 2; i++) {
        const fw = Math.sin(elapsedTime * 2.2 + ph + i * 1.1) * 2.4;
        ctx.beginPath();
        ctx.moveTo(i * 5.2, 1);
        ctx.quadraticCurveTo(i * 5.2 + fw, 8, i * 4.5 + fw * 1.2, 13 + (i & 1) * 3);
        ctx.stroke();
      }
      ctx.restore();
      ctx.restore();
      break;
    }

    // WRM-06 — Slithering Bone-Serpent Hound (prone, lying face-down flat on diamond pavement!)
    case 'serpent_hound': {
      // STRICTLY prostrate: belly & snout rest flat against pavement, only dorsal ribs breathe & tail twitches!
      const ribRise = Math.max(0, breath) * 1.6;
      const tailTwitch = Math.sin(elapsedTime * 2.6 + ph) * 3.8;
      // Curled spined tail resting low behind body
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5.4;
      ctx.beginPath();
      ctx.moveTo(-16, -4);
      ctx.quadraticCurveTo(-27, -2 + tailTwitch * 0.5, -24, -10 + tailTwitch * 0.6);
      ctx.stroke();
      ctx.strokeStyle = p.secondary;
      ctx.lineWidth = 2.8;
      ctx.stroke();
      // Prostrate splayed fore & hind paws flat on stone
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.7;
      ctx.fillStyle = p.shadow;
      ctx.beginPath();
      ctx.roundRect(-14, -4, 10, 5, 2.5);
      ctx.roundRect(7, -4, 12, 5, 2.5);
      ctx.fill();
      ctx.stroke();
      // Low elongated multi-ribbed serpentine torso pressed to ground
      ctx.fillStyle = p.primary;
      ctx.beginPath();
      ctx.ellipse(-2, -6 - ribRise * 0.4, 18, 6.5 + ribRise * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Glowing amber dorsal vents pulsing gently with each breath
      ctx.fillStyle = wm.accentGlow;
      ctx.globalAlpha = prevA * (0.55 + glowPulse * 0.45);
      for (let i = -2; i <= 1; i++) {
        ctx.beginPath();
        ctx.ellipse(i * 6.5, -10.5 - ribRise * 0.65, 2.6, 1.8, -0.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = prevA;
      // Pale ash ribcage ridges along flanks
      ctx.strokeStyle = p.highlight;
      ctx.lineWidth = 1.25;
      for (let i = -2; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 6.5, -9.5 - ribRise * 0.5);
        ctx.quadraticCurveTo(i * 6.5 + 2, -5.5, i * 6.5 - 1, -2);
        ctx.stroke();
      }
      // Elongated snout resting flat on ground pointing toward the monument
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.fillStyle = p.secondary;
      ctx.beginPath();
      ctx.moveTo(12, -8 - ribRise * 0.25);
      ctx.lineTo(27, -2.5);
      ctx.lineTo(26, 1.5);
      ctx.lineTo(12, 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Glowing amber slit eye low near pavement
      ctx.fillStyle = wm.accentGlow;
      ctx.beginPath();
      ctx.ellipse(18.5, -3.5, 2.1, 1.1, 0.15, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    // WRM-07 — Void-Touched Twin-Horned Sentinel (standing tall, head lowered, arms raised)
    case 'twin_horn_sentinel': {
      const armWave = slowLift + armTremble * 0.7;
      const headBow = bowWave * 2.2 + deepBow * 4.5;
      // Long lanky midnight-violet legs anchored wide
      ctx.fillStyle = p.shadow;
      ctx.beginPath();
      ctx.roundRect(-8, -22, 6.2, 23, 2.5);
      ctx.roundRect(1.8, -22, 6.2, 23, 2.5);
      ctx.fill();
      ctx.stroke();
      // Tall gaunt torso with glowing cyan chest fissure
      ctx.fillStyle = p.primary;
      ctx.beginPath();
      ctx.moveTo(-9, -20);
      ctx.lineTo(-11, -40 - breath * 1.0);
      ctx.lineTo(11, -40 - breath * 1.0);
      ctx.lineTo(8, -20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Hollow glowing cyan chest fissure
      ctx.fillStyle = wm.accentGlow;
      ctx.globalAlpha = prevA * (0.65 + glowPulse * 0.35);
      ctx.beginPath();
      ctx.moveTo(0, -37 - breath * 0.8);
      ctx.lineTo(3.2, -31 - breath * 0.5);
      ctx.lineTo(0, -24);
      ctx.lineTo(-3.2, -31 - breath * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = prevA;
      // Long articulated clawed arms lifted aloft toward monument peak!
      ctx.fillStyle = p.secondary;
      // Back arm raised
      ctx.beginPath();
      ctx.moveTo(-8, -38 - breath * 0.7);
      ctx.lineTo(-16, -54 + armWave * 0.8);
      ctx.lineTo(-10, -68 + armWave);
      ctx.lineTo(-6, -66 + armWave);
      ctx.lineTo(-11, -53 + armWave * 0.8);
      ctx.lineTo(-4, -36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Front arm raised higher toward monument
      ctx.beginPath();
      ctx.moveTo(8, -38 - breath * 0.7);
      ctx.lineTo(18, -53 - armWave * 0.6);
      ctx.lineTo(15, -70 + armWave * 0.9);
      ctx.lineTo(10, -68 + armWave * 0.9);
      ctx.lineTo(12, -52 - armWave * 0.6);
      ctx.lineTo(4, -36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Bowed head with twin curved crescent horns
      ctx.save();
      ctx.translate(2, -40 - breath * 0.9);
      ctx.rotate(0.42 + headBow * 0.03);
      ctx.fillStyle = p.secondary;
      ctx.beginPath();
      ctx.roundRect(-5.5, -10, 12, 11, 4);
      ctx.fill();
      ctx.stroke();
      // Twin curved crescent horns arching skyward
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(-3, -9); ctx.quadraticCurveTo(-13, -18, -6, -28);
      ctx.moveTo(4, -9); ctx.quadraticCurveTo(14, -18, 7, -28);
      ctx.stroke();
      ctx.strokeStyle = p.highlight;
      ctx.lineWidth = 1.9;
      ctx.stroke();
      ctx.fillStyle = wm.accentGlow;
      ctx.beginPath();
      ctx.arc(3.5, -4, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    // WRM-08 — Runic Crystalline Behemoth-Kin (wide jagged obsidian-silver entity, raised stone arms)
    case 'crystalline_behemoth': {
      const armWave = slowLift * 0.85 + armTremble * 0.6;
      const headBow = bowWave * 1.8 + deepBow * 3.8;
      // Heavy jagged crystal legs
      ctx.fillStyle = p.shadow;
      ctx.beginPath();
      ctx.moveTo(-11, -18); ctx.lineTo(-4, -18); ctx.lineTo(-5, 1); ctx.lineTo(-13, 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(4, -18); ctx.lineTo(12, -18); ctx.lineTo(13, 1); ctx.lineTo(5, 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Wide faceted obsidian-and-silver torso monolith
      ctx.fillStyle = p.primary;
      ctx.beginPath();
      ctx.moveTo(-15, -38 - breath * 0.9);
      ctx.lineTo(0, -45 - breath * 1.0);
      ctx.lineTo(15, -38 - breath * 0.9);
      ctx.lineTo(12, -17);
      ctx.lineTo(-12, -17);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Crisp silver lit facet plate
      ctx.fillStyle = p.secondary;
      ctx.beginPath();
      ctx.moveTo(-15, -38 - breath * 0.9);
      ctx.lineTo(0, -45 - breath * 1.0);
      ctx.lineTo(-2, -17);
      ctx.lineTo(-12, -17);
      ctx.closePath();
      ctx.fill();
      // Glowing violet-silver core seam
      ctx.fillStyle = wm.accentGlow;
      ctx.globalAlpha = prevA * (0.62 + glowPulse * 0.38);
      ctx.beginPath();
      ctx.moveTo(0, -39 - breath * 0.7);
      ctx.lineTo(4.5, -30);
      ctx.lineTo(0, -21);
      ctx.lineTo(-4.5, -30);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = prevA;
      // Asymmetric multi-jointed stone arms raised aloft in reverence
      ctx.fillStyle = p.secondary;
      // Left wide crystal arm
      ctx.beginPath();
      ctx.moveTo(-13, -36 - breath * 0.6);
      ctx.lineTo(-23, -49 + armWave);
      ctx.lineTo(-17, -66 + armWave * 1.1);
      ctx.lineTo(-10, -61 + armWave * 1.0);
      ctx.lineTo(-15, -48 + armWave);
      ctx.lineTo(-8, -33);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Right jagged gauntlet arm lifted higher
      ctx.fillStyle = p.primary;
      ctx.beginPath();
      ctx.moveTo(13, -36 - breath * 0.6);
      ctx.lineTo(24, -48 - armWave * 0.7);
      ctx.lineTo(19, -70 + armWave);
      ctx.lineTo(11, -64 + armWave * 0.9);
      ctx.lineTo(16, -47 - armWave * 0.7);
      ctx.lineTo(8, -33);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Lowered faceted monolith head + orbiting floating crown shards
      ctx.save();
      ctx.translate(1, -43 - breath * 0.9);
      ctx.rotate(0.32 + headBow * 0.025);
      ctx.fillStyle = p.highlight;
      ctx.beginPath();
      ctx.moveTo(0, -11); ctx.lineTo(8, -4); ctx.lineTo(5, 4); ctx.lineTo(-5, 4); ctx.lineTo(-8, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = wm.accentGlow;
      ctx.beginPath();
      ctx.arc(3.5, -2.5, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // Floating obsidian-silver crown shards gently bobbing above lowered head
      for (let i = -1; i <= 1; i++) {
        const syOff = Math.sin(elapsedTime * 2.0 + ph + i * 2.1) * 2.6;
        const sxOff = i * 9.5;
        ctx.fillStyle = i === 0 ? wm.accentGlow : p.highlight;
        ctx.beginPath();
        ctx.moveTo(sxOff, -62 + syOff);
        ctx.lineTo(sxOff + 3.2, -57 + syOff);
        ctx.lineTo(sxOff, -52 + syOff);
        ctx.lineTo(sxOff - 3.2, -57 + syOff);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
  }

  ctx.restore();
}
