// tslint:disable
/* eslint-disable */
/**
 * High-clarity cached offscreen procedural micro-texture generator (128x128).
 * Synthesized once lazily into tiny canvases for crisp 2.5D isometric surface detail
 * with negligible Android/mobile memory footprint.
 */

export type SurfaceTextureKind =
  | 'asphalt'
  | 'concrete'
  | 'brick'
  | 'marble'
  | 'moss'
  | 'metal'
  | 'roof_gravel'
  | 'park_grass'
  | 'parking';

const textureCache = new Map<SurfaceTextureKind, HTMLCanvasElement>();

function makeSeededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildTexture(kind: SurfaceTextureKind): HTMLCanvasElement {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (!g) return c;

  const rnd = makeSeededRand(
    kind.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 23),
  );

  if (kind === 'asphalt' || kind === 'parking') {
    // Fine wet mineral aggregate speckle & micro depth
    const count = kind === 'parking' ? 520 : 680;
    for (let i = 0; i < count; i++) {
      const x = Math.floor(rnd() * size);
      const y = Math.floor(rnd() * size);
      const bright = rnd() > 0.44;
      g.fillStyle = bright
        ? `rgba(196, 218, 250, ${0.03 + rnd() * 0.065})`
        : `rgba(4, 7, 16, ${0.09 + rnd() * 0.16})`;
      g.fillRect(x, y, rnd() > 0.72 ? 2 : 1, 1);
    }
    // Wet neon-ready directional sheen streaks
    g.strokeStyle = 'rgba(148, 205, 255, 0.06)';
    g.lineWidth = 1.2;
    for (let i = 0; i < 8; i++) {
      const sy = rnd() * size;
      g.beginPath();
      g.moveTo(0, sy);
      g.lineTo(size, sy + (rnd() - 0.5) * 8);
      g.stroke();
    }
    // Crisp asphalt hairline fractures
    g.strokeStyle = 'rgba(5, 8, 18, 0.34)';
    g.lineWidth = 1.0;
    g.beginPath();
    g.moveTo(18, 24);
    g.lineTo(36, 36);
    g.lineTo(52, 31);
    g.lineTo(74, 52);
    g.moveTo(86, 94);
    g.lineTo(106, 82);
    g.stroke();
    // Subtle tar repair seam
    if (kind === 'asphalt') {
      g.strokeStyle = 'rgba(8, 12, 22, 0.22)';
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(0, 64);
      g.lineTo(size, 62);
      g.stroke();
    }
  } else if (kind === 'concrete') {
    // Brushed architectural concrete aggregate + expansion seams
    for (let i = 0; i < 420; i++) {
      const x = Math.floor(rnd() * size);
      const y = Math.floor(rnd() * size);
      g.fillStyle =
        rnd() > 0.48
          ? `rgba(226, 234, 248, ${0.04 + rnd() * 0.06})`
          : `rgba(8, 12, 24, ${0.07 + rnd() * 0.11})`;
      g.fillRect(x, y, 1 + Math.floor(rnd() * 2), 1);
    }
    g.strokeStyle = 'rgba(226, 236, 250, 0.07)';
    g.lineWidth = 1;
    for (let y = 0; y < size; y += 16) {
      g.beginPath();
      g.moveTo(0, y + 0.5);
      g.lineTo(size, y + 0.5);
      g.stroke();
    }
    g.strokeStyle = 'rgba(8, 12, 24, 0.24)';
    for (let x = 0; x < size; x += 32) {
      g.beginPath();
      g.moveTo(x + 0.5, 0);
      g.lineTo(x + 0.5, size);
      g.stroke();
    }
  } else if (kind === 'brick') {
    // Crisp weathered masonry & mortar panel courses
    const rowH = 12;
    const brickW = 24;
    for (let r = 0; r < Math.ceil(size / rowH); r++) {
      const y = r * rowH;
      const offset = (r % 2) * (brickW * 0.5);
      g.fillStyle = 'rgba(6, 10, 22, 0.24)';
      g.fillRect(0, y, size, 1);
      for (let x = -brickW; x < size + brickW; x += brickW) {
        const bx = x + offset;
        g.fillStyle =
          rnd() > 0.46
            ? `rgba(235, 245, 255, ${0.025 + rnd() * 0.045})`
            : `rgba(4, 6, 16, ${0.05 + rnd() * 0.09})`;
        g.fillRect(bx + 1, y + 1, brickW - 2, rowH - 2);
        // Subtle top bevel glint per brick
        g.fillStyle = 'rgba(255, 255, 255, 0.03)';
        g.fillRect(bx + 2, y + 1, brickW - 4, 1);
        g.fillStyle = 'rgba(6, 10, 22, 0.18)';
        g.fillRect(bx, y, 1, rowH);
      }
    }
  } else if (kind === 'marble') {
    // Glossy veined luxury plaza stone tiles
    for (let i = 0; i < 8; i++) {
      g.strokeStyle =
        i % 2 === 0
          ? 'rgba(241, 245, 249, 0.16)'
          : 'rgba(192, 132, 252, 0.11)';
      g.lineWidth = 0.8 + rnd() * 1.5;
      g.beginPath();
      let x = rnd() * size;
      let y = 0;
      g.moveTo(x, y);
      while (y < size) {
        x += (rnd() - 0.45) * 20;
        y += 14;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    g.strokeStyle = 'rgba(255,255,255,0.11)';
    g.lineWidth = 1;
    for (let ty = 0; ty < size; ty += 64) {
      for (let tx = 0; tx < size; tx += 64) {
        g.strokeRect(tx + 0.5, ty + 0.5, 63, 63);
      }
    }
  } else if (kind === 'moss' || kind === 'park_grass') {
    // Lush organic turf speckles, clover patches & fine grass blade strokes
    const dotCount = kind === 'park_grass' ? 380 : 320;
    for (let i = 0; i < dotCount; i++) {
      const x = rnd() * size;
      const y = rnd() * size;
      g.fillStyle =
        kind === 'park_grass'
          ? rnd() > 0.38
            ? `rgba(74, 222, 128, ${0.06 + rnd() * 0.11})`
            : `rgba(10, 32, 20, ${0.08 + rnd() * 0.13})`
          : rnd() > 0.44
            ? `rgba(52, 211, 153, ${0.04 + rnd() * 0.09})`
            : `rgba(6, 20, 14, ${0.1 + rnd() * 0.16})`;
      g.beginPath();
      g.arc(x, y, 0.8 + rnd() * 1.8, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle =
      kind === 'park_grass'
        ? 'rgba(134, 239, 172, 0.18)'
        : 'rgba(110, 231, 183, 0.14)';
    g.lineWidth = 1.05;
    for (let i = 0; i < 36; i++) {
      const bx = rnd() * size;
      const by = rnd() * size;
      g.beginPath();
      g.moveTo(bx, by);
      g.lineTo(bx + (rnd() - 0.5) * 4.5, by - 3.5 - rnd() * 3.5);
      g.stroke();
    }
  } else if (kind === 'metal') {
    // Industrial diamond-plate grating & rivet seams
    for (let y = 0; y < size; y += 16) {
      for (let x = 0; x < size; x += 16) {
        g.strokeStyle = 'rgba(203, 213, 225, 0.14)';
        g.lineWidth = 1.25;
        g.beginPath();
        if (((x + y) / 16) % 2 === 0) {
          g.moveTo(x + 3, y + 8);
          g.lineTo(x + 13, y + 8);
        } else {
          g.moveTo(x + 8, y + 3);
          g.lineTo(x + 8, y + 13);
        }
        g.stroke();
        g.fillStyle = 'rgba(8, 12, 24, 0.20)';
        g.fillRect(x, y, 1, size);
      }
      g.fillStyle = 'rgba(255, 255, 255, 0.04)';
      g.fillRect(0, y + 1, size, 1);
    }
  } else if (kind === 'roof_gravel') {
    // Tar & gravel pebble rooftop surface with subtle drainage streaks
    for (let i = 0; i < 520; i++) {
      const x = Math.floor(rnd() * size);
      const y = Math.floor(rnd() * size);
      g.fillStyle =
        rnd() > 0.48
          ? `rgba(210, 220, 238, ${0.045 + rnd() * 0.065})`
          : `rgba(8, 10, 18, ${0.10 + rnd() * 0.15})`;
      g.fillRect(x, y, 1 + (rnd() > 0.65 ? 1 : 0), 1 + (rnd() > 0.65 ? 1 : 0));
    }
    g.fillStyle = 'rgba(15, 23, 42, 0.14)';
    g.fillRect(0, 62, size, 4);
  }

  return c;
}

export function getTextureCanvas(kind: SurfaceTextureKind): HTMLCanvasElement {
  let cached = textureCache.get(kind);
  if (!cached) {
    cached = buildTexture(kind);
    textureCache.set(kind, cached);
  }
  return cached;
}

export function createSurfacePattern(
  ctx: CanvasRenderingContext2D,
  kind: SurfaceTextureKind,
): CanvasPattern | null {
  try {
    return ctx.createPattern(getTextureCanvas(kind), 'repeat');
  } catch {
    return null;
  }
}
