// tslint:disable
/* eslint-disable */
import {getConfig, THEME} from '../constants';
import {
  getViewportZoom,
  getVisibleTileBounds,
  HALF_TH,
  HALF_TW,
  isoDepth,
  TILE_H,
  TILE_W,
  worldToIso,
} from './iso';
import {ROAD_MAX, ROAD_MIN, TILE_NAMES} from './cityMap';
import {getCharacterById, getDefaultSurvivor} from './characterDatabase';
import {getCompanionById, MERCHANT_NPCS, MerchantNpcDef} from './merchantsAndAllies';
import {
  ELEMENT_COLORS,
  ELEMENT_SHORT,
  getMonsterById,
  MonsterElement,
} from './monsterDatabase';
import {drawMonsterEntity, drawWorshipMonster} from './monsterRenderer';
import {drawModularEntity} from './modularRenderer';
import {ANIME_NPCS, AnimeNpcDef} from './npcStory';
import {
  clearGlowCaches,
  drawEllipseGlowSprite,
  drawGlowSprite,
  getCoolVignetteSprite,
  getCutoutMaskSprite,
  getDangerVignetteSprite,
  getMoonlightShaftSprite,
  releaseOffscreenCanvas,
  RenderKind,
  RenderQueue,
} from './perfCache';
import {perfMonitor} from './perfMonitor';
import {RPG_WEAPONS} from './rpgItems';
import {createSurfacePattern, SurfaceTextureKind} from './textures';
import {
  Building,
  Bunker,
  CompanionEntity,
  Pickup,
  PlayerState,
  Prop,
  Puddle,
  SafeHouse,
  SpiritOrbEntity,
  Survivor,
  TileKind,
  TurretUnit,
  WeaponId,
  WorldSim,
  WorshipMonster,
  Zombie,
} from './types';
import {WEAPONS} from './weapons';

/** Pre-baked font strings (zero template literal churn inside hot loops!) */
const FONT_DISPLAY_8 = `bold 8px ${THEME.fontDisplay}`;
const FONT_DISPLAY_9 = `bold 9px ${THEME.fontDisplay}`;
const FONT_DISPLAY_11 = `bold 11px ${THEME.fontDisplay}`;
const FONT_DISPLAY_13 = `bold 13px ${THEME.fontDisplay}`;
const FONT_BODY_8 = `bold 8px ${THEME.fontBody}`;
const FONT_BODY_9 = `bold 9px ${THEME.fontBody}`;
const FONT_BODY_10 = `bold 10px ${THEME.fontBody}`;

/** Precomputed elemental orb glow colors (zero string concat per frame!) */
const ORB_GLOW_INNER: Record<MonsterElement, string> = {
  physical: `${ELEMENT_COLORS.physical}bb`,
  fire: `${ELEMENT_COLORS.fire}bb`,
  ice: `${ELEMENT_COLORS.ice}bb`,
  lightning: `${ELEMENT_COLORS.lightning}bb`,
  poison: `${ELEMENT_COLORS.poison}bb`,
  shadow: `${ELEMENT_COLORS.shadow}bb`,
  light: `${ELEMENT_COLORS.light}bb`,
};
const ORB_GLOW_OUTER: Record<MonsterElement, string> = {
  physical: `${ELEMENT_COLORS.physical}00`,
  fire: `${ELEMENT_COLORS.fire}00`,
  ice: `${ELEMENT_COLORS.ice}00`,
  lightning: `${ELEMENT_COLORS.lightning}00`,
  poison: `${ELEMENT_COLORS.poison}00`,
  shadow: `${ELEMENT_COLORS.shadow}00`,
  light: `${ELEMENT_COLORS.light}00`,
};

/** Cached 2:1 diamond floor sprites keyed by integer `(tileId << 1) | (variant & 1)` */
const tileCache = new Map<number, HTMLCanvasElement>();

/** Bounded LRU full-resolution 1:1 isometric static ground chunk cache (integer keys!) */
interface GroundChunkEntry {
  key: number;
  canvas: HTMLCanvasElement;
  originIsoX: number;
  originIsoY: number;
}
const MAX_GROUND_CHUNKS = 20;
const groundChunkCache = new Map<number, GroundChunkEntry>();
let groundChunkMapRef: Uint8Array | null = null;

/** Bounded LRU full-resolution 1:1 static building sprite cache */
interface BuildingSpriteEntry {
  canvas: HTMLCanvasElement;
  originIsoX: number;
  originIsoY: number;
  topS: {sx: number; sy: number};
  botS: {sx: number; sy: number};
  botW: {sx: number; sy: number};
  rcx: number;
  rcy: number;
}
const MAX_BUILDING_SPRITES = 48;
const buildingSpriteCache = new Map<string, BuildingSpriteEntry>();

/** Bounded LRU full-resolution 1:1 static prop, vehicle & bunker sprite cache */
interface PropSpriteEntry {
  canvas: HTMLCanvasElement;
  /** Draw offset relative to `worldToIso(pr.wx, pr.wy)` anchor */
  offsetX: number;
  offsetY: number;
  /** Optional logical draw size for supersampled cached sprites (defaults to canvas size) */
  drawW?: number;
  drawH?: number;
  /** Optional relative roof center (e.g., for vehicle siren/cross placement) */
  rcx: number;
  rcy: number;
}

const MONUMENT_INSCRIPTION = 'Nightwarden \u2768';
const MONUMENT_TITLE_PREFIX = 'Nightwarden';
const MONUMENT_GOTHIC_FONT =
  "'Cinzel Decorative', 'UnifrakturMaguntia', 'Palatino Linotype', 'Book Antiqua', Georgia, 'Segoe UI Symbol', 'DejaVu Sans', 'Noto Sans Symbols 2', serif";
const MAX_PROP_SPRITES = 64;
const propSpriteCache = new Map<string, PropSpriteEntry>();

// Primitive telemetry counters (zero-allocation cache hit/miss & VRAM est.)
let groundChunkHits = 0;
let groundChunkMisses = 0;
let groundChunkEstBytes = 0;
let buildingSpriteHits = 0;
let buildingSpriteMisses = 0;
let buildingSpriteEstBytes = 0;
let propSpriteHits = 0;
let propSpriteMisses = 0;
let propSpriteEstBytes = 0;
let tileCacheEstBytes = 0;
let lastVisibleChunks = 0;
let lastVisibleBuildings = 0;

/** Cached dynamic lightmap, screen background gradient & full-res flashlight cone sprites */
let cachedLightCanvas: HTMLCanvasElement | null = null;
let cachedBgGrad: {ctx: CanvasRenderingContext2D; h: number; grad: CanvasGradient} | null = null;
let cachedLightCone: {canvas: HTMLCanvasElement; halfAng: number; size: number} | null = null;
let cachedCutoutCone: {canvas: HTMLCanvasElement; halfAng: number; size: number} | null = null;

/** Camera delta tracking for spare-budget ground chunk prefetch */
let prevCamIsoX = 0;
let prevCamIsoY = 0;
let hasPrevCam = false;

const patternCache = new WeakMap<
  CanvasRenderingContext2D,
  Partial<Record<SurfaceTextureKind, CanvasPattern | null>>
>();

/** Zero-allocation frame-stamped structures */
const renderQueue = new RenderQueue();
const seenBuildingStamp = new Map<string, number>();
let renderFrameStamp = 0;

/** Client-side delayed damage-lag ghost HP tracking with in-place stamp pruning */
const zombieHpLagMap = new Map<number, number>();
const zombieHpSeenStamp = new Map<number, number>();
let lagPruneStamp = 0;

/** Smoothly interpolated building opacity for dynamic occlusion fade (0.36..1.0) */
const buildingAlphaMap = new Map<string, number>();
let lastRenderClock = 0;
let lastFrameTime = 0;

/** Sidewalk elevation skirt height in iso screen pixels */
const CURB_H = 6;
const INK = '#090c14';

/** Pre-resolved tile indices (zero indexOf inside render loops!) */
const ROAD_CROSS_ID = TILE_NAMES.indexOf('road_cross');

const ELEVATED_TILES = new Set<number>([
  TILE_NAMES.indexOf('sidewalk'),
  TILE_NAMES.indexOf('courtyard'),
  TILE_NAMES.indexOf('marble'),
  TILE_NAMES.indexOf('concrete'),
  TILE_NAMES.indexOf('platform'),
  TILE_NAMES.indexOf('helipad'),
]);

const ROAD_TILES = new Set<number>([
  TILE_NAMES.indexOf('road_ns'),
  TILE_NAMES.indexOf('road_ew'),
  TILE_NAMES.indexOf('road_cross'),
  TILE_NAMES.indexOf('asphalt'),
  TILE_NAMES.indexOf('rail'),
]);

/** Reusable scratch lists (eliminates per-frame array allocations) */
const visibleLitProps: Prop[] = [];
const visiblePuddles: Puddle[] = [];

/** Read-only telemetry getter for Performance Monitor (zero allocations) */
export function getIsoCacheStats(): {
  groundChunks: number;
  groundMax: number;
  groundHits: number;
  groundMisses: number;
  groundEstBytes: number;
  buildingSprites: number;
  buildingMax: number;
  buildingHits: number;
  buildingMisses: number;
  buildingEstBytes: number;
  propSprites: number;
  propMax: number;
  propHits: number;
  propMisses: number;
  propEstBytes: number;
  tileCacheEstBytes: number;
  visibleChunks: number;
  visibleBuildings: number;
} {
  return {
    groundChunks: groundChunkCache.size,
    groundMax: MAX_GROUND_CHUNKS,
    groundHits: groundChunkHits,
    groundMisses: groundChunkMisses,
    groundEstBytes: groundChunkEstBytes,
    buildingSprites: buildingSpriteCache.size,
    buildingMax: MAX_BUILDING_SPRITES,
    buildingHits: buildingSpriteHits,
    buildingMisses: buildingSpriteMisses,
    buildingEstBytes: buildingSpriteEstBytes,
    propSprites: propSpriteCache.size,
    propMax: MAX_PROP_SPRITES,
    propHits: propSpriteHits,
    propMisses: propSpriteMisses,
    propEstBytes: propSpriteEstBytes,
    tileCacheEstBytes,
    visibleChunks: lastVisibleChunks,
    visibleBuildings: lastVisibleBuildings,
  };
}

export function resetIsoCacheCounters(): void {
  groundChunkHits = 0;
  groundChunkMisses = 0;
  buildingSpriteHits = 0;
  buildingSpriteMisses = 0;
  propSpriteHits = 0;
  propSpriteMisses = 0;
}

/** Cleanly release all cached offscreen WebView canvases on unmount or reset */
export function clearRendererCaches(): void {
  groundChunkCache.forEach((entry) => releaseOffscreenCanvas(entry.canvas));
  groundChunkCache.clear();
  groundChunkEstBytes = 0;
  groundChunkMapRef = null;
  buildingSpriteCache.forEach((entry) => releaseOffscreenCanvas(entry.canvas));
  buildingSpriteCache.clear();
  buildingSpriteEstBytes = 0;
  propSpriteCache.forEach((entry) => releaseOffscreenCanvas(entry.canvas));
  propSpriteCache.clear();
  propSpriteEstBytes = 0;
  tileCache.forEach((c) => releaseOffscreenCanvas(c));
  tileCache.clear();
  tileCacheEstBytes = 0;
  zombieHpLagMap.clear();
  zombieHpSeenStamp.clear();
  buildingAlphaMap.clear();
  seenBuildingStamp.clear();
  visibleLitProps.length = 0;
  visiblePuddles.length = 0;
  releaseOffscreenCanvas(cachedLightCanvas);
  cachedLightCanvas = null;
  cachedBgGrad = null;
  releaseOffscreenCanvas(cachedLightCone?.canvas);
  cachedLightCone = null;
  releaseOffscreenCanvas(cachedCutoutCone?.canvas);
  cachedCutoutCone = null;
  hasPrevCam = false;
  lastRenderClock = 0;
  lastFrameTime = 0;
  lagPruneStamp = 0;
  renderFrameStamp = 0;
  lastVisibleChunks = 0;
  lastVisibleBuildings = 0;
  clearGlowCaches();
}

function getPattern(
  ctx: CanvasRenderingContext2D,
  kind: SurfaceTextureKind,
): CanvasPattern | null {
  let bucket = patternCache.get(ctx);
  if (!bucket) {
    bucket = {};
    patternCache.set(ctx, bucket);
  }
  if (!(kind in bucket)) {
    bucket[kind] = createSurfacePattern(ctx, kind);
  }
  return bucket[kind] ?? null;
}

function shadeHex(hex: string, factor: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const num = parseInt(m[1], 16);
  const r = Math.min(255, Math.max(0, Math.round(((num >> 16) & 255) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((num >> 8) & 255) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((num & 255) * factor)));
  return `rgb(${r},${g},${b})`;
}

/**
 * Draws crisp neon bloom text WITHOUT expensive Android WebView `ctx.shadowBlur`!
 * Exact same bright legible neon halo at 10x the GPU speed.
 */
function drawNeonText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  font: string,
  haloWidth = 3.5,
): void {
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.globalAlpha = 0.28;
  ctx.strokeStyle = color;
  ctx.lineWidth = haloWidth * 2;
  ctx.lineJoin = 'round';
  ctx.strokeText(text, x, y);
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = haloWidth * 0.9;
  ctx.strokeText(text, x, y);
  ctx.globalAlpha = 1;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

/**
 * Full-resolution cached warm-white conical flashlight beam + soft origin radial halo.
 * Drawn once at native beam resolution and stamped via translate/rotate/drawImage.
 */
function getCachedLightCone(halfAng: number): HTMLCanvasElement {
  const targetSize = Math.max(256, Math.min(512, Math.ceil(getConfig('flashlightRange'))));
  if (
    cachedLightCone &&
    cachedLightCone.size === targetSize &&
    Math.abs(cachedLightCone.halfAng - halfAng) < 0.002
  ) {
    return cachedLightCone.canvas;
  }
  releaseOffscreenCanvas(cachedLightCone?.canvas);
  const c = document.createElement('canvas');
  c.width = targetSize;
  c.height = targetSize * 2;
  const g = c.getContext('2d');
  if (g) {
    const cy = targetSize;
    // Conical warm-white beam
    const grad = g.createRadialGradient(0, cy, 4, 0, cy, targetSize);
    grad.addColorStop(0, 'rgba(255, 245, 214, 0.24)');
    grad.addColorStop(0.65, 'rgba(255, 232, 180, 0.10)');
    grad.addColorStop(1, 'rgba(255, 225, 160, 0)');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(0, cy);
    g.arc(0, cy, targetSize, -halfAng, halfAng);
    g.closePath();
    g.fill();
  }
  cachedLightCone = {canvas: c, halfAng, size: targetSize};
  return c;
}

/**
 * Full-resolution cached `destination-out` lightmap cone cutout mask.
 * Eliminates per-frame `lctx.save() / arc() / clip() / restore()`!
 */
function getCachedCutoutCone(halfAng: number): HTMLCanvasElement {
  const targetSize = 256;
  if (
    cachedCutoutCone &&
    cachedCutoutCone.size === targetSize &&
    Math.abs(cachedCutoutCone.halfAng - halfAng) < 0.002
  ) {
    return cachedCutoutCone.canvas;
  }
  releaseOffscreenCanvas(cachedCutoutCone?.canvas);
  const c = document.createElement('canvas');
  c.width = targetSize;
  c.height = targetSize * 2;
  const g = c.getContext('2d');
  if (g) {
    const cy = targetSize;
    const grad = g.createRadialGradient(0, cy, targetSize * 0.08, 0, cy, targetSize);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(0.62, 'rgba(0,0,0,0.88)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(0, cy);
    g.arc(0, cy, targetSize, -halfAng, halfAng);
    g.closePath();
    g.fill();
  }
  cachedCutoutCone = {canvas: c, halfAng, size: targetSize};
  return c;
}

function createDiamondTile(kind: TileKind, variant: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = TILE_W + 4;
  c.height = TILE_H + 4;
  const g = c.getContext('2d');
  if (!g) return c;

  const cx = (TILE_W + 4) * 0.5;
  const cy = (TILE_H + 4) * 0.5;

  const traceDiamond = (pad = 0) => {
    g.beginPath();
    g.moveTo(cx, cy - HALF_TH + pad);
    g.lineTo(cx + HALF_TW - pad * 2, cy);
    g.lineTo(cx, cy + HALF_TH - pad);
    g.lineTo(cx - HALF_TW + pad * 2, cy);
    g.closePath();
  };

  let base = '#222a3d';
  let stroke = 'rgba(130, 155, 205, 0.14)';
  let tex: SurfaceTextureKind | null = 'asphalt';

  switch (kind) {
    case 'asphalt':
      base = variant % 2 === 0 ? '#202638' : '#1b2131';
      stroke = 'rgba(120, 145, 195, 0.10)';
      tex = 'asphalt';
      break;
    case 'road_ns':
    case 'road_ew':
    case 'road_cross':
      base = variant % 2 === 0 ? '#1d2436' : '#191f2f';
      stroke = 'rgba(148, 163, 184, 0.08)';
      tex = 'asphalt';
      break;
    case 'sidewalk':
      base = variant % 2 === 0 ? '#424c66' : '#3a445d';
      stroke = 'rgba(12, 16, 28, 0.56)';
      tex = 'concrete';
      break;
    case 'grass':
      base = variant % 2 === 0 ? '#233f30' : '#284736';
      stroke = 'rgba(10, 24, 16, 0.34)';
      tex = 'moss';
      break;
    case 'moss':
      base = variant % 2 === 0 ? '#1c3529' : '#223f30';
      stroke = 'rgba(8, 22, 14, 0.38)';
      tex = 'moss';
      break;
    case 'marble':
      base = variant % 2 === 0 ? '#4c4864' : '#433f59';
      stroke = 'rgba(216, 206, 245, 0.24)';
      tex = 'marble';
      break;
    case 'rail':
      base = '#241c2c';
      stroke = 'rgba(120, 60, 70, 0.36)';
      tex = 'metal';
      break;
    case 'platform':
      base = variant % 2 === 0 ? '#3a3248' : '#31293f';
      stroke = 'rgba(180, 160, 210, 0.20)';
      tex = 'concrete';
      break;
    case 'courtyard':
      base = variant % 2 === 0 ? '#404a63' : '#374058';
      stroke = 'rgba(16, 22, 36, 0.44)';
      tex = 'concrete';
      break;
    case 'concrete':
      base = variant % 2 === 0 ? '#3f4759' : '#373e4e';
      stroke = 'rgba(16, 20, 30, 0.44)';
      tex = 'metal';
      break;
    case 'dirt':
      base = variant % 2 === 0 ? '#3b3025' : '#32281f';
      stroke = 'rgba(14, 10, 8, 0.34)';
      tex = 'roof_gravel';
      break;
    case 'bio_floor':
      base = variant % 2 === 0 ? '#2b244e' : '#231c42';
      stroke = 'rgba(167, 139, 250, 0.34)';
      tex = 'metal';
      break;
    case 'helipad':
      base = '#363f35';
      stroke = 'rgba(163, 230, 53, 0.28)';
      tex = 'concrete';
      break;
    case 'parking':
      base = variant % 2 === 0 ? '#23293a' : '#1e2433';
      stroke = 'rgba(148, 163, 184, 0.14)';
      tex = 'parking';
      break;
    case 'park_grass':
      base = variant % 2 === 0 ? '#234a35' : '#29543d';
      stroke = 'rgba(10, 26, 16, 0.28)';
      tex = 'park_grass';
      break;
  }

  traceDiamond(0);
  g.fillStyle = base;
  g.fill();

  g.save();
  traceDiamond(0);
  g.clip();

  if (tex) {
    const pat = createSurfacePattern(g, tex);
    if (pat) {
      g.fillStyle = pat;
      g.fillRect(0, 0, c.width, c.height);
    }
  }

  const bevel = g.createLinearGradient(cx - HALF_TW, cy - HALF_TH, cx + HALF_TW, cy + HALF_TH);
  bevel.addColorStop(0, 'rgba(220,235,255,0.09)');
  bevel.addColorStop(0.5, 'rgba(255,255,255,0)');
  bevel.addColorStop(1, 'rgba(4,7,18,0.22)');
  g.fillStyle = bevel;
  g.fillRect(0, 0, c.width, c.height);

  if (kind === 'asphalt' || kind === 'road_ns' || kind === 'road_ew' || kind === 'road_cross') {
    const wetGrad = g.createLinearGradient(cx - 28, cy - 10, cx + 28, cy + 12);
    wetGrad.addColorStop(0, 'rgba(56,189,248,0)');
    wetGrad.addColorStop(0.45, variant % 2 === 0 ? 'rgba(56,189,248,0.08)' : 'rgba(192,132,252,0.06)');
    wetGrad.addColorStop(1, 'rgba(56,189,248,0)');
    g.fillStyle = wetGrad;
    g.fillRect(0, 0, c.width, c.height);
  }

  let s = (variant * 917 + kind.length * 131) >>> 0;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  if (kind === 'asphalt' || kind === 'road_ns' || kind === 'road_ew' || kind === 'road_cross') {
    if (variant % 2 === 1) {
      g.strokeStyle = 'rgba(6, 8, 16, 0.56)';
      g.lineWidth = 1.25;
      g.beginPath();
      g.moveTo(cx - 19, cy - 3);
      g.lineTo(cx - 6, cy + 4);
      g.lineTo(cx + 8, cy + 1);
      g.lineTo(cx + 18, cy + 7);
      g.stroke();
      g.fillStyle = 'rgba(52, 211, 153, 0.30)';
      g.fillRect(cx - 7, cy + 3, 4, 2);
    }
  }

  if (kind === 'sidewalk' || kind === 'courtyard' || kind === 'marble') {
    g.strokeStyle = 'rgba(10, 14, 26, 0.42)';
    g.lineWidth = 1.1;
    g.beginPath();
    g.moveTo(cx - HALF_TW * 0.5, cy - HALF_TH * 0.5);
    g.lineTo(cx + HALF_TW * 0.5, cy + HALF_TH * 0.5);
    g.moveTo(cx + HALF_TW * 0.5, cy - HALF_TH * 0.5);
    g.lineTo(cx - HALF_TW * 0.5, cy + HALF_TH * 0.5);
    g.stroke();

    g.strokeStyle = kind === 'marble' ? 'rgba(241, 245, 249, 0.28)' : 'rgba(210, 226, 255, 0.20)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(cx - HALF_TW + 2, cy);
    g.lineTo(cx, cy - HALF_TH + 1);
    g.lineTo(cx + HALF_TW - 2, cy);
    g.stroke();

    if (kind === 'sidewalk' && variant % 2 === 1) {
      g.fillStyle = 'rgba(52, 211, 153, 0.24)';
      g.fillRect(cx + 10, cy + 6, 7, 2.5);
      g.fillRect(cx - 16, cy - 4, 5, 2);
    }
  }

  if (kind === 'road_ns') {
    g.strokeStyle = 'rgba(250, 204, 21, 0.58)';
    g.lineWidth = 2.8;
    g.beginPath();
    g.moveTo(cx - HALF_TW * 0.42, cy - HALF_TH * 0.42);
    g.lineTo(cx - HALF_TW * 0.08, cy - HALF_TH * 0.08);
    g.moveTo(cx + HALF_TW * 0.14, cy + HALF_TH * 0.14);
    g.lineTo(cx + HALF_TW * 0.46, cy + HALF_TH * 0.46);
    g.stroke();
  } else if (kind === 'road_ew') {
    g.strokeStyle = 'rgba(250, 204, 21, 0.58)';
    g.lineWidth = 2.8;
    g.beginPath();
    g.moveTo(cx + HALF_TW * 0.42, cy - HALF_TH * 0.42);
    g.lineTo(cx + HALF_TW * 0.08, cy - HALF_TH * 0.08);
    g.moveTo(cx - HALF_TW * 0.14, cy + HALF_TH * 0.14);
    g.lineTo(cx - HALF_TW * 0.46, cy + HALF_TH * 0.46);
    g.stroke();
  } else if (kind === 'road_cross') {
    g.strokeStyle = 'rgba(226, 232, 240, 0.10)';
    g.lineWidth = 1.6;
    traceDiamond(6);
    g.stroke();
  } else if (kind === 'rail') {
    g.strokeStyle = '#4f3829';
    g.lineWidth = 3.6;
    for (let i = -2; i <= 2; i++) {
      const ox = i * 10;
      const oy = -i * 5;
      g.beginPath();
      g.moveTo(cx + ox - 9, cy + oy - 4.5);
      g.lineTo(cx + ox + 9, cy + oy + 4.5);
      g.stroke();
    }
    g.strokeStyle = '#cbd5e1';
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(cx - HALF_TW * 0.58 - 6, cy + HALF_TH * 0.58 - 3);
    g.lineTo(cx + HALF_TW * 0.58 - 6, cy - HALF_TH * 0.58 - 3);
    g.moveTo(cx - HALF_TW * 0.58 + 6, cy + HALF_TH * 0.58 + 3);
    g.lineTo(cx + HALF_TW * 0.58 + 6, cy - HALF_TH * 0.58 + 3);
    g.stroke();
  } else if (kind === 'bio_floor') {
    g.strokeStyle = 'rgba(34, 211, 238, 0.34)';
    g.lineWidth = 1.3;
    g.beginPath();
    g.moveTo(cx - 20, cy);
    g.lineTo(cx + 20, cy);
    g.moveTo(cx, cy - 10);
    g.lineTo(cx, cy + 10);
    g.stroke();
    g.fillStyle = 'rgba(167, 139, 250, 0.25)';
    g.beginPath();
    g.arc(cx, cy, 3, 0, Math.PI * 2);
    g.fill();
  } else if (kind === 'grass' || kind === 'moss') {
    g.fillStyle = kind === 'moss' ? 'rgba(52,211,153,0.22)' : 'rgba(74,222,128,0.24)';
    for (let i = 0; i < 8; i++) {
      const gx = cx + (rnd() - 0.5) * 52;
      const gy = cy + (rnd() - 0.5) * 22;
      g.fillRect(gx, gy, 1.8, 4);
    }
  } else if (kind === 'helipad') {
    g.strokeStyle = 'rgba(250, 204, 21, 0.52)';
    g.lineWidth = 2.2;
    traceDiamond(8);
    g.stroke();
  } else if (kind === 'parking') {
    g.strokeStyle = 'rgba(241, 245, 249, 0.42)';
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(cx - HALF_TW * 0.45, cy - HALF_TH * 0.45);
    g.lineTo(cx + HALF_TW * 0.45, cy + HALF_TH * 0.45);
    g.stroke();
    g.strokeStyle = 'rgba(251, 191, 36, 0.26)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(cx + HALF_TW * 0.35, cy - HALF_TH * 0.35);
    g.lineTo(cx + HALF_TW * 0.55, cy - HALF_TH * 0.15);
    g.stroke();
  } else if (kind === 'park_grass') {
    g.fillStyle = 'rgba(110, 231, 183, 0.28)';
    for (let i = 0; i < 10; i++) {
      const gx = cx + (rnd() - 0.5) * 56;
      const gy = cy + (rnd() - 0.5) * 24;
      g.fillRect(gx, gy, 1.8, 4.5);
    }
  }

  g.restore();

  traceDiamond(0);
  g.strokeStyle = stroke;
  g.lineWidth = 1;
  g.stroke();
  return c;
}

function getCachedTile(tileId: number, variant: number): HTMLCanvasElement {
  const v = variant & 1;
  const key = (tileId << 1) | v;
  let cached = tileCache.get(key);
  if (!cached) {
    const kind = TILE_NAMES[tileId] ?? 'asphalt';
    cached = createDiamondTile(kind, v);
    tileCache.set(key, cached);
    tileCacheEstBytes += cached.width * cached.height * 4;
  }
  return cached;
}

function drawCrosswalkStripes(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  axis: 'ns' | 'ew',
): void {
  const stripes = 5;
  ctx.fillStyle = 'rgba(226, 232, 240, 0.62)';
  ctx.beginPath();
  for (let i = 0; i < stripes; i++) {
    const t0 = 0.1 + i * 0.18;
    const t1 = t0 + 0.09;
    let p0;
    let p1;
    let p2;
    let p3;
    if (axis === 'ns') {
      p0 = worldToIso(wx + t0, wy + 0.14);
      p1 = worldToIso(wx + t1, wy + 0.14);
      p2 = worldToIso(wx + t1, wy + 0.86);
      p3 = worldToIso(wx + t0, wy + 0.86);
    } else {
      p0 = worldToIso(wx + 0.14, wy + t0);
      p1 = worldToIso(wx + 0.86, wy + t0);
      p2 = worldToIso(wx + 0.86, wy + t1);
      p3 = worldToIso(wx + 0.14, wy + t1);
    }
    ctx.moveTo(p0.sx, p0.sy);
    ctx.lineTo(p1.sx, p1.sy);
    ctx.lineTo(p2.sx, p2.sy);
    ctx.lineTo(p3.sx, p3.sy);
    ctx.closePath();
  }
  ctx.fill();
}

/**
 * Full-resolution 1:1 isometric static ground chunk canvas (LRU bounded to 20 chunks).
 * Integer keyed `(cy << 8) | cx` — ZERO string allocations per frame!
 */
function getGroundChunkSprite(sim: WorldSim, cx: number, cy: number): GroundChunkEntry {
  const map = sim.map;
  if (groundChunkMapRef !== map.tiles) {
    groundChunkCache.forEach((entry) => releaseOffscreenCanvas(entry.canvas));
    groundChunkCache.clear();
    groundChunkEstBytes = 0;
    buildingSpriteCache.forEach((entry) => releaseOffscreenCanvas(entry.canvas));
    buildingSpriteCache.clear();
    buildingSpriteEstBytes = 0;
    propSpriteCache.forEach((entry) => releaseOffscreenCanvas(entry.canvas));
    propSpriteCache.clear();
    propSpriteEstBytes = 0;
    buildingAlphaMap.clear();
    seenBuildingStamp.clear();
    zombieHpLagMap.clear();
    zombieHpSeenStamp.clear();
    hasPrevCam = false;
    lastRenderClock = 0;
    lastFrameTime = 0;
    groundChunkMapRef = map.tiles;
  }

  const key = (cy << 8) | cx;
  const hit = groundChunkCache.get(key);
  if (hit) {
    groundChunkHits++;
    groundChunkCache.delete(key);
    groundChunkCache.set(key, hit);
    return hit;
  }

  groundChunkMisses++;
  while (groundChunkCache.size >= MAX_GROUND_CHUNKS) {
    const oldest = groundChunkCache.keys().next().value;
    if (oldest === undefined) break;
    const oldEntry = groundChunkCache.get(oldest);
    if (oldEntry) {
      groundChunkEstBytes = Math.max(
        0,
        groundChunkEstBytes - oldEntry.canvas.width * oldEntry.canvas.height * 4,
      );
      releaseOffscreenCanvas(oldEntry.canvas);
    }
    groundChunkCache.delete(oldest);
  }

  const chunkSize = map.chunkSize;
  const x0 = cx * chunkSize;
  const y0 = cy * chunkSize;
  const x1 = Math.min(map.cols - 1, x0 + chunkSize - 1);
  const y1 = Math.min(map.rows - 1, y0 + chunkSize - 1);

  const pN = worldToIso(x0, y0);
  const pE = worldToIso(x1 + 1, y0);
  const pW = worldToIso(x0, y1 + 1);
  const pS = worldToIso(x1 + 1, y1 + 1);

  const originIsoX = Math.floor(Math.min(pN.sx, pE.sx, pW.sx, pS.sx) - 4);
  const originIsoY = Math.floor(Math.min(pN.sy, pE.sy, pW.sy, pS.sy) - CURB_H - 4);
  const width = Math.max(1, Math.ceil(Math.max(pN.sx, pE.sx, pW.sx, pS.sx) - originIsoX + 4));
  const height = Math.max(1, Math.ceil(Math.max(pN.sy, pE.sy, pW.sy, pS.sy) - originIsoY + 4));

  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const g = c.getContext('2d');
  if (g) {
    g.imageSmoothingEnabled = true;
    g.translate(-originIsoX, -originIsoY);
    const cols = map.cols;
    const rows = map.rows;
    const tiles = map.tiles;
    const tileVariants = map.tileVariants;
    const distSize = map.distSize;

    for (let wy = y0; wy <= y1; wy++) {
      for (let wx = x0; wx <= x1; wx++) {
        const idx = wy * cols + wx;
        const tid = tiles[idx];
        const tileImg = getCachedTile(tid, tileVariants[idx]);
        const px = (wx - wy) * HALF_TW;
        const py = (wx + wy + 1) * HALF_TH;
        const isElev = ELEVATED_TILES.has(tid);
        const yLift = isElev ? CURB_H : 0;

        if (isElev) {
          const hasSouthRoad = wy + 1 < rows && ROAD_TILES.has(tiles[(wy + 1) * cols + wx]);
          const hasEastRoad = wx + 1 < cols && ROAD_TILES.has(tiles[wy * cols + (wx + 1)]);
          if (hasSouthRoad) {
            g.fillStyle = '#252e42';
            g.beginPath();
            g.moveTo(px - HALF_TW, py - yLift);
            g.lineTo(px, py + HALF_TH - yLift);
            g.lineTo(px, py + HALF_TH);
            g.lineTo(px - HALF_TW, py);
            g.closePath();
            g.fill();
          }
          if (hasEastRoad) {
            g.fillStyle = '#333e5a';
            g.beginPath();
            g.moveTo(px, py + HALF_TH - yLift);
            g.lineTo(px + HALF_TW, py - yLift);
            g.lineTo(px + HALF_TW, py);
            g.lineTo(px, py + HALF_TH);
            g.closePath();
            g.fill();
          }
        }

        g.drawImage(
          tileImg,
          Math.round(px - HALF_TW - 2),
          Math.round(py - HALF_TH - 2 - yLift),
        );

        if (tid === ROAD_CROSS_ID) {
          const lx = wx % distSize;
          const ly = wy % distSize;
          if ((ly === ROAD_MIN || ly === ROAD_MAX) && lx >= ROAD_MIN + 1 && lx <= ROAD_MAX - 1) {
            drawCrosswalkStripes(g, wx, wy, 'ns');
          } else if ((lx === ROAD_MIN || lx === ROAD_MAX) && ly >= ROAD_MIN + 1 && ly <= ROAD_MAX - 1) {
            drawCrosswalkStripes(g, wx, wy, 'ew');
          }
        }
      }
    }
  }

  const entry: GroundChunkEntry = {key, canvas: c, originIsoX, originIsoY};
  groundChunkCache.set(key, entry);
  groundChunkEstBytes += c.width * c.height * 4;
  return entry;
}

/** LRU lookup/insert helper for static prop/vehicle/bunker offscreen sprites */
function getOrBuildPropSprite(
  key: string,
  width: number,
  height: number,
  offsetX: number,
  offsetY: number,
  paint: (g: CanvasRenderingContext2D) => {rcx: number; rcy: number} | void,
  pixelScale = 1,
): PropSpriteEntry {
  const hit = propSpriteCache.get(key);
  if (hit) {
    propSpriteHits++;
    propSpriteCache.delete(key);
    propSpriteCache.set(key, hit);
    return hit;
  }

  propSpriteMisses++;
  while (propSpriteCache.size >= MAX_PROP_SPRITES) {
    const oldest = propSpriteCache.keys().next().value;
    if (oldest === undefined) break;
    const oldEntry = propSpriteCache.get(oldest);
    if (oldEntry) {
      propSpriteEstBytes = Math.max(
        0,
        propSpriteEstBytes - oldEntry.canvas.width * oldEntry.canvas.height * 4,
      );
      releaseOffscreenCanvas(oldEntry.canvas);
    }
    propSpriteCache.delete(oldest);
  }

  const drawW = Math.max(1, Math.ceil(width));
  const drawH = Math.max(1, Math.ceil(height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(drawW * pixelScale));
  c.height = Math.max(1, Math.ceil(drawH * pixelScale));
  const g = c.getContext('2d');
  let rcx = 0;
  let rcy = 0;
  if (g) {
    g.imageSmoothingEnabled = true;
    if ('imageSmoothingQuality' in g) g.imageSmoothingQuality = 'high';
    if (pixelScale !== 1) g.scale(pixelScale, pixelScale);
    g.translate(-offsetX, -offsetY);
    const meta = paint(g);
    if (meta) {
      rcx = meta.rcx;
      rcy = meta.rcy;
    }
  }

  const entry: PropSpriteEntry = {
    canvas: c,
    offsetX,
    offsetY,
    drawW: pixelScale !== 1 ? drawW : undefined,
    drawH: pixelScale !== 1 ? drawH : undefined,
    rcx,
    rcy,
  };
  propSpriteCache.set(key, entry);
  propSpriteEstBytes += c.width * c.height * 4;
  return entry;
}

/**
 * 2x-supersampled cached noble 2D isometric stone monument statue with
 * a carved Gothic front upper pedestal inscription plaque: "Nightwarden ❨".
 * Baked once into the bounded LRU propSpriteCache for razor-sharp edges at
 * 0.55x-1.45x zoom with zero per-frame shadowBlur or gradient churn.
 */
function getMonumentStatueSprite(): PropSpriteEntry {
  return getOrBuildPropSprite(
    'monument_statue_nightwarden_v2',
    244,
    270,
    -122,
    -218,
    (g) => {
      // 1. Subtle ground ambient occlusion shadow directly beneath the wide stone step
      g.fillStyle = 'rgba(4, 7, 16, 0.44)';
      g.beginPath();
      g.moveTo(0, -37);
      g.lineTo(74, 0);
      g.lineTo(0, 39);
      g.lineTo(-74, 0);
      g.closePath();
      g.fill();

      // 2. Stepped Granite Foundation Plinth (Step 1 — matches solid collision footprint)
      const step1 = drawIsoBox(
        g,
        -0.66,
        -0.66,
        1.32,
        1.32,
        11,
        '#5a677e',
        '#2b3345',
        '#3f4a61',
        INK,
        0,
        'concrete',
      );
      // Weathered moss tufts hugging base step crevices
      g.fillStyle = 'rgba(52, 211, 153, 0.22)';
      g.fillRect(-38, 12, 9, 3);
      g.fillRect(-20, 21, 12, 3);
      g.fillRect(14, 18, 10, 3);
      g.fillRect(36, 8, 7, 2.5);
      // Soft top-front bevel edge on Step 1
      g.strokeStyle = 'rgba(203, 213, 225, 0.34)';
      g.lineWidth = 1.1;
      g.beginPath();
      g.moveTo(step1.topW.sx, step1.topW.sy);
      g.lineTo(step1.topS.sx, step1.topS.sy);
      g.lineTo(step1.topE.sx, step1.topE.sy);
      g.stroke();

      // 3. Recessed Stone Plinth (Step 2)
      const step2 = drawIsoBox(
        g,
        -0.56,
        -0.56,
        1.12,
        1.12,
        11,
        '#69768e',
        '#343e52',
        '#4a566f',
        INK,
        11,
        'concrete',
      );
      g.strokeStyle = 'rgba(226, 232, 240, 0.30)';
      g.lineWidth = 1.1;
      g.beginPath();
      g.moveTo(step2.topW.sx, step2.topW.sy);
      g.lineTo(step2.topS.sx, step2.topS.sy);
      g.lineTo(step2.topE.sx, step2.topE.sy);
      g.stroke();

      // 4. Main Carved Stone Pedestal Shaft
      const shaft = drawIsoBox(
        g,
        -0.48,
        -0.48,
        0.96,
        0.96,
        64,
        '#76849d',
        '#3a4459',
        '#515f79',
        INK,
        22,
        'concrete',
        'marble',
      );
      // Subtle ambient occlusion band along base of pedestal shaft
      g.fillStyle = 'rgba(8, 12, 22, 0.38)';
      g.beginPath();
      g.moveTo(shaft.botW.sx, shaft.botW.sy - 12);
      g.lineTo(shaft.botS.sx, shaft.botS.sy - 12);
      g.lineTo(shaft.botS.sx, shaft.botS.sy);
      g.lineTo(shaft.botW.sx, shaft.botW.sy);
      g.closePath();
      g.fill();
      g.beginPath();
      g.moveTo(shaft.botS.sx, shaft.botS.sy - 12);
      g.lineTo(shaft.botE.sx, shaft.botE.sy - 12);
      g.lineTo(shaft.botE.sx, shaft.botE.sy);
      g.lineTo(shaft.botS.sx, shaft.botS.sy);
      g.closePath();
      g.fill();

      // Corner fluted stone pilasters & mortar seams on shaft faces
      g.strokeStyle = 'rgba(11, 14, 22, 0.55)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(shaft.topW.sx + 7, shaft.topW.sy + 4);
      g.lineTo(shaft.botW.sx + 7, shaft.botW.sy - 2);
      g.moveTo(shaft.topE.sx - 7, shaft.topE.sy + 4);
      g.lineTo(shaft.botE.sx - 7, shaft.botE.sy - 2);
      // Horizontal masonry course line near lower pedestal
      g.moveTo(shaft.botW.sx, shaft.botW.sy - 16);
      g.lineTo(shaft.botS.sx, shaft.botS.sy - 16);
      g.lineTo(shaft.botE.sx, shaft.botE.sy - 16);
      g.stroke();

      // 5. Upper Pedestal Cornice Cap / Crown Molding
      const cap = drawIsoBox(
        g,
        -0.58,
        -0.58,
        1.16,
        1.16,
        11,
        '#8694ad',
        '#46526a',
        '#5d6b87',
        INK,
        86,
        'marble',
        'marble',
      );
      g.strokeStyle = 'rgba(226, 232, 240, 0.42)';
      g.lineWidth = 1.3;
      g.beginPath();
      g.moveTo(cap.topW.sx, cap.topW.sy);
      g.lineTo(cap.topS.sx, cap.topS.sy);
      g.lineTo(cap.topE.sx, cap.topE.sy);
      g.stroke();

      // Dark drop shadow under cornice lip across top of shaft
      g.fillStyle = 'rgba(7, 10, 18, 0.44)';
      g.beginPath();
      g.moveTo(shaft.topW.sx, shaft.topW.sy);
      g.lineTo(shaft.topS.sx, shaft.topS.sy);
      g.lineTo(shaft.topS.sx, shaft.topS.sy + 8);
      g.lineTo(shaft.topW.sx, shaft.topW.sy + 8);
      g.closePath();
      g.fill();
      g.beginPath();
      g.moveTo(shaft.topS.sx, shaft.topS.sy);
      g.lineTo(shaft.topE.sx, shaft.topE.sy);
      g.lineTo(shaft.topE.sx, shaft.topE.sy + 8);
      g.lineTo(shaft.topS.sx, shaft.topS.sy + 8);
      g.closePath();
      g.fill();

      // 6. Sculpted Statue Inner Plinth Collar
      drawIsoBox(
        g,
        -0.35,
        -0.35,
        0.70,
        0.70,
        9,
        '#9aa8bf',
        '#515f79',
        '#697894',
        INK,
        97,
        'marble',
        'marble',
      );

      // 7. Noble Carved Stone Sentinel Statue (Original Nightwarden Hooded Guardian)
      const sy = -104; // feet resting cleanly on inner plinth collar
      g.save();
      g.lineJoin = 'round';
      g.lineCap = 'round';

      // Flowing sculpted rear stone mantle / greatcoat
      const mantleGrad = g.createLinearGradient(-26, sy - 64, 28, sy + 2);
      mantleGrad.addColorStop(0, '#94a3b8');
      mantleGrad.addColorStop(0.42, '#64748b');
      mantleGrad.addColorStop(1, '#334155');
      g.fillStyle = mantleGrad;
      g.strokeStyle = INK;
      g.lineWidth = 1.9;
      g.beginPath();
      g.moveTo(-16, sy - 62);
      g.lineTo(-27, sy - 16);
      g.lineTo(-21, sy + 2);
      g.lineTo(-7, sy + 4);
      g.lineTo(8, sy + 4);
      g.lineTo(22, sy + 2);
      g.lineTo(27, sy - 16);
      g.lineTo(16, sy - 62);
      g.closePath();
      g.fill();
      g.stroke();

      // Vertical sculpted drapery folds catching moonlight
      g.strokeStyle = 'rgba(226, 232, 240, 0.32)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(-13, sy - 54);
      g.lineTo(-17, sy - 2);
      g.moveTo(12, sy - 54);
      g.lineTo(16, sy - 2);
      g.stroke();
      g.strokeStyle = 'rgba(11, 14, 22, 0.48)';
      g.beginPath();
      g.moveTo(-10, sy - 52);
      g.lineTo(-14, sy - 2);
      g.moveTo(15, sy - 50);
      g.lineTo(19, sy - 2);
      g.stroke();

      // Armored stone boots / greaves
      g.fillStyle = '#475569';
      g.strokeStyle = INK;
      g.lineWidth = 1.6;
      g.beginPath();
      g.roundRect(-11.5, sy - 24, 9, 25, 2.5);
      g.roundRect(2.5, sy - 24, 9, 25, 2.5);
      g.fill();
      g.stroke();
      // Left-side carved highlight on greaves
      g.fillStyle = '#94a3b8';
      g.fillRect(-10.5, sy - 22, 3, 19);
      g.fillRect(3.5, sy - 22, 3, 19);

      // Sculpted armored torso & layered breastplate
      const torsoGrad = g.createLinearGradient(-15, sy - 62, 16, sy - 26);
      torsoGrad.addColorStop(0, '#cbd5e1');
      torsoGrad.addColorStop(0.45, '#7c8ba3');
      torsoGrad.addColorStop(1, '#3b465c');
      g.fillStyle = torsoGrad;
      g.strokeStyle = INK;
      g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(-15, sy - 58);
      g.lineTo(15, sy - 58);
      g.lineTo(12, sy - 26);
      g.lineTo(-12, sy - 26);
      g.closePath();
      g.fill();
      g.stroke();

      // Carved stone chevron belt & armor plate trim
      g.strokeStyle = 'rgba(226, 232, 240, 0.45)';
      g.lineWidth = 1.3;
      g.beginPath();
      g.moveTo(-10, sy - 49);
      g.lineTo(0, sy - 41);
      g.lineTo(10, sy - 49);
      g.stroke();
      g.fillStyle = '#334155';
      g.strokeStyle = INK;
      g.lineWidth = 1.2;
      g.fillRect(-12.5, sy - 28, 25, 5.5);
      g.strokeRect(-12.5, sy - 28, 25, 5.5);

      // Broad gothic-tactical shoulder pauldrons
      const drawPauldron = (side: -1 | 1) => {
        g.fillStyle = side < 0 ? '#9fb0c7' : '#5e6d85';
        g.strokeStyle = INK;
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(side * 10, sy - 60);
        g.lineTo(side * 22, sy - 55);
        g.lineTo(side * 23, sy - 43);
        g.lineTo(side * 12, sy - 45);
        g.closePath();
        g.fill();
        g.stroke();
        g.strokeStyle = side < 0 ? 'rgba(241, 245, 249, 0.58)' : 'rgba(203, 213, 225, 0.28)';
        g.lineWidth = 1.1;
        g.beginPath();
        g.moveTo(side * 11, sy - 58);
        g.lineTo(side * 21, sy - 54);
        g.stroke();
      };
      drawPauldron(-1);
      drawPauldron(1);

      // Sculpted folded stone arms resting toward the center sword hilt
      g.fillStyle = '#64748b';
      g.strokeStyle = INK;
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(-19, sy - 46);
      g.lineTo(-15, sy - 36);
      g.lineTo(-3, sy - 36);
      g.lineTo(-3, sy - 43);
      g.lineTo(-11, sy - 44);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = '#526078';
      g.beginPath();
      g.moveTo(19, sy - 46);
      g.lineTo(15, sy - 36);
      g.lineTo(3, sy - 36);
      g.lineTo(3, sy - 43);
      g.lineTo(11, sy - 44);
      g.closePath();
      g.fill();
      g.stroke();

      // Planted vertical carved stone Sentinel Greatblade
      g.fillStyle = '#475569';
      g.strokeStyle = INK;
      g.lineWidth = 1.4;
      // Blade body
      g.beginPath();
      g.moveTo(-3.2, sy - 34);
      g.lineTo(3.2, sy - 34);
      g.lineTo(2.4, sy + 2);
      g.lineTo(0, sy + 5);
      g.lineTo(-2.4, sy + 2);
      g.closePath();
      g.fill();
      g.stroke();
      // Crisp lit blade left bevel
      g.fillStyle = '#cbd5e1';
      g.beginPath();
      g.moveTo(-2.4, sy - 33);
      g.lineTo(0, sy - 33);
      g.lineTo(0, sy + 4);
      g.lineTo(-1.8, sy + 1);
      g.closePath();
      g.fill();
      // Crossguard
      g.fillStyle = '#94a3b8';
      g.strokeStyle = INK;
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(-11, sy - 36);
      g.lineTo(0, sy - 33.5);
      g.lineTo(11, sy - 36);
      g.lineTo(11, sy - 33);
      g.lineTo(0, sy - 30.5);
      g.lineTo(-11, sy - 33);
      g.closePath();
      g.fill();
      g.stroke();
      // Hilt & pommel
      g.fillStyle = '#334155';
      g.fillRect(-2.2, sy - 47, 4.4, 12);
      g.strokeRect(-2.2, sy - 47, 4.4, 12);
      g.fillStyle = '#cbd5e1';
      g.beginPath();
      g.moveTo(0, sy - 52);
      g.lineTo(4, sy - 48);
      g.lineTo(0, sy - 44);
      g.lineTo(-4, sy - 48);
      g.closePath();
      g.fill();
      g.stroke();
      // Gauntleted hands clasped over pommel/grip
      g.fillStyle = '#9fb0c7';
      g.beginPath();
      g.roundRect(-5, sy - 43, 10, 6.5, 2.2);
      g.fill();
      g.stroke();

      // Hooded Gothic Sentinel Head & Visor Brow
      const hoodGrad = g.createLinearGradient(-12, sy - 86, 12, sy - 58);
      hoodGrad.addColorStop(0, '#dbe4f0');
      hoodGrad.addColorStop(0.45, '#8696ad');
      hoodGrad.addColorStop(1, '#3b475c');
      g.fillStyle = hoodGrad;
      g.strokeStyle = INK;
      g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(0, sy - 88);
      g.lineTo(11, sy - 76);
      g.lineTo(13, sy - 60);
      g.lineTo(0, sy - 56);
      g.lineTo(-13, sy - 60);
      g.lineTo(-11, sy - 76);
      g.closePath();
      g.fill();
      g.stroke();

      // Deep recessed visor/hood shadow
      g.fillStyle = '#0f1626';
      g.beginPath();
      g.moveTo(0, sy - 77);
      g.lineTo(6.8, sy - 70);
      g.lineTo(5.6, sy - 60);
      g.lineTo(0, sy - 58);
      g.lineTo(-5.6, sy - 60);
      g.lineTo(-6.8, sy - 70);
      g.closePath();
      g.fill();

      // Crisp sculpted jawline / nose-bridge catching cool silver light
      g.fillStyle = '#cbd5e1';
      g.beginPath();
      g.moveTo(-2.5, sy - 69);
      g.lineTo(0.8, sy - 69);
      g.lineTo(0.8, sy - 61);
      g.lineTo(-2.2, sy - 63);
      g.closePath();
      g.fill();
      // Faint cool silver sentinel rim highlight on hood crown
      g.strokeStyle = 'rgba(241, 245, 249, 0.72)';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(-10.5, sy - 75);
      g.lineTo(0, sy - 86.5);
      g.lineTo(5, sy - 81);
      g.stroke();
      g.restore();

      // 8. Front Upper Pedestal Carved Gothic Inscription Tablet: "Nightwarden ❨"
      // Mounted prominently as a permanent architectural stone frieze directly
      // above the main stepped base and beneath the cornice cap overhang.
      const plW = 194;
      const plH = 38;
      const plX = -plW * 0.5;
      const plY = -58; // aligns right below cornice front underside (-55) & above base (+4..+34)
      const plCx = 0;
      const plCy = plY + plH * 0.5;

      // Subtle baked silver luminescence halo behind stone plaque edges
      drawEllipseGlowSprite(g, plCx, plCy, 114, 32, 'rgba(203, 213, 225, 0.24)');

      // Cast drop shadow of the mounted stone frieze onto the pedestal masonry
      g.fillStyle = 'rgba(6, 9, 17, 0.62)';
      g.beginPath();
      g.roundRect(plX - 1, plY + 4, plW + 4, plH + 4, 4);
      g.fill();

      // Side carved stone corbel brackets physically supporting the frieze tablet
      for (const side of [-1, 1] as const) {
        const bx = side < 0 ? plX - 7 : plX + plW;
        g.fillStyle = side < 0 ? '#3f4b61' : '#53627d';
        g.strokeStyle = INK;
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(bx, plY + 2);
        g.lineTo(bx + 7, plY + 2);
        g.lineTo(bx + 7, plY + plH - 4);
        g.lineTo(bx + (side < 0 ? 3 : 0), plY + plH + 2);
        g.lineTo(bx, plY + plH - 4);
        g.closePath();
        g.fill();
        g.stroke();
      }

      // Outer beveled granite plaque frame
      const frameGrad = g.createLinearGradient(0, plY, 0, plY + plH);
      frameGrad.addColorStop(0, '#8593ad');
      frameGrad.addColorStop(0.22, '#54617a');
      frameGrad.addColorStop(0.8, '#333d52');
      frameGrad.addColorStop(1, '#232a3b');
      g.fillStyle = frameGrad;
      g.strokeStyle = INK;
      g.lineWidth = 1.9;
      g.beginPath();
      g.roundRect(plX, plY, plW, plH, 3);
      g.fill();
      g.stroke();

      // Crisp upper-right cornice lip highlight
      g.strokeStyle = 'rgba(226, 232, 240, 0.56)';
      g.lineWidth = 1.25;
      g.beginPath();
      g.moveTo(plX + 3, plY + 1.5);
      g.lineTo(plX + plW - 3, plY + 1.5);
      g.lineTo(plX + plW - 1.5, plY + plH - 4);
      g.stroke();

      // Recessed dark carved slate tablet interior
      const inPad = 4.5;
      const ix = plX + inPad;
      const iy = plY + inPad;
      const iw = plW - inPad * 2;
      const ih = plH - inPad * 2;
      const recessGrad = g.createLinearGradient(0, iy, 0, iy + ih);
      recessGrad.addColorStop(0, '#161c2a');
      recessGrad.addColorStop(0.5, '#1d2436');
      recessGrad.addColorStop(1, '#252e44');
      g.fillStyle = recessGrad;
      g.strokeStyle = '#0b0e16';
      g.lineWidth = 1.4;
      g.beginPath();
      g.roundRect(ix, iy, iw, ih, 2);
      g.fill();
      g.stroke();

      // Subtle inner bottom-right bevel catching moonlight inside the recessed frame
      g.strokeStyle = 'rgba(148, 163, 184, 0.34)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(ix + 1.5, iy + ih - 1);
      g.lineTo(ix + iw - 1, iy + ih - 1);
      g.lineTo(ix + iw - 1, iy + 2);
      g.stroke();

      // Corner carved stone rosette rivets
      for (const rx of [ix + 5, ix + iw - 5]) {
        for (const ry of [iy + 5, iy + ih - 5]) {
          g.fillStyle = '#0b0e16';
          g.beginPath();
          g.arc(rx, ry, 2.0, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = '#94a3b8';
          g.beginPath();
          g.arc(rx + 0.3, ry - 0.3, 1.1, 0, Math.PI * 2);
          g.fill();
        }
      }

      // Subtle fine engraved border hairline rule framing the inscription
      g.strokeStyle = 'rgba(203, 213, 225, 0.22)';
      g.lineWidth = 0.75;
      g.strokeRect(ix + 9, iy + 2.5, iw - 18, ih - 5);

      // Subtle weathering micro-cracks & stone mortar grain clipped inside plaque
      g.save();
      g.beginPath();
      g.roundRect(ix, iy, iw, ih, 2);
      g.clip();
      g.strokeStyle = 'rgba(9, 12, 20, 0.28)';
      g.lineWidth = 0.8;
      g.beginPath();
      g.moveTo(ix + 24, iy);
      g.lineTo(ix + 27, iy + 9);
      g.lineTo(ix + 22, iy + 15);
      g.moveTo(ix + iw - 36, iy + ih);
      g.lineTo(ix + iw - 33, iy + ih - 8);
      g.stroke();

      // Exact Engraved Gothic Stone Inscription: "Nightwarden ❨" (U+2768)
      // Uses crisp serif + Unicode symbol fallback stack AND a precision vector-carved
      // U+2768 arc ornament matching the exact V-cut chisel bevel so zero tofu boxes
      // or baseline misalignment ever occur across desktop/mobile WebViews.
      let fontPx = 19;
      g.font = `700 ${fontPx}px ${MONUMENT_GOTHIC_FONT}`;
      const ornamentGap = 5.5;
      const ornamentW = 9.5;
      const maxTextW = iw - 26;
      const rawPrefixW = g.measureText(MONUMENT_TITLE_PREFIX).width;
      const totalW = rawPrefixW + ornamentGap + ornamentW;
      if (totalW > maxTextW && totalW > 0) {
        fontPx = Math.max(12.5, Number(((fontPx * (maxTextW - ornamentGap - ornamentW)) / rawPrefixW).toFixed(2)));
        g.font = `700 ${fontPx}px ${MONUMENT_GOTHIC_FONT}`;
      }
      const prefixW = g.measureText(MONUMENT_TITLE_PREFIX).width;
      const blockW = prefixW + ornamentGap + ornamentW;
      const blockLeft = plCx - blockW * 0.5;
      const tx = blockLeft + prefixW * 0.5;
      const ty = plCy + 0.8;
      // Preserve reference to exact canonical inscription string
      void MONUMENT_INSCRIPTION;

      g.textAlign = 'center';
      g.textBaseline = 'middle';

      // Layer A: Soft cool silver-white outer luminescence halo (zero shadowBlur!)
      g.lineJoin = 'round';
      g.strokeStyle = 'rgba(226, 232, 240, 0.14)';
      g.lineWidth = 5.2;
      g.strokeText(MONUMENT_TITLE_PREFIX, tx, ty);
      g.strokeStyle = 'rgba(203, 213, 225, 0.24)';
      g.lineWidth = 2.6;
      g.strokeText(MONUMENT_TITLE_PREFIX, tx, ty);

      // Layer B: Crisp lower-right stone catchlight lip highlight (V-cut bevel edge!)
      g.fillStyle = '#cbd5e1';
      g.fillText(MONUMENT_TITLE_PREFIX, tx + 0.9, ty + 0.95);
      g.fillStyle = '#94a3b8';
      g.fillText(MONUMENT_TITLE_PREFIX, tx + 0.45, ty + 0.5);

      // Layer C: Deep recessed carved stone groove inner shadow (upper-left wall)
      g.fillStyle = '#0b0e16';
      g.fillText(MONUMENT_TITLE_PREFIX, tx - 0.75, ty - 0.8);

      // Layer D: Primary crisp stone-silver incised face for maximum readability
      g.fillStyle = '#e2e8f0';
      g.fillText(MONUMENT_TITLE_PREFIX, tx, ty);

      // Precision carved Gothic vector ornament glyph for U+2768 ("❨")
      const ox = blockLeft + prefixW + ornamentGap + ornamentW * 0.42;
      const oy = ty - 0.4;
      const oH = fontPx * 0.46;
      const traceOrnament = (dx: number, dy: number) => {
        g.beginPath();
        g.moveTo(ox + 3.8 + dx, oy - oH + dy);
        g.quadraticCurveTo(ox - 4.4 + dx, oy + dy, ox + 3.8 + dx, oy + oH + dy);
      };
      g.lineCap = 'round';
      // Halo
      g.strokeStyle = 'rgba(226, 232, 240, 0.16)';
      g.lineWidth = 5.0;
      traceOrnament(0, 0);
      g.stroke();
      // Catchlight lip
      g.strokeStyle = '#cbd5e1';
      g.lineWidth = 2.3;
      traceOrnament(0.85, 0.85);
      g.stroke();
      // Inner shadow groove
      g.strokeStyle = '#0b0e16';
      g.lineWidth = 2.2;
      traceOrnament(-0.7, -0.7);
      g.stroke();
      // Primary crisp incised silver face
      g.strokeStyle = '#e2e8f0';
      g.lineWidth = 2.1;
      traceOrnament(0, 0);
      g.stroke();
      // Decorative central inner cusp giving exact U+2768 ornamental weight
      g.fillStyle = '#e2e8f0';
      g.beginPath();
      g.ellipse(ox - 0.4, oy, 1.35, oH * 0.52, 0, 0, Math.PI * 2);
      g.fill();

      // Layer E: Subtle weathered horizontal mortar film across the stone face
      g.fillStyle = 'rgba(15, 23, 42, 0.10)';
      g.fillRect(ix, iy + ih * 0.48, iw, 0.9);
      g.restore();

      return {rcx: plCx, rcy: plCy};
    },
    2, // 2x supersampled crisp native rendering!
  );
}

function drawIsoBox(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  w: number,
  h: number,
  hPx: number,
  topColor: string,
  leftColor: string,
  rightColor: string,
  strokeColor = 'rgba(8, 12, 24, 0.72)',
  zBase = 0,
  faceTexture?: SurfaceTextureKind,
  roofTexture?: SurfaceTextureKind,
) {
  const bW = worldToIso(wx, wy + h);
  const bS = worldToIso(wx + w, wy + h);
  const bE = worldToIso(wx + w, wy);
  const bN = worldToIso(wx, wy);

  if (zBase !== 0) {
    bW.sy -= zBase;
    bS.sy -= zBase;
    bE.sy -= zBase;
    bN.sy -= zBase;
  }

  const tN = {sx: bN.sx, sy: bN.sy - hPx};
  const tE = {sx: bE.sx, sy: bE.sy - hPx};
  const tS = {sx: bS.sx, sy: bS.sy - hPx};
  const tW = {sx: bW.sx, sy: bW.sy - hPx};

  ctx.beginPath();
  ctx.moveTo(tW.sx, tW.sy);
  ctx.lineTo(tS.sx, tS.sy);
  ctx.lineTo(bS.sx, bS.sy);
  ctx.lineTo(bW.sx, bW.sy);
  ctx.closePath();
  ctx.fillStyle = leftColor;
  ctx.fill();
  if (faceTexture) {
    const pat = getPattern(ctx, faceTexture);
    if (pat) {
      ctx.save();
      ctx.clip();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = pat;
      ctx.fillRect(tW.sx - 2, tW.sy - 2, bS.sx - tW.sx + 4, bS.sy - tW.sy + 4);
      ctx.restore();
    }
  }
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 1.1;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(tS.sx, tS.sy);
  ctx.lineTo(tE.sx, tE.sy);
  ctx.lineTo(bE.sx, bE.sy);
  ctx.lineTo(bS.sx, bS.sy);
  ctx.closePath();
  ctx.fillStyle = rightColor;
  ctx.fill();
  if (faceTexture) {
    const pat = getPattern(ctx, faceTexture);
    if (pat) {
      ctx.save();
      ctx.clip();
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = pat;
      ctx.fillRect(tS.sx - 2, tE.sy - 2, tE.sx - tS.sx + 4, bS.sy - tE.sy + 4);
      ctx.restore();
    }
  }
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 1.1;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(210, 228, 255, 0.30)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(tS.sx, tS.sy);
  ctx.lineTo(bS.sx, bS.sy);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(tN.sx, tN.sy);
  ctx.lineTo(tE.sx, tE.sy);
  ctx.lineTo(tS.sx, tS.sy);
  ctx.lineTo(tW.sx, tW.sy);
  ctx.closePath();
  ctx.fillStyle = topColor;
  ctx.fill();
  if (roofTexture) {
    const rpat = getPattern(ctx, roofTexture);
    if (rpat) {
      ctx.save();
      ctx.clip();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = rpat;
      ctx.fillRect(tW.sx - 2, tN.sy - 2, tE.sx - tW.sx + 4, tS.sy - tN.sy + 4);
      ctx.restore();
    }
  }
  ctx.strokeStyle = 'rgba(210, 228, 255, 0.25)';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  return {topN: tN, topE: tE, topS: tS, topW: tW, botE: bE, botS: bS, botW: bW};
}

function buildingOccludesPlayer(b: Building, player: PlayerState): boolean {
  const bDepth = isoDepth(b.wx + b.w, b.wy + b.h, 0.25);
  const pDepth = isoDepth(player.wx, player.wy, 0.06);
  if (bDepth <= pDepth) return false;
  if (player.wx >= b.wx + b.w && player.wy >= b.wy + b.h) return false;

  const pIsoX = (player.wx - player.wy) * HALF_TW;
  const pIsoY = (player.wx + player.wy) * HALF_TH;
  const bWx = (b.wx - (b.wy + b.h)) * HALF_TW;
  const bEx = (b.wx + b.w - b.wy) * HALF_TW;
  const bNy = (b.wx + b.wy) * HALF_TH;
  const bSy = (b.wx + b.w + b.wy + b.h) * HALF_TH;

  return (
    pIsoX >= bWx - 4 &&
    pIsoX <= bEx + 4 &&
    pIsoY - 22 >= bNy - b.heightPx - 6 &&
    pIsoY <= bSy + 4
  );
}

/**
 * Renders the 100% full-detail static architecture of a building ONCE into a
 * bounded LRU offscreen canvas.
 */
function getStaticBuildingSprite(
  b: Building,
  isClaimedSafe: boolean,
): BuildingSpriteEntry {
  const key = `${b.id}_${isClaimedSafe ? 1 : 0}`;
  const hit = buildingSpriteCache.get(key);
  if (hit) {
    buildingSpriteHits++;
    buildingSpriteCache.delete(key);
    buildingSpriteCache.set(key, hit);
    return hit;
  }

  buildingSpriteMisses++;
  while (buildingSpriteCache.size >= MAX_BUILDING_SPRITES) {
    const oldest = buildingSpriteCache.keys().next().value;
    if (oldest === undefined) break;
    const oldEntry = buildingSpriteCache.get(oldest);
    if (oldEntry) {
      buildingSpriteEstBytes = Math.max(
        0,
        buildingSpriteEstBytes - oldEntry.canvas.width * oldEntry.canvas.height * 4,
      );
      releaseOffscreenCanvas(oldEntry.canvas);
    }
    buildingSpriteCache.delete(oldest);
  }

  const bW = worldToIso(b.wx, b.wy + b.h);
  const bE = worldToIso(b.wx + b.w, b.wy);
  const bN = worldToIso(b.wx, b.wy);
  const bS = worldToIso(b.wx + b.w, b.wy + b.h);

  const originIsoX = Math.floor(bW.sx - 34);
  const originIsoY = Math.floor(
    bN.sy - b.heightPx - CURB_H - (b.kind === 'clocktower' ? 76 : b.kind === 'bio_dome' ? 66 : 62),
  );
  const width = Math.max(1, Math.ceil(bE.sx + 34 - originIsoX));
  const height = Math.max(1, Math.ceil(bS.sy + 24 - originIsoY));

  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');

  const accent = isClaimedSafe ? THEME.extractGreen : b.accentColor;
  let topS = {sx: bS.sx, sy: bS.sy - b.heightPx - CURB_H};
  let botS = {sx: bS.sx, sy: bS.sy - CURB_H};
  let botW = {sx: bW.sx, sy: bW.sy - CURB_H};
  let rcx = (bN.sx + bS.sx) * 0.5;
  let rcy = (bN.sy + bS.sy) * 0.5 - b.heightPx - CURB_H;

  if (ctx) {
    ctx.imageSmoothingEnabled = true;
    ctx.translate(-originIsoX, -originIsoY);

    const leftCol = shadeHex(b.wallColor, 0.78);
    const rightCol = shadeHex(b.wallColor, 1.22);
    const roofCol = shadeHex(b.roofColor, 1.18);
    const faceTex: SurfaceTextureKind =
      b.kind === 'factory' || b.kind === 'bio_dome' || b.kind === 'barracks'
        ? 'metal'
        : 'brick';
    const box = drawIsoBox(
      ctx,
      b.wx,
      b.wy,
      b.w,
      b.h,
      b.heightPx,
      roofCol,
      leftCol,
      rightCol,
      'rgba(8, 12, 24, 0.78)',
      CURB_H,
      faceTex,
      'roof_gravel',
    );
    topS = box.topS;
    botS = box.botS;
    botW = box.botW;
    rcx = (box.topN.sx + box.topS.sx) * 0.5;
    rcy = (box.topN.sy + box.topS.sy) * 0.5;

    const aoH = Math.min(22, b.heightPx * 0.35);
    ctx.fillStyle = 'rgba(5, 8, 18, 0.38)';
    ctx.beginPath();
    ctx.moveTo(box.botW.sx, box.botW.sy - aoH);
    ctx.lineTo(box.botS.sx, box.botS.sy - aoH);
    ctx.lineTo(box.botS.sx, box.botS.sy);
    ctx.lineTo(box.botW.sx, box.botW.sy);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(box.botS.sx, box.botS.sy - aoH);
    ctx.lineTo(box.botE.sx, box.botE.sy - aoH);
    ctx.lineTo(box.botE.sx, box.botE.sy);
    ctx.lineTo(box.botS.sx, box.botS.sy);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(15, 23, 42, 0.75)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(box.topW.sx + 4, box.topW.sy + 4);
    ctx.lineTo(box.botW.sx + 4, box.botW.sy - 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(box.topW.sx + 3.4, box.topW.sy + 4);
    ctx.lineTo(box.botW.sx + 3.4, box.botW.sy - 2);
    ctx.stroke();

    const inset = 0.28;
    const rN = worldToIso(b.wx + inset, b.wy + inset);
    const rE = worldToIso(b.wx + b.w - inset, b.wy + inset);
    const rS = worldToIso(b.wx + b.w - inset, b.wy + b.h - inset);
    const rW = worldToIso(b.wx + inset, b.wy + b.h - inset);
    const deckY = b.heightPx + CURB_H - 3;
    ctx.fillStyle = shadeHex(b.roofColor, 0.72);
    ctx.beginPath();
    ctx.moveTo(rN.sx, rN.sy - deckY);
    ctx.lineTo(rE.sx, rE.sy - deckY);
    ctx.lineTo(rS.sx, rS.sy - deckY);
    ctx.lineTo(rW.sx, rW.sy - deckY);
    ctx.closePath();
    ctx.fill();
    const rpat = getPattern(ctx, 'roof_gravel');
    if (rpat) {
      ctx.save();
      ctx.clip();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = rpat;
      ctx.fillRect(rW.sx - 2, rN.sy - deckY - 2, rE.sx - rW.sx + 4, rS.sy - rN.sy + 4);
      ctx.restore();
    }
    ctx.strokeStyle = 'rgba(200, 224, 255, 0.20)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(5, 8, 18, 0.42)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(rW.sx, rW.sy - deckY);
    ctx.lineTo(rN.sx, rN.sy - deckY);
    ctx.lineTo(rE.sx, rE.sy - deckY);
    ctx.stroke();

    if (
      b.isSafeHouse ||
      b.kind === 'bio_dome' ||
      b.kind === 'precinct' ||
      b.kind === 'hospital_block'
    ) {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(box.topW.sx, box.topW.sy + 3);
      ctx.lineTo(box.topS.sx, box.topS.sy + 3);
      ctx.lineTo(box.topE.sx, box.topE.sy + 3);
      ctx.stroke();
    }

    const floors = Math.max(2, Math.min(6, Math.floor((b.heightPx - 14) / 24)));
    ctx.strokeStyle = 'rgba(210, 228, 255, 0.13)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (let r = 1; r < floors; r++) {
      const fY = r * 24;
      if (fY > b.heightPx - 14) break;
      ctx.moveTo(box.topW.sx, box.topW.sy + fY);
      ctx.lineTo(box.topS.sx, box.topS.sy + fY);
      ctx.lineTo(box.topE.sx, box.topE.sy + fY);
    }
    ctx.stroke();

    const colsL = Math.max(2, Math.min(4, Math.floor(b.w)));
    const colsR = Math.max(2, Math.min(4, Math.floor(b.h)));
    for (let r = 0; r < floors; r++) {
      const fY = 13 + r * 24;
      if (fY > b.heightPx - 21) break;

      for (let cIdx = 0; cIdx < colsL; cIdx++) {
        const t = (cIdx + 0.5) / colsL;
        const wx = box.topW.sx + (box.topS.sx - box.topW.sx) * t;
        const wy = box.topW.sy + (box.topS.sy - box.topW.sy) * t + fY;
        const seed = b.variant * 19 + r * 7 + cIdx * 13;
        const lit = b.isSafeHouse ? true : seed % 3 === 0 || (b.glowColor && seed % 4 === 1);
        const topWin = lit
          ? b.isSafeHouse
            ? isClaimedSafe
              ? '#a7f3d0'
              : '#fef08a'
            : seed % 5 === 0
              ? '#c084fc'
              : b.glowColor ?? '#fcd34d'
          : '#172036';
        const botWin = lit
          ? b.isSafeHouse
            ? isClaimedSafe
              ? '#059669'
              : '#d97706'
            : seed % 5 === 0
              ? '#6b21a8'
              : shadeHex(b.glowColor ?? '#f59e0b', 0.55)
          : '#090d18';

        ctx.fillStyle = '#090d18';
        ctx.beginPath();
        ctx.moveTo(wx - 8.5, wy - 4.5);
        ctx.lineTo(wx + 8.5, wy + 4);
        ctx.lineTo(wx + 8.5, wy + 17);
        ctx.lineTo(wx - 8.5, wy + 8.5);
        ctx.closePath();
        ctx.fill();

        const wg = ctx.createLinearGradient(wx, wy - 2, wx, wy + 15);
        wg.addColorStop(0, topWin);
        wg.addColorStop(1, botWin);
        ctx.fillStyle = wg;
        ctx.globalAlpha = lit ? 0.94 : 0.9;
        ctx.beginPath();
        ctx.moveTo(wx - 6.8, wy - 3.2);
        ctx.lineTo(wx + 6.8, wy + 3.4);
        ctx.lineTo(wx + 6.8, wy + 14.8);
        ctx.lineTo(wx - 6.8, wy + 8.2);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;

        if (lit) {
          ctx.strokeStyle = 'rgba(12, 18, 34, 0.36)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.lineTo(wx, wy + 11.5);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
          ctx.beginPath();
          ctx.moveTo(wx - 4.5, wy + 1.5);
          ctx.lineTo(wx + 2.5, wy + 9.5);
          ctx.stroke();
        } else if (seed % 5 === 0) {
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(wx - 5, wy + 1);
          ctx.lineTo(wx + 5, wy + 9);
          ctx.moveTo(wx + 1, wy + 2);
          ctx.lineTo(wx - 3, wy + 8);
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(200, 220, 255, 0.26)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(wx - 8, wy + 9);
        ctx.lineTo(wx + 8, wy + 17);
        ctx.stroke();
      }

      for (let cIdx = 0; cIdx < colsR; cIdx++) {
        const t = (cIdx + 0.5) / colsR;
        const wx = box.topS.sx + (box.topE.sx - box.topS.sx) * t;
        const wy = box.topS.sy + (box.topE.sy - box.topS.sy) * t + fY;
        const seed = b.variant * 23 + r * 11 + cIdx * 5;
        const lit = b.isSafeHouse ? true : seed % 3 === 1 || (b.glowColor && seed % 5 === 0);
        const topWin = lit
          ? b.isSafeHouse
            ? isClaimedSafe
              ? '#6ee7b7'
              : '#fde047'
            : seed % 6 === 0
              ? '#fb7185'
              : b.glowColor ?? '#7dd3fc'
          : '#18223a';
        const botWin = lit
          ? b.isSafeHouse
            ? isClaimedSafe
              ? '#047857'
              : '#b45309'
            : seed % 6 === 0
              ? '#9f1239'
              : shadeHex(b.glowColor ?? '#0284c7', 0.58)
          : '#0a0f1c';

        ctx.fillStyle = '#090d18';
        ctx.beginPath();
        ctx.moveTo(wx - 8.5, wy + 4);
        ctx.lineTo(wx + 8.5, wy - 4.5);
        ctx.lineTo(wx + 8.5, wy + 8.5);
        ctx.lineTo(wx - 8.5, wy + 17);
        ctx.closePath();
        ctx.fill();

        const wg = ctx.createLinearGradient(wx, wy - 2, wx, wy + 15);
        wg.addColorStop(0, topWin);
        wg.addColorStop(1, botWin);
        ctx.fillStyle = wg;
        ctx.globalAlpha = lit ? 0.92 : 0.88;
        ctx.beginPath();
        ctx.moveTo(wx - 6.8, wy + 3.4);
        ctx.lineTo(wx + 6.8, wy - 3.2);
        ctx.lineTo(wx + 6.8, wy + 8.2);
        ctx.lineTo(wx - 6.8, wy + 14.8);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;

        if (lit) {
          ctx.strokeStyle = 'rgba(12, 18, 34, 0.34)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.lineTo(wx, wy + 11.5);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
          ctx.beginPath();
          ctx.moveTo(wx - 3.5, wy + 6);
          ctx.lineTo(wx + 3.5, wy + 1);
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(220, 236, 255, 0.28)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(wx - 8, wy + 17);
        ctx.lineTo(wx + 8, wy + 9);
        ctx.stroke();
      }
    }

    if (!b.isSafeHouse && b.w >= 2 && b.variant % 2 === 0) {
      const dcx = (box.botW.sx + box.botS.sx) * 0.5;
      const dcy = (box.botW.sy + box.botS.sy) * 0.5;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(dcx - 11, dcy - 21);
      ctx.lineTo(dcx + 11, dcy - 10);
      ctx.lineTo(dcx + 11, dcy + 5);
      ctx.lineTo(dcx - 11, dcy - 6);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let s = 0; s < 4; s++) {
        ctx.moveTo(dcx - 10, dcy - 17 + s * 4);
        ctx.lineTo(dcx + 10, dcy - 6 + s * 4);
      }
      ctx.stroke();
      ctx.fillStyle = shadeHex(accent, 0.85);
      ctx.beginPath();
      ctx.moveTo(dcx - 15, dcy - 24);
      ctx.lineTo(dcx + 15, dcy - 9);
      ctx.lineTo(dcx + 11, dcy - 4);
      ctx.lineTo(dcx - 19, dcy - 19);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.stroke();
    }

    if (b.isSafeHouse) {
      const dcx = (box.botW.sx + box.botS.sx) * 0.5 + 8;
      const dcy = (box.botW.sy + box.botS.sy) * 0.5 + 4;
      const doorCol = isClaimedSafe ? '#34d399' : '#fbbf24';
      const dGrad = ctx.createLinearGradient(dcx, dcy - 24, dcx, dcy + 6);
      dGrad.addColorStop(0, '#ffffff');
      dGrad.addColorStop(0.28, doorCol);
      dGrad.addColorStop(1, shadeHex(doorCol, 0.55));
      ctx.fillStyle = dGrad;
      ctx.beginPath();
      ctx.moveTo(dcx - 10, dcy - 24);
      ctx.lineTo(dcx + 10, dcy - 14);
      ctx.lineTo(dcx + 10, dcy + 6);
      ctx.lineTo(dcx - 10, dcy - 4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(dcx - 16, dcy - 28);
      ctx.lineTo(dcx + 16, dcy - 12);
      ctx.lineTo(dcx + 12, dcy - 7);
      ctx.lineTo(dcx - 20, dcy - 23);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    if (b.kind === 'bio_dome') {
      const grad = ctx.createRadialGradient(rcx - 16, rcy - 24, 6, rcx, rcy - 8, 58);
      grad.addColorStop(0, '#faf5ff');
      grad.addColorStop(0.32, accent);
      grad.addColorStop(0.8, '#3b0764');
      grad.addColorStop(1, 'rgba(20, 10, 42, 0.95)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(rcx, rcy - 10, 52, 37, 0, Math.PI, Math.PI * 2);
      ctx.ellipse(rcx, rcy - 10, 52, 18, 0, 0, Math.PI);
      ctx.fill();
      ctx.strokeStyle = 'rgba(240, 210, 255, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(rcx, rcy - 10, 52, 18, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(220, 240, 255, 0.25)';
      ctx.beginPath();
      ctx.moveTo(rcx - 26, rcy - 36);
      ctx.quadraticCurveTo(rcx, rcy - 12, rcx + 26, rcy - 36);
      ctx.stroke();
    } else if (b.kind === 'clocktower') {
      drawIsoBox(ctx, b.wx + 0.6, b.wy + 0.6, b.w - 1.2, b.h - 1.2, 42, '#473e5e', '#584e74', '#716594', INK, b.heightPx + CURB_H, 'brick', 'roof_gravel');
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(rcx, rcy - 26, 11.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1e1b2e';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(rcx, rcy - 26);
      ctx.lineTo(rcx, rcy - 33);
      ctx.moveTo(rcx, rcy - 26);
      ctx.lineTo(rcx + 5.5, rcy - 24);
      ctx.stroke();
    } else if (b.kind === 'safehouse') {
      drawNeonText(ctx, isClaimedSafe ? '★ SAFE' : 'SAFE HOUSE', rcx, rcy + 4, accent, FONT_DISPLAY_11, 3.0);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(rcx - 32, rcy - 4);
      ctx.lineTo(rcx - 32, rcy - 31);
      ctx.stroke();
    } else if (b.kind === 'mall_atrium') {
      const skGrad = ctx.createLinearGradient(rcx - 40, rcy - 20, rcx + 40, rcy + 20);
      skGrad.addColorStop(0, 'rgba(125, 211, 252, 0.55)');
      skGrad.addColorStop(1, 'rgba(124, 58, 237, 0.35)');
      ctx.fillStyle = skGrad;
      ctx.beginPath();
      ctx.moveTo(rcx, rcy - 20);
      ctx.lineTo(rcx + 42, rcy);
      ctx.lineTo(rcx, rcy + 20);
      ctx.lineTo(rcx - 42, rcy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(224,242,254,0.6)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    } else {
      drawIsoBox(
        ctx,
        b.wx + 0.85,
        b.wy + 0.85,
        0.85,
        0.7,
        14,
        '#64748b',
        '#334155',
        '#475569',
        'rgba(10,14,26,0.72)',
        b.heightPx + CURB_H - 2,
        'metal',
      );
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(rcx - 14, rcy + 2, 7, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();

      if (b.heightPx >= 100 && b.variant % 2 === 0) {
        const tx = rcx + 22;
        const ty = rcy - 6;
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(tx - 8, ty);
        ctx.lineTo(tx - 6, ty + 6);
        ctx.moveTo(tx + 8, ty);
        ctx.lineTo(tx + 6, ty + 6);
        ctx.stroke();
        ctx.fillStyle = '#334155';
        ctx.fillRect(tx - 10, ty - 15, 20, 15);
        ctx.fillStyle = '#64748b';
        ctx.fillRect(tx, ty - 15, 10, 15);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1;
        ctx.strokeRect(tx - 10, ty - 15, 20, 15);
        ctx.fillStyle = '#94a3b8';
        ctx.beginPath();
        ctx.ellipse(tx, ty - 15, 10.5, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      if (b.heightPx >= 96) {
        const ax = rcx - 24;
        const ay = rcy - 10;
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(ax, ay - 36);
        ctx.moveTo(ax - 7, ay - 22);
        ctx.lineTo(ax + 7, ay - 22);
        ctx.stroke();
      }
    }

    if (b.hasVines) {
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(box.botS.sx - 12, box.botS.sy - 6);
      ctx.quadraticCurveTo(
        box.botS.sx - 21,
        box.botS.sy - b.heightPx * 0.45,
        box.botS.sx - 8,
        box.botS.sy - b.heightPx * 0.78,
      );
      ctx.stroke();
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.75)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = 'rgba(52, 211, 153, 0.58)';
      ctx.beginPath();
      ctx.arc(box.botS.sx - 15, box.botS.sy - b.heightPx * 0.34, 4.2, 0, Math.PI * 2);
      ctx.arc(box.botS.sx - 10, box.botS.sy - b.heightPx * 0.58, 3.6, 0, Math.PI * 2);
      ctx.arc(box.botS.sx - 13, box.botS.sy - b.heightPx * 0.72, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    if (b.neonSign) {
      const signCol = isClaimedSafe ? '#10b981' : b.glowColor ?? b.accentColor;
      const sx = box.topS.sx + 20;
      const sy = box.topS.sy + 34;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.transform(1, -0.45, 0, 1, 0, 0);
      ctx.fillStyle = 'rgba(9, 12, 22, 0.92)';
      ctx.fillRect(-21, -11, 44, 20);
      ctx.strokeStyle = signCol;
      ctx.lineWidth = 2.2;
      ctx.strokeRect(-21, -11, 44, 20);
      drawNeonText(ctx, b.neonSign, 1, 2, signCol, FONT_DISPLAY_9, 3.2);
      ctx.restore();
    }

    if (b.label && !b.isSafeHouse) {
      ctx.fillStyle = 'rgba(226, 232, 240, 0.58)';
      ctx.font = FONT_BODY_10;
      ctx.textAlign = 'center';
      ctx.fillText(b.label, rcx, rcy + 14);
    }
  }

  const entry: BuildingSpriteEntry = {
    canvas: c,
    originIsoX,
    originIsoY,
    topS,
    botS,
    botW,
    rcx,
    rcy,
  };
  buildingSpriteCache.set(key, entry);
  buildingSpriteEstBytes += c.width * c.height * 4;
  return entry;
}

function drawBuildingIso(
  ctx: CanvasRenderingContext2D,
  b: Building,
  sim: WorldSim,
): void {
  const dist = sim.districts[b.districtId];
  const isClaimedSafe = Boolean(b.isSafeHouse && dist?.safeHouseClaimed);

  const sunOffX = 0.58 + Math.cos(sim.dayTime * Math.PI * 2) * 0.28;
  const sunOffY = 0.44 + Math.sin(sim.dayTime * Math.PI * 2) * 0.06;
  const wx0 = b.wx + sunOffX;
  const wy0 = b.wy + sunOffY;
  const wx1 = wx0 + b.w;
  const wy1 = wy0 + b.h;
  ctx.fillStyle = 'rgba(5, 8, 18, 0.48)';
  ctx.beginPath();
  ctx.moveTo((wx0 - wy0) * HALF_TW, (wx0 + wy0) * HALF_TH);
  ctx.lineTo((wx1 - wy0) * HALF_TW, (wx1 + wy0) * HALF_TH);
  ctx.lineTo((wx1 - wy1) * HALF_TW, (wx1 + wy1) * HALF_TH);
  ctx.lineTo((wx0 - wy1) * HALF_TW, (wx0 + wy1) * HALF_TH);
  ctx.closePath();
  ctx.fill();

  const sprite = getStaticBuildingSprite(b, isClaimedSafe);
  if (sprite.canvas.width > 0) {
    ctx.drawImage(sprite.canvas, sprite.originIsoX, sprite.originIsoY);
  }

  if (b.kind === 'safehouse') {
    const blink = Math.sin(sim.globalTime * 4.5) > 0.15;
    drawGlowSprite(
      ctx,
      sprite.rcx - 32,
      sprite.rcy - 33,
      11,
      blink ? 'rgba(52,211,153,0.45)' : 'rgba(245,158,11,0.40)',
    );
    ctx.fillStyle = blink ? '#34d399' : '#f59e0b';
    ctx.beginPath();
    ctx.arc(sprite.rcx - 32, sprite.rcy - 33, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (
    b.kind !== 'bio_dome' &&
    b.kind !== 'clocktower' &&
    b.kind !== 'mall_atrium' &&
    b.heightPx >= 96
  ) {
    const blink = Math.sin(sim.globalTime * 3.8 + b.variant) > 0.1;
    if (blink) {
      const ax = sprite.rcx - 24;
      const ay = sprite.rcy - 10;
      drawGlowSprite(ctx, ax, ay - 37, 12, 'rgba(244, 63, 94, 0.45)');
      ctx.fillStyle = '#ff6b81';
      ctx.beginPath();
      ctx.arc(ax, ay - 37, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (b.neonSign) {
    const signCol = isClaimedSafe ? '#10b981' : b.glowColor ?? b.accentColor;
    const prevAlpha = ctx.globalAlpha;
    ctx.globalAlpha = prevAlpha * (0.22 + 0.06 * Math.sin(sim.globalTime * 4 + b.variant));
    drawEllipseGlowSprite(ctx, sprite.botS.sx + 18, sprite.botS.sy + 6, 58, 28, signCol);
    ctx.globalAlpha = prevAlpha;
  }

  if (b.isSafeHouse) {
    let sh: SafeHouse | undefined;
    for (let i = 0; i < sim.map.safeHouses.length; i++) {
      if (sim.map.safeHouses[i].districtId === b.districtId) {
        sh = sim.map.safeHouses[i];
        break;
      }
    }
    if (sh && Math.hypot(sim.player.wx - sh.doorWx, sim.player.wy - sh.doorWy) < 3.6) {
      const ix = (sprite.botW.sx + sprite.botS.sx) * 0.5 + 8;
      const iy = (sprite.botW.sy + sprite.botS.sy) * 0.5 - 30;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
      ctx.strokeStyle = isClaimedSafe ? '#34d399' : '#f59e0b';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(ix, iy - 32);
      ctx.lineTo(ix + 54, iy - 5);
      ctx.lineTo(ix, iy + 22);
      ctx.lineTo(ix - 54, iy - 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(251, 191, 36, 0.24)';
      ctx.beginPath();
      ctx.moveTo(ix, iy - 22);
      ctx.lineTo(ix + 38, iy - 3);
      ctx.lineTo(ix, iy + 14);
      ctx.lineTo(ix - 38, iy - 3);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e2f2f1';
      ctx.fillRect(ix - 24, iy - 12, 18, 8);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(ix + 8, iy - 18, 12, 10);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(ix - 4, iy + 1, 16, 7);
    }
  }
}

function drawBunkerHatch(ctx: CanvasRenderingContext2D, bk: Bunker, t: number): void {
  const px = (bk.wx - bk.wy) * HALF_TW;
  const py = (bk.wx + bk.wy) * HALF_TH;
  const isLabDoc = bk.docId === 'doc_lab_06';
  const color = bk.looted ? '#64748b' : isLabDoc ? THEME.bioCyan : THEME.hazardAmber;
  const cacheKey = bk.looted ? 'bunker_looted' : isLabDoc ? 'bunker_lab' : 'bunker_active';

  const sprite = getOrBuildPropSprite(cacheKey, 104, 72, -52, -40, (g) => {
    g.fillStyle = '#3e4a63';
    g.beginPath();
    g.moveTo(0, -22);
    g.lineTo(44, 0);
    g.lineTo(0, 22);
    g.lineTo(-44, 0);
    g.closePath();
    g.fill();
    g.strokeStyle = color;
    g.lineWidth = 2.4;
    g.stroke();

    g.fillStyle = '#181e2c';
    g.beginPath();
    g.moveTo(0, -14);
    g.lineTo(28, 0);
    g.lineTo(0, 14);
    g.lineTo(-28, 0);
    g.closePath();
    g.fill();

    if (!bk.looted) {
      g.fillStyle = color;
      g.font = FONT_DISPLAY_9;
      g.textAlign = 'center';
      g.fillText('BUNKER', 0, -26);
      g.textAlign = 'left';
    }
  });
  ctx.drawImage(sprite.canvas, px + sprite.offsetX, py + sprite.offsetY);

  // Dynamic pulsing beacon LED on top
  const pulse = 0.55 + 0.45 * Math.sin(t * 4.2);
  ctx.fillStyle = color;
  ctx.globalAlpha = bk.looted ? 0.3 : pulse;
  ctx.beginPath();
  ctx.arc(px, py - 2, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

/**
 * Full-resolution 1:1 cached vehicle hull + headlight bloom sprite.
 * Dynamic police cruiser flashing red/blue rotating sirens remain live on top!
 */
function getStaticVehicleSprite(pr: Prop): PropSpriteEntry {
  const v = pr.variant & 1;
  const key = `veh_${pr.kind}_${v}`;
  const isTruck = pr.kind === 'mil_truck';
  const isVan = pr.kind === 'van' || pr.kind === 'ambulance';
  const w = isTruck ? 1.15 : isVan ? 0.96 : 0.88;
  const h = 0.56;
  const baseH = 14;
  const cabH = isTruck ? 18 : isVan ? 16 : 12;

  return getOrBuildPropSprite(key, 176, 128, -76, -72, (g) => {
    const baseCol =
      pr.kind === 'ambulance'
        ? '#dce5f2'
        : pr.kind === 'cruiser'
          ? '#1e2940'
          : pr.kind === 'mil_truck'
            ? '#4b5e42'
            : v === 0
              ? '#384c6c'
              : '#6f4246';

    const topCol = pr.kind === 'cruiser' ? '#e2e8f5' : shadeHex(baseCol, 1.28);
    const leftCol = shadeHex(baseCol, 0.78);
    const rightCol = shadeHex(baseCol, 1.18);

    const x0 = -w * 0.5;
    const y0 = -h * 0.5;
    const body = drawIsoBox(g, x0, y0, w, h, baseH, shadeHex(baseCol, 1.1), leftCol, rightCol, INK, 0, 'metal');

    g.strokeStyle =
      pr.kind === 'ambulance'
        ? '#e11d48'
        : pr.kind === 'cruiser'
          ? '#f8fafc'
          : 'rgba(15,23,42,0.45)';
    g.lineWidth = pr.kind === 'ambulance' ? 3 : 1.6;
    g.beginPath();
    g.moveTo(body.botW.sx + 2, body.botW.sy - 7);
    g.lineTo(body.botS.sx - 2, body.botS.sy - 7);
    g.stroke();

    const cabW = isTruck ? w * 0.36 : isVan ? w * 0.78 : w * 0.56;
    const cabOffX = isTruck ? w * 0.04 : (w - cabW) * 0.5;
    const cab = drawIsoBox(
      g,
      x0 + cabOffX,
      y0 + 0.06,
      cabW,
      h - 0.12,
      cabH,
      topCol,
      '#142036',
      '#283c60',
      INK,
      baseH,
    );

    g.strokeStyle = 'rgba(200, 236, 255, 0.42)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(cab.topS.sx + 4, cab.topS.sy + 3);
    g.lineTo(cab.topE.sx - 5, cab.botE.sy - 2);
    g.stroke();

    if (isTruck) {
      drawIsoBox(
        g,
        x0 + w * 0.42,
        y0 + 0.04,
        w * 0.54,
        h - 0.08,
        20,
        '#5f7450',
        '#39472e',
        '#4f6241',
        INK,
        baseH,
      );
    }

    drawGlowSprite(
      g,
      body.botE.sx + 2,
      body.botE.sy - 6,
      22,
      'rgba(254, 240, 138, 0.75)',
      undefined,
      0.5,
      'rgba(254, 240, 138, 0)',
    );

    g.fillStyle = 'rgba(254, 249, 195, 0.92)';
    g.beginPath();
    g.arc(body.botE.sx - 6, body.botE.sy - 8, 2.8, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(244, 63, 94, 0.92)';
    g.beginPath();
    g.arc(body.botW.sx + 6, body.botW.sy - 8, 2.8, 0, Math.PI * 2);
    g.fill();

    const w1x = body.botW.sx + (body.botS.sx - body.botW.sx) * 0.25;
    const w1y = body.botW.sy + (body.botS.sy - body.botW.sy) * 0.25;
    const w2x = body.botW.sx + (body.botS.sx - body.botW.sx) * 0.76;
    const w2y = body.botW.sy + (body.botS.sy - body.botW.sy) * 0.76;
    g.fillStyle = '#090c14';
    g.beginPath();
    g.ellipse(w1x, w1y, 6.8, 5, 0.35, 0, Math.PI * 2);
    g.moveTo(w2x + 6.8, w2y);
    g.ellipse(w2x, w2y, 6.8, 5, 0.35, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#94a3b8';
    g.beginPath();
    g.arc(w1x, w1y, 2.2, 0, Math.PI * 2);
    g.moveTo(w2x + 2.2, w2y);
    g.arc(w2x, w2y, 2.2, 0, Math.PI * 2);
    g.fill();

    const rcx = (cab.topN.sx + cab.topS.sx) * 0.5;
    const rcy = (cab.topN.sy + cab.topS.sy) * 0.5;

    if (pr.kind === 'ambulance') {
      g.fillStyle = '#e11d48';
      g.fillRect(rcx - 8, rcy - 2, 10, 3);
      g.fillRect(rcx - 4.5, rcy - 5.5, 3, 10);
    }

    return {rcx, rcy};
  });
}

function drawVehicleIso(
  ctx: CanvasRenderingContext2D,
  pr: Prop,
  px: number,
  py: number,
  t: number,
): void {
  const sprite = getStaticVehicleSprite(pr);
  ctx.drawImage(sprite.canvas, px + sprite.offsetX, py + sprite.offsetY);

  // Dynamic rotating flashing sirens strictly for police cruisers!
  if (pr.kind === 'cruiser') {
    const rcx = px + sprite.rcx;
    const rcy = py + sprite.rcy;
    const flash = Math.sin(t * 9.5 + pr.phase) > 0;
    const sweep = t * 5.2 + pr.phase;
    const prevA = ctx.globalAlpha;
    ctx.globalAlpha = prevA * 0.22;
    ctx.fillStyle = flash ? '#ef4444' : '#3b82f6';
    ctx.beginPath();
    ctx.moveTo(rcx, rcy - 3);
    ctx.arc(rcx, rcy - 3, 44, sweep, sweep + 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = flash ? '#3b82f6' : '#ef4444';
    ctx.beginPath();
    ctx.moveTo(rcx, rcy - 3);
    ctx.arc(rcx, rcy - 3, 44, sweep + Math.PI, sweep + Math.PI + 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = prevA;

    ctx.fillStyle = flash ? 'rgba(239, 68, 68, 0.55)' : 'rgba(59, 130, 246, 0.55)';
    ctx.beginPath();
    ctx.arc(rcx - 6, rcy - 3, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = flash ? 'rgba(59, 130, 246, 0.55)' : 'rgba(239, 68, 68, 0.55)';
    ctx.beginPath();
    ctx.arc(rcx + 6, rcy - 3, 13, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = flash ? '#ff4d4d' : '#60a5fa';
    ctx.fillRect(rcx - 7, rcy - 5, 6, 4);
    ctx.fillStyle = flash ? '#60a5fa' : '#ff4d4d';
    ctx.fillRect(rcx + 1, rcy - 5, 6, 4);
  }
}

function drawPropIso(
  ctx: CanvasRenderingContext2D,
  pr: Prop,
  t: number,
  skipShadow = false,
): void {
  const px = (pr.wx - pr.wy) * HALF_TW;
  const py = (pr.wx + pr.wy) * HALF_TH;

  if (!skipShadow) {
    ctx.fillStyle = 'rgba(5, 8, 18, 0.48)';
    ctx.beginPath();
    ctx.ellipse(px, py + 3, Math.max(8, pr.colW * 34), Math.max(4, pr.colH * 17), 0, 0, Math.PI * 2);
    ctx.fill();
  }

  switch (pr.kind) {
    case 'car':
    case 'cruiser':
    case 'ambulance':
    case 'van':
    case 'mil_truck':
      drawVehicleIso(ctx, pr, px, py, t);
      break;

    case 'barrier': {
      const key = `barrier_${Math.round(pr.colW * 100)}_${Math.round(pr.colH * 100)}`;
      const cw = pr.colW;
      const ch = pr.colH;
      const sp = getOrBuildPropSprite(key, 128, 86, -64, -52, (g) => {
        drawIsoBox(g, -cw * 0.5, -ch * 0.5, cw, ch, 16, '#b8c1d1', '#6b7790', '#8f9bb3', INK, 0, 'concrete');
        g.fillStyle = '#f97316';
        g.fillRect(-9, -16, 18, 4.5);
        g.fillStyle = '#f8fafc';
        g.fillRect(-5, -16, 4, 4.5);
        g.fillRect(3, -16, 4, 4.5);
      });
      ctx.drawImage(sp.canvas, px + sp.offsetX, py + sp.offsetY);
      break;
    }

    case 'dumpster': {
      const sp = getOrBuildPropSprite('dumpster', 100, 78, -50, -48, (g) => {
        drawIsoBox(g, -0.36, -0.28, 0.72, 0.56, 22, '#1e2432', '#234e40', '#336b58', INK, 0, 'metal');
      });
      ctx.drawImage(sp.canvas, px + sp.offsetX, py + sp.offsetY);
      break;
    }

    case 'container': {
      const v = pr.variant & 1;
      const cw = pr.colW;
      const ch = pr.colH;
      const padX = Math.max(90, Math.ceil((cw + ch) * HALF_TW * 0.65) + 12);
      const padTop = Math.max(90, Math.ceil((cw + ch) * HALF_TH * 0.65) + 46);
      const key = `container_${Math.round(cw * 100)}_${Math.round(ch * 100)}_${v}`;
      const sp = getOrBuildPropSprite(key, padX * 2, padTop + Math.ceil((cw + ch) * HALF_TH * 0.65) + 16, -padX, -padTop, (g) => {
        drawIsoBox(
          g,
          -cw * 0.5,
          -ch * 0.5,
          cw,
          ch,
          36,
          v === 0 ? '#c2410c' : '#2563eb',
          v === 0 ? '#7c2d12' : '#1e3a8a',
          v === 0 ? '#9a3412' : '#1d4ed8',
          INK,
          0,
          'metal',
        );
      });
      ctx.drawImage(sp.canvas, px + sp.offsetX, py + sp.offsetY);
      break;
    }

    case 'pine':
    case 'cypress': {
      ctx.fillStyle = '#3f2a1d';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.fillRect(px - 4, py - 15, 8, 17);
      ctx.strokeRect(px - 4, py - 15, 8, 17);
      const sway = Math.sin(t * 1.4 + pr.phase) * 2.4;
      const tiers = pr.kind === 'cypress' ? 3 : 2;
      for (let i = 0; i < tiers; i++) {
        const yOff = 14 + i * 18;
        const rx = pr.kind === 'cypress' ? 17 - i * 3 : 30 - i * 7;
        ctx.fillStyle = i === 0 ? '#153b2c' : i === 1 ? '#1e543e' : '#2b7053';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(px + sway, py - yOff - 30);
        ctx.lineTo(px + rx, py - yOff + 4);
        ctx.lineTo(px - rx, py - yOff + 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(110, 231, 183, 0.22)';
        ctx.beginPath();
        ctx.moveTo(px + sway, py - yOff - 28);
        ctx.lineTo(px, py - yOff + 3);
        ctx.lineTo(px - rx + 2, py - yOff + 3);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }

    case 'hedge': {
      const cw = pr.colW;
      const ch = pr.colH;
      const key = `hedge_${Math.round(cw * 100)}_${Math.round(ch * 100)}`;
      const padX = Math.max(70, Math.ceil((cw + ch) * HALF_TW * 0.65) + 8);
      const padY = Math.max(48, Math.ceil((cw + ch) * HALF_TH * 0.65) + 26);
      const sp = getOrBuildPropSprite(key, padX * 2, padY * 2, -padX, -padY, (g) => {
        drawIsoBox(g, -cw * 0.5, -ch * 0.5, cw, ch, 16, '#2e7251', '#183e2c', '#22563d', INK, 0, 'moss');
      });
      ctx.drawImage(sp.canvas, px + sp.offsetX, py + sp.offsetY);
      break;
    }

    case 'fountain': {
      ctx.fillStyle = '#5b6882';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(px, py, 44, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.globalAlpha = 0.68 + 0.18 * Math.sin(t * 3);
      ctx.beginPath();
      ctx.ellipse(px, py - 2, 34, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(px - 6, py - 28, 12, 26);
      break;
    }

    case 'smokestack': {
      const sp = getOrBuildPropSprite('smokestack', 40, 112, -20, -108, (g) => {
        g.fillStyle = '#3f3838';
        g.strokeStyle = INK;
        g.lineWidth = 1.6;
        g.fillRect(-16, -104, 32, 104);
        g.fillStyle = '#685e5e';
        g.fillRect(-16, -104, 12, 104);
        g.strokeRect(-16, -104, 32, 104);
        g.fillStyle = '#ea580c';
        g.fillRect(-16, -86, 32, 6);
      });
      ctx.drawImage(sp.canvas, px + sp.offsetX, py + sp.offsetY);
      break;
    }

    case 'radar':
      ctx.fillStyle = '#475744';
      ctx.fillRect(px - 8, py - 48, 16, 48);
      ctx.save();
      ctx.translate(px, py - 50);
      ctx.rotate(Math.sin(t * 0.8) * 0.65);
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 12, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#84cc16';
      ctx.beginPath();
      ctx.arc(0, -4, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;

    case 'tank': {
      ctx.fillStyle = '#253147';
      ctx.fillRect(px - 18, py - 10, 36, 14);
      ctx.globalAlpha = 0.85 + 0.12 * Math.sin(t * 3 + pr.phase);
      ctx.fillStyle = '#0891b2';
      ctx.fillRect(px - 14, py - 56, 9, 46);
      ctx.fillStyle = '#67e8f9';
      ctx.fillRect(px - 5, py - 56, 10, 46);
      ctx.fillStyle = '#7c3aed';
      ctx.fillRect(px + 5, py - 56, 9, 46);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px - 14, py - 56, 28, 46);
      ctx.fillStyle = '#475569';
      ctx.fillRect(px - 18, py - 64, 36, 10);
      ctx.strokeRect(px - 18, py - 64, 36, 10);
      break;
    }

    case 'crystal': {
      const glow = 0.72 + 0.28 * Math.sin(t * 3.8 + pr.phase);
      const prevA = ctx.globalAlpha;
      ctx.globalAlpha = prevA * 0.46 * glow;
      drawGlowSprite(ctx, px, py - 18, 38, '#c084fc', undefined, 0.5, 'rgba(124, 58, 237, 0)');
      ctx.globalAlpha = prevA;

      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.fillStyle = pr.variant % 2 === 0 ? '#a855f7' : '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(px, py - 48);
      ctx.lineTo(px + 12, py - 10);
      ctx.lineTo(px, py + 2);
      ctx.lineTo(px - 12, py - 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#c084fc';
      ctx.beginPath();
      ctx.moveTo(px - 16, py - 26);
      ctx.lineTo(px - 6, py - 6);
      ctx.lineTo(px - 19, py);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#67e8f9';
      ctx.beginPath();
      ctx.moveTo(px + 16, py - 24);
      ctx.lineTo(px + 19, py - 2);
      ctx.lineTo(px + 7, py - 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fae8ff';
      ctx.beginPath();
      ctx.moveTo(px, py - 44);
      ctx.lineTo(px + 4.5, py - 12);
      ctx.lineTo(px - 3.5, py - 12);
      ctx.closePath();
      ctx.fill();

      for (let i = 0; i < 2; i++) {
        const wy = (t * 14 + pr.phase * 10 + i * 24) % 44;
        ctx.fillStyle = i === 0 ? 'rgba(232,121,249,0.75)' : 'rgba(34,211,238,0.75)';
        ctx.beginPath();
        ctx.arc(px + Math.sin(t * 2 + i * 3 + pr.phase) * 14, py - 10 - wy, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'fire_barrel':
    case 'campfire': {
      if (pr.kind === 'fire_barrel') {
        const sp = getOrBuildPropSprite('fire_barrel_base', 30, 36, -15, -30, (g) => {
          g.fillStyle = '#3f3f46';
          g.strokeStyle = INK;
          g.lineWidth = 1.6;
          g.fillRect(-11, -22, 22, 24);
          g.strokeRect(-11, -22, 22, 24);
          g.fillStyle = '#71717a';
          g.fillRect(-11, -12, 22, 3);
          g.fillStyle = '#18181b';
          g.beginPath();
          g.ellipse(0, -22, 11, 5, 0, 0, Math.PI * 2);
          g.fill();
        });
        ctx.drawImage(sp.canvas, px + sp.offsetX, py + sp.offsetY);
      } else {
        const sp = getOrBuildPropSprite('campfire_base', 36, 18, -18, -8, (g) => {
          g.fillStyle = '#6e472b';
          g.fillRect(-13, -3, 26, 6);
          g.fillStyle = '#64748b';
          g.beginPath();
          g.arc(-11, 2, 4, 0, Math.PI * 2);
          g.moveTo(15, 2);
          g.arc(11, 2, 4, 0, Math.PI * 2);
          g.fill();
        });
        ctx.drawImage(sp.canvas, px + sp.offsetX, py + sp.offsetY);
      }
      // Dynamic flickering flames drawn live on top!
      const f = Math.sin(t * 14 + pr.phase) * 5;
      const baseY = pr.kind === 'fire_barrel' ? py - 21 : py - 4;
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(px - 10, baseY);
      ctx.lineTo(px, baseY - 23 - Math.max(0, f));
      ctx.lineTo(px + 10, baseY);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(px - 7, baseY);
      ctx.lineTo(px, baseY - 17 - Math.max(0, f * 0.7));
      ctx.lineTo(px + 7, baseY);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(px - 4, baseY);
      ctx.lineTo(px, baseY - 10 - f * 0.4);
      ctx.lineTo(px + 4, baseY);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'lamp': {
      const lc = pr.lightColor;
      const isCyan = lc !== undefined && lc.indexOf('56,189,248') >= 0;
      const isRed = !isCyan && lc !== undefined && lc.indexOf('239,68,68') >= 0;
      const lampColor = isCyan ? '#38bdf8' : isRed ? '#ef4444' : '#fbbf24';
      const coneCol = isCyan
        ? 'rgba(56,189,248,0.22)'
        : isRed
          ? 'rgba(239,68,68,0.22)'
          : 'rgba(251,191,36,0.20)';
      const spKey = isCyan ? 'lamp_cyan' : isRed ? 'lamp_red' : 'lamp_amber';

      const sp = getOrBuildPropSprite(spKey, 108, 108, -36, -76, (g) => {
        g.strokeStyle = INK;
        g.lineWidth = 6;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(2, -56);
        g.quadraticCurveTo(4, -68, 18, -64);
        g.stroke();
        g.strokeStyle = '#64748b';
        g.lineWidth = 3.2;
        g.stroke();

        g.fillStyle = coneCol;
        g.beginPath();
        g.moveTo(14, -62);
        g.lineTo(22, -62);
        g.lineTo(62, 16);
        g.lineTo(-24, 16);
        g.closePath();
        g.fill();
        drawEllipseGlowSprite(g, 18, 6, 44, 22, coneCol);

        g.fillStyle = lampColor;
        g.beginPath();
        g.arc(18, -62, 5.5, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.arc(18, -62, 2.5, 0, Math.PI * 2);
        g.fill();
      });
      ctx.drawImage(sp.canvas, px + sp.offsetX, py + sp.offsetY);
      break;
    }

    case 'fence_post': {
      const sp = getOrBuildPropSprite('fence_post', 20, 36, -10, -32, (g) => {
        g.fillStyle = '#364159';
        g.strokeStyle = INK;
        g.lineWidth = 1.2;
        g.fillRect(-5, -26, 10, 28);
        g.strokeRect(-5, -26, 10, 28);
        g.fillStyle = '#8b9ab5';
        g.fillRect(-6, -28, 12, 4);
      });
      ctx.drawImage(sp.canvas, px + sp.offsetX, py + sp.offsetY);
      break;
    }

    case 'crate': {
      const cw = pr.colW;
      const ch = pr.colH;
      const key = `crate_${Math.round(cw * 100)}_${Math.round(ch * 100)}`;
      const sp = getOrBuildPropSprite(key, 96, 84, -48, -56, (g) => {
        drawIsoBox(g, -cw * 0.5, -ch * 0.5, cw, ch, 24, '#d97706', '#78350f', '#b45309', INK);
        g.strokeStyle = '#fde68a';
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(-10, -14);
        g.lineTo(10, -14);
        g.moveTo(-9, -21);
        g.lineTo(9, -6);
        g.stroke();
      });
      ctx.drawImage(sp.canvas, px + sp.offsetX, py + sp.offsetY);
      if (pr.hp !== undefined && pr.maxHp !== undefined && pr.hp < pr.maxHp) {
        ctx.fillStyle = 'rgba(0,0,0,0.8)';
        ctx.fillRect(px - 12, py - 34, 24, 3.5);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(px - 12, py - 34, 24 * Math.max(0, pr.hp / pr.maxHp), 3.5);
      }
      break;
    }

    case 'fuel_drum': {
      const pulse = 0.5 + 0.5 * Math.sin(t * 5.2 + pr.phase);
      ctx.globalAlpha = 0.2 + pulse * 0.16;
      ctx.fillStyle = '#e11d48';
      ctx.beginPath();
      ctx.arc(px, py - 12, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      const sp = getOrBuildPropSprite('fuel_drum_base', 32, 42, -16, -34, (g) => {
        g.fillStyle = '#881337';
        g.fillRect(-11, -26, 7, 26);
        g.fillStyle = '#e11d48';
        g.fillRect(-4, -26, 9, 26);
        g.fillStyle = '#fb7185';
        g.fillRect(5, -26, 6, 26);
        g.strokeStyle = INK;
        g.lineWidth = 1.9;
        g.strokeRect(-11, -26, 22, 26);
        g.fillStyle = '#fbbf24';
        g.fillRect(-10, -16, 20, 4);
        g.fillStyle = '#e11d48';
        g.beginPath();
        g.ellipse(0, -26, 11, 5, 0, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.fillStyle = 'rgba(255,255,255,0.28)';
        g.fillRect(3, -24, 3, 22);
      });
      ctx.drawImage(sp.canvas, px + sp.offsetX, py + sp.offsetY);
      break;
    }

    case 'grass_tuft': {
      const sway = Math.sin(t * 2.8 + pr.phase) * 4.2;
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let b = -2; b <= 2; b++) {
        ctx.moveTo(px + b * 3, py);
        ctx.quadraticCurveTo(px + b * 3 + sway * 0.6, py - 7, px + b * 5 + sway, py - 14 - Math.abs(b) * 1.5);
      }
      ctx.stroke();
      break;
    }

    case 'monument_statue': {
      const sp = getMonumentStatueSprite();
      const dw = sp.drawW ?? sp.canvas.width;
      const dh = sp.drawH ?? sp.canvas.height;
      ctx.drawImage(sp.canvas, px + sp.offsetX, py + sp.offsetY, dw, dh);
      // Single free cached pulsing silver luminescence stamp across the engraved plaque
      const pulse = 0.1 + 0.08 * Math.sin(t * 1.45 + pr.phase);
      const prevA = ctx.globalAlpha;
      ctx.globalAlpha = prevA * pulse;
      drawEllipseGlowSprite(ctx, px + sp.rcx, py + sp.rcy, 108, 28, '#e2e8f0');
      ctx.globalAlpha = prevA;
      break;
    }
  }
}

function drawTurretIso(
  ctx: CanvasRenderingContext2D,
  tu: TurretUnit,
  t: number,
  skipShadow = false,
): void {
  const px = (tu.wx - tu.wy) * HALF_TW;
  const py = (tu.wx + tu.wy) * HALF_TH;
  if (!skipShadow) {
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath();
    ctx.ellipse(px, py + 3, 15, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(px, py - 18);
  ctx.lineTo(px - 12, py + 2);
  ctx.moveTo(px, py - 18);
  ctx.lineTo(px + 12, py + 2);
  ctx.moveTo(px, py - 18);
  ctx.lineTo(px, py + 6);
  ctx.stroke();
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.save();
  ctx.translate(px, py - 20);
  ctx.rotate(tu.angle);
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.fillRect(-10, -7.5, 20, 15);
  ctx.strokeRect(-10, -7.5, 20, 15);
  ctx.fillStyle = '#334155';
  ctx.fillRect(6, -3, 16, 6);
  ctx.fillStyle = Math.sin(t * 9) > 0 ? '#f43f5e' : '#22d3ee';
  ctx.beginPath();
  ctx.arc(3, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (tu.beamTimer > 0) {
    const tpx = (tu.targetWx - tu.targetWy) * HALF_TW;
    const tpy = (tu.targetWx + tu.targetWy) * HALF_TH;
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(px, py - 20);
    ctx.lineTo(tpx, tpy - 20);
    ctx.stroke();
    ctx.strokeStyle = '#fef2f2';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }
}

function drawAnimeNpcIso(
  ctx: CanvasRenderingContext2D,
  npc: AnimeNpcDef,
  talked: boolean,
  t: number,
  skipShadow = false,
): void {
  const px = (npc.wx - npc.wy) * HALF_TW;
  const py = (npc.wx + npc.wy) * HALF_TH;
  const bob = Math.sin(t * 2.9 + npc.wx) * 1.4;
  const breath = Math.sin(t * 2.9 + npc.wx) * 0.6;

  ctx.strokeStyle = npc.accentColor;
  ctx.globalAlpha = 0.32 + 0.26 * Math.sin(t * 3.5);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(px, py + 3, 24, 12, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  if (!skipShadow) {
    ctx.fillStyle = 'rgba(5, 8, 18, 0.56)';
    ctx.beginPath();
    ctx.ellipse(px, py + 4, 15, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(px, py + bob);

  if (npc.id === 'mira') {
    ctx.fillStyle = '#2e1065';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(-9, -40);
    ctx.lineTo(-12.5, -6);
    ctx.lineTo(12.5, -6);
    ctx.lineTo(9, -40);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (npc.id === 'victor') {
    ctx.fillStyle = '#1b1826';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(-9.5, -34);
    ctx.lineTo(-12, -5);
    ctx.lineTo(12, -5);
    ctx.lineTo(9.5, -34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (npc.id === 'hana') {
    ctx.fillStyle = '#8fa4bd';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-8.5, -45, 17, 16, 4);
    ctx.fill();
    ctx.stroke();
  }

  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.fillStyle = '#131926';
  ctx.beginPath();
  ctx.roundRect(-6.2, -16, 5, 16, 2);
  ctx.roundRect(1.2, -16, 5, 16, 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#334155';
  ctx.fillRect(-6, -4, 4.6, 3.6);
  ctx.fillRect(1.4, -4, 4.6, 3.6);

  ctx.fillStyle = shadeHex(npc.coatColor, 1.12);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-9.2, -37 - breath, 18.4, 22 + breath, 4);
  ctx.fill();
  ctx.fillStyle = shadeHex(npc.coatColor, 0.78);
  ctx.beginPath();
  ctx.roundRect(0.2, -36.5 - breath, 8.6, 21 + breath, [0, 3, 3, 0]);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-9.2, -37 - breath, 18.4, 22 + breath, 4);
  ctx.stroke();

  if (npc.id === 'hana') {
    ctx.fillStyle = '#0f766e';
    ctx.fillRect(-4, -36 - breath, 8, 20);
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(3.2, -30, 5, 2);
    ctx.fillRect(4.7, -31.5, 2, 5);
  } else if (npc.id === 'ren') {
    ctx.fillStyle = '#475748';
    ctx.fillRect(-7.5, -35 - breath, 15, 15);
    ctx.strokeRect(-7.5, -35 - breath, 15, 15);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-9, -35 - breath, 18, 2.5);
  } else if (npc.id === 'mira') {
    ctx.fillStyle = '#581c87';
    ctx.beginPath();
    ctx.moveTo(-8, -36 - breath);
    ctx.lineTo(0, -24 - breath);
    ctx.lineTo(8, -36 - breath);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.arc(0, -26 - breath, 2.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (npc.id === 'leo') {
    ctx.fillStyle = '#18181b';
    ctx.fillRect(-4, -35 - breath, 8, 19);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-8.5, -21, 17, 4);
  } else if (npc.id === 'victor') {
    ctx.fillStyle = '#be123c';
    ctx.fillRect(-6, -36 - breath, 4, 15);
    ctx.fillRect(2, -36 - breath, 4, 15);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-10, -37 - breath, 5, 3);
    ctx.fillRect(5, -37 - breath, 5, 3);
  }

  ctx.strokeStyle = npc.accentColor;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(8.2, -35 - breath);
  ctx.lineTo(8.2, -20);
  ctx.stroke();

  ctx.fillStyle = '#d9a788';
  ctx.fillRect(-2.4, -40 - breath, 4.8, 4.5);
  ctx.fillStyle = '#ffe3cf';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(-6.5, -51 - breath, 13, 12.5, 4.5);
  ctx.fill();
  ctx.fillStyle = '#e8bca0';
  ctx.fillRect(0.8, -49 - breath, 5.2, 9.5);
  ctx.beginPath();
  ctx.roundRect(-6.5, -51 - breath, 13, 12.5, 4.5);
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.fillRect(-4.1, -45.6 - breath, 2.7, 3.1);
  ctx.fillRect(1.5, -45.6 - breath, 2.7, 3.1);
  ctx.fillStyle = npc.accentColor;
  ctx.fillRect(-3.7, -44.6 - breath, 1.9, 1.8);
  ctx.fillRect(1.9, -44.6 - breath, 1.9, 1.8);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-3.8, -45.4 - breath, 1.1, 1.1);
  ctx.fillRect(1.8, -45.4 - breath, 1.1, 1.1);

  ctx.fillStyle = npc.hairColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-8, -48 - breath);
  ctx.lineTo(-6.5, -55.5 - breath);
  ctx.lineTo(0, -57.5 - breath);
  ctx.lineTo(6.5, -55 - breath);
  ctx.lineTo(8, -48 - breath);
  ctx.lineTo(3, -50 - breath);
  ctx.lineTo(0, -47.5 - breath);
  ctx.lineTo(-3, -50 - breath);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.48)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-4, -53.5 - breath);
  ctx.quadraticCurveTo(0, -55.5 - breath, 4, -53.5 - breath);
  ctx.stroke();

  if (npc.id === 'leo') {
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(-3.2, -52 - breath, 2.7, 0, Math.PI * 2);
    ctx.arc(3.2, -52 - breath, 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (npc.id === 'victor') {
    ctx.fillStyle = '#1e1b29';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.fillRect(-9, -56 - breath, 18, 5);
    ctx.strokeRect(-9, -56 - breath, 18, 5);
    ctx.fillStyle = '#be123c';
    ctx.fillRect(-8, -52 - breath, 16, 2);
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(0, -54 - breath, 1.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (npc.id === 'ren') {
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-7.5, -51 - breath, 15, 2.5);
  }

  ctx.restore();

  const qBob = Math.sin(t * 5) * 2.4;
  ctx.font = FONT_DISPLAY_11;
  ctx.textAlign = 'center';
  if (!talked) {
    ctx.fillStyle = '#090c14';
    ctx.beginPath();
    ctx.arc(px, py - 72 + qBob, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = npc.accentColor;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = npc.accentColor;
    ctx.fillText('!', px, py - 68 + qBob);
  }
  ctx.fillStyle = 'rgba(9, 12, 22, 0.88)';
  ctx.strokeStyle = npc.accentColor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(px - 25, py - 62, 50, 12, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = npc.accentColor;
  ctx.font = FONT_BODY_8;
  ctx.fillText(npc.shortName, px, py - 53.5);
  ctx.textAlign = 'left';
}

function drawSurvivorIso(
  ctx: CanvasRenderingContext2D,
  s: Survivor,
  t: number,
  skipShadow = false,
): void {
  const px = (s.wx - s.wy) * HALF_TW;
  const py = (s.wx + s.wy) * HALF_TH;
  const bob = Math.sin(t * 3 + s.phase) * 1.6;

  if (!skipShadow) {
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath();
    ctx.ellipse(px, py + 4, 13, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(px, py + bob);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-5, -13, 4.2, 14);
  ctx.fillRect(1, -13, 4.2, 14);
  const coats = ['#0284c7', '#16a34a', '#d97706', '#9333ea'];
  ctx.fillStyle = coats[s.variant % coats.length];
  ctx.beginPath();
  ctx.roundRect(-7.5, -31, 15, 19, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f2cbb0';
  ctx.beginPath();
  ctx.roundRect(-5.5, -42, 11, 11, 3.5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#292524';
  ctx.fillRect(-6, -44, 12, 4.5);
  ctx.restore();

  if (!s.rescued) {
    const pulse = 0.65 + 0.35 * Math.sin(t * 5);
    ctx.fillStyle = THEME.extractGreen;
    ctx.globalAlpha = pulse;
    ctx.font = FONT_DISPLAY_9;
    ctx.textAlign = 'center';
    ctx.fillText('HELP!', px, py - 51 + bob);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }
}

function drawPickupIso(
  ctx: CanvasRenderingContext2D,
  pk: Pickup,
  t: number,
  skipShadow = false,
): void {
  const px0 = (pk.wx - pk.wy) * HALF_TW;
  const py0 = (pk.wx + pk.wy) * HALF_TH;
  const bob = Math.sin(t * 3.5 + pk.phase) * 4;
  const glow = 0.6 + 0.4 * Math.sin(t * 4.5 + pk.phase);

  if (!skipShadow) {
    ctx.fillStyle = 'rgba(0,0,0,0.44)';
    ctx.beginPath();
    ctx.ellipse(px0, py0 + 4, 13, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const px = px0;
  const py = py0 - 10 + bob;

  if (pk.kind === 'ammo') {
    ctx.globalAlpha = 0.34 * glow;
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(px, py, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#4d7c0f';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.8;
    ctx.fillRect(px - 10, py - 6, 20, 12);
    ctx.strokeRect(px - 10, py - 6, 20, 12);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(px - 7, py - 2, 14, 4);
  } else if (pk.kind === 'medkit') {
    ctx.globalAlpha = 0.34 * glow;
    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.arc(px, py, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.fillRect(px - 10, py - 8, 20, 16);
    ctx.strokeRect(px - 10, py - 8, 20, 16);
    ctx.fillStyle = '#10b981';
    ctx.fillRect(px - 2.5, py - 5, 5, 10);
    ctx.fillRect(px - 5, py - 2.5, 10, 5);
  } else if (pk.kind === 'scrap') {
    ctx.globalAlpha = 0.3 * glow;
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(px, py, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(px, py - 8);
    ctx.lineTo(px + 9, py);
    ctx.lineTo(px, py + 8);
    ctx.lineTo(px - 9, py);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (pk.kind === 'herb') {
    ctx.globalAlpha = 0.34 * glow;
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.arc(px, py, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.ellipse(px - 4, py - 2, 6, 3.5, -0.6, 0, Math.PI * 2);
    ctx.ellipse(px + 4, py - 2, 6, 3.5, 0.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (pk.kind === 'core') {
    ctx.globalAlpha = 0.48 * glow;
    ctx.fillStyle = '#c084fc';
    ctx.beginPath();
    ctx.arc(px, py, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#e879f9';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px, py - 10);
    ctx.lineTo(px + 8, py);
    ctx.lineTo(px, py + 10);
    ctx.lineTo(px - 8, py);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (pk.kind === 'coin') {
    ctx.globalAlpha = 0.38 * glow;
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(px, py, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(px, py, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#78350f';
    ctx.font = FONT_DISPLAY_8;
    ctx.textAlign = 'center';
    ctx.fillText('G', px, py + 3);
    ctx.textAlign = 'left';
  } else if (pk.kind === 'shard') {
    ctx.globalAlpha = 0.44 * glow;
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.arc(px, py, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#22d3ee';
    ctx.strokeStyle = '#f0f9ff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px, py - 10);
    ctx.lineTo(px + 6, py - 1);
    ctx.lineTo(px, py + 9);
    ctx.lineTo(px - 6, py - 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (pk.kind === 'armor') {
    ctx.globalAlpha = 0.36 * glow;
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.arc(px, py, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#0ea5e9';
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(px, py - 9);
    ctx.lineTo(px + 8, py - 5);
    ctx.lineTo(px + 7, py + 4);
    ctx.lineTo(px, py + 9);
    ctx.lineTo(px - 7, py + 4);
    ctx.lineTo(px - 8, py - 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    const c = pk.kind === 'weapon' ? '#22d3ee' : '#f59e0b';
    ctx.fillStyle = pk.kind === 'weapon' ? 'rgba(34,211,238,0.42)' : 'rgba(245,158,11,0.42)';
    ctx.beginPath();
    ctx.arc(px, py, 23, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.fillRect(px - 11, py - 7, 22, 14);
    ctx.strokeRect(px - 11, py - 7, 22, 14);
    ctx.fillStyle = '#0f172a';
    ctx.font = FONT_DISPLAY_8;
    ctx.textAlign = 'center';
    ctx.fillText(pk.kind === 'weapon' ? 'WPN' : 'DOC', px, py + 3);
    ctx.textAlign = 'left';
  }
}

function drawEquippedWeaponIso(
  ctx: CanvasRenderingContext2D,
  wId: WeaponId,
  kick: number,
  muzzleFlash: boolean,
  reloading: boolean,
): void {
  const wDef = WEAPONS[wId];
  ctx.save();
  if (reloading) {
    ctx.rotate(0.45);
    ctx.translate(0, 3);
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;

  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.roundRect(1 + kick * 0.4, -3.5, 11, 6.2, 2.5);
  ctx.fill();
  ctx.stroke();

  let muzzleX = 24;
  if (wId === 'pistol') {
    ctx.fillStyle = '#475569';
    ctx.fillRect(8 + kick, -3.2, 15, 5.2);
    ctx.strokeRect(8 + kick, -3.2, 15, 5.2);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(9 + kick, -2.2, 13, 1.8);
    muzzleX = 24 + kick;
  } else if (wId === 'smg') {
    ctx.fillStyle = '#334155';
    ctx.fillRect(6 + kick, -3.8, 20, 6.2);
    ctx.strokeRect(6 + kick, -3.8, 20, 6.2);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(15 + kick, 1.8, 4.2, 6);
    ctx.strokeRect(15 + kick, 1.8, 4.2, 6);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(10 + kick, -5.2, 5, 2);
    muzzleX = 27 + kick;
  } else if (wId === 'shotgun') {
    ctx.fillStyle = '#92400e';
    ctx.fillRect(2 + kick, -2.6, 8, 5.6);
    ctx.strokeRect(2 + kick, -2.6, 8, 5.6);
    ctx.fillStyle = '#475569';
    ctx.fillRect(8 + kick, -3.4, 24, 5.8);
    ctx.strokeRect(8 + kick, -3.4, 24, 5.8);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(17 + kick, 0.8, 7.5, 3.2);
    ctx.strokeRect(17 + kick, 0.8, 7.5, 3.2);
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(12 + kick, -2.2, 19, 1.6);
    muzzleX = 33 + kick;
  } else {
    const rDef = RPG_WEAPONS[wId];
    if (rDef?.category === 'sword' || rDef?.category === 'axe' || rDef?.category === 'spear') {
      ctx.fillStyle = '#78350f';
      ctx.fillRect(4 + kick, -2, 8, 4);
      ctx.fillStyle = rDef.color;
      ctx.beginPath();
      ctx.moveTo(12 + kick, -2.5);
      ctx.lineTo(rDef.category === 'spear' ? 36 + kick : 28 + kick, 0);
      ctx.lineTo(12 + kick, 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      muzzleX = 30 + kick;
    } else if (rDef?.category === 'magic') {
      ctx.fillStyle = '#475569';
      ctx.fillRect(4 + kick, -1.8, 22, 3.6);
      ctx.fillStyle = rDef.color;
      ctx.beginPath();
      ctx.arc(28 + kick, 0, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      muzzleX = 33 + kick;
    } else if (rDef?.category === 'bow') {
      ctx.strokeStyle = rDef.color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(8 + kick, 0, 12, -1.1, 1.1);
      ctx.stroke();
      muzzleX = 24 + kick;
    } else {
      ctx.fillStyle = '#1e1b4b';
      ctx.beginPath();
      ctx.roundRect(5 + kick, -4.4, 29, 8, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = rDef?.color ?? '#22d3ee';
      ctx.fillRect(14 + kick, -2.4, 14, 3.4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(15 + kick, -1.3, 12, 1.2);
      ctx.fillStyle = '#a855f7';
      ctx.fillRect(11 + kick, -5.2, 12, 1.8);
      muzzleX = 35 + kick;
    }
  }

  if (muzzleFlash) {
    ctx.save();
    ctx.translate(muzzleX, -0.5);
    const rays = wId === 'shotgun' ? 8 : wId === 'bio_pulse' ? 6 : 5;
    const outerR = wId === 'shotgun' ? 20 : wId === 'bio_pulse' ? 16 : 13;
    const innerR = outerR * 0.34;
    ctx.fillStyle = wId === 'bio_pulse' ? '#22d3ee' : wDef.color;
    ctx.beginPath();
    for (let i = 0; i < rays * 2; i++) {
      const ang = (i * Math.PI) / rays;
      const r = i % 2 === 0 ? outerR : innerR;
      const x = Math.cos(ang) * r;
      const y = Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, wId === 'shotgun' ? 6.5 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function drawPlayerIso(
  ctx: CanvasRenderingContext2D,
  p: PlayerState,
  t: number,
  silhouette = false,
  skipShadow = false,
): void {
  const isoX = (p.wx - p.wy) * HALF_TW;
  const isoY = (p.wx + p.wy) * HALF_TH;
  const bp = getCharacterById(p.selectedSurvivorId) ?? getDefaultSurvivor();
  const speedRatio = p.actualSpeedRatio ?? Math.hypot(p.vx, p.vy) / 2.6;
  const moving = speedRatio > 0.08;
  const strideAmp = Math.min(1.35, speedRatio);
  const bob = moving
    ? Math.abs(Math.sin(p.walkAnim)) * -2.6 * strideAmp
    : Math.sin(t * 2.8) * 0.9;
  const facingLeft = Math.cos(p.aimScreenAngle) < -0.1;
  const leanAmount = moving ? Math.min(0.13, Math.max(0, (speedRatio - 0.35) * 0.1)) : 0;
  const lean = facingLeft ? -leanAmount : leanAmount;
  const flash = p.hurtFlashTimer > 0 && Math.floor(p.hurtFlashTimer * 30) % 2 === 0;

  if (silhouette) {
    ctx.save();
    ctx.translate(isoX, isoY + bob);
    ctx.globalAlpha = 0.88;
    ctx.strokeStyle = bp.accentColor || '#22d3ee';
    ctx.fillStyle = 'rgba(34, 211, 238, 0.22)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, -45, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-10, -37, 20, 24, 5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-6.5, -13, 5, 13, 2);
    ctx.roundRect(1.5, -13, 5, 13, 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.arc(0, -45, 9.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (!skipShadow) {
    ctx.fillStyle = 'rgba(4, 7, 16, 0.62)';
    ctx.beginPath();
    ctx.ellipse(isoX, isoY + 4, 17, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(isoX, isoY + bob);

  ctx.strokeStyle = p.dodgeTimer > 0 ? '#22d3ee' : bp.accentColor;
  ctx.globalAlpha = p.dodgeTimer > 0 ? 0.95 : 0.52;
  ctx.lineWidth = p.dodgeTimer > 0 ? 2.6 : 1.5;
  ctx.beginPath();
  ctx.ellipse(0, 1 - bob * 0.3, 15, 7.2, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  if (p.dodgeTimer > 0) {
    ctx.scale(1.12, 0.84);
    ctx.rotate(facingLeft ? -0.68 : 0.68);
  } else {
    ctx.rotate(lean);
  }

  if (p.scarfChain && p.scarfChain.length > 1) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 8.5;
    ctx.beginPath();
    ctx.moveTo(p.scarfChain[0].x, p.scarfChain[0].y - 35);
    for (let i = 1; i < p.scarfChain.length; i++) {
      ctx.lineTo(p.scarfChain[i].x, p.scarfChain[i].y - 35);
    }
    ctx.stroke();
    ctx.strokeStyle = flash ? '#ffffff' : bp.accentColor;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  const animState = p.meleeTimer > 0 ? 'attack' : moving ? 'walk' : 'idle';
  drawModularEntity(
    ctx,
    bp,
    0,
    0,
    p.aimScreenAngle,
    animState,
    moving ? p.walkAnim * 0.28 : t,
    flash,
    1,
    1.05,
  );

  ctx.translate(0, -26);
  const kick = -p.recoilOffset;
  if (p.meleeTimer > 0) {
    const mp = 1 - p.meleeTimer / 0.2;
    ctx.rotate(p.meleeAngle - 0.9 + mp * 1.9);
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(6, -2);
    ctx.lineTo(26, -1);
    ctx.lineTo(21, 3.5);
    ctx.lineTo(6, 2.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.rotate(p.aimScreenAngle);
    drawEquippedWeaponIso(
      ctx,
      p.activeWeapon,
      kick,
      p.muzzleFlashTimer > 0,
      p.reloadTimer > 0,
    );
  }
  ctx.restore();

  if (p.reloadTimer > 0 && p.reloadDuration > 0) {
    const pct = 1 - p.reloadTimer / p.reloadDuration;
    ctx.strokeStyle = 'rgba(0,0,0,0.72)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(isoX, isoY - 68, 9.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = THEME.ammoGold;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(isoX, isoY - 68, 9.5, -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2);
    ctx.stroke();
  }
}

function drawMerchantIso(
  ctx: CanvasRenderingContext2D,
  m: MerchantNpcDef,
  t: number,
  skipShadow = false,
): void {
  const px = (m.wx - m.wy) * HALF_TW;
  const py = (m.wx + m.wy) * HALF_TH;
  const bob = Math.sin(t * 2.5 + m.wx) * 1.2;

  ctx.strokeStyle = m.accentColor;
  ctx.globalAlpha = 0.4 + 0.25 * Math.sin(t * 3.8);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(px, py + 3, 22, 11, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  if (!skipShadow) {
    ctx.fillStyle = 'rgba(4,7,16,0.55)';
    ctx.beginPath();
    ctx.ellipse(px, py + 4, 14, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(px, py + bob);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-5.5, -14, 4.5, 14);
  ctx.fillRect(1, -14, 4.5, 14);
  ctx.fillStyle = m.coatColor;
  ctx.beginPath();
  ctx.roundRect(-9, -35, 18, 22, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f2cbb0';
  ctx.beginPath();
  ctx.roundRect(-6, -47, 12, 12, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = m.hairColor;
  ctx.fillRect(-7, -50, 14, 5.5);
  ctx.strokeRect(-7, -50, 14, 5.5);
  ctx.restore();

  ctx.fillStyle = 'rgba(9, 12, 22, 0.9)';
  ctx.strokeStyle = m.accentColor;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(px - 28, py - 64, 56, 13, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = m.accentColor;
  ctx.font = FONT_DISPLAY_8;
  ctx.textAlign = 'center';
  ctx.fillText(m.shortName, px, py - 55);
  ctx.textAlign = 'left';
}

function drawCompanionIso(ctx: CanvasRenderingContext2D, co: CompanionEntity): void {
  const tpl = getCompanionById(co.id);
  if (!tpl) return;
  const px = (co.wx - co.wy) * HALF_TW;
  const py = (co.wx + co.wy) * HALF_TH;
  const bob = Math.abs(Math.sin(co.walkAnim)) * -2;

  ctx.strokeStyle = tpl.accentColor;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(px, py + 3, 14, 7, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.translate(px, py + bob);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-4.5, -13, 4, 13);
  ctx.fillRect(0.8, -13, 4, 13);
  ctx.fillStyle = tpl.coatColor;
  ctx.beginPath();
  ctx.roundRect(-7.5, -31, 15, 19, 3.5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f2cbb0';
  ctx.beginPath();
  ctx.roundRect(-5, -42, 10, 11, 3.5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = tpl.hairColor;
  ctx.fillRect(-6, -44, 12, 4.5);
  ctx.restore();

  if (co.beamTimer > 0) {
    const tpx = (co.targetWx - co.targetWy) * HALF_TW;
    const tpy = (co.targetWx + co.targetWy) * HALF_TH;
    ctx.strokeStyle = tpl.accentColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px, py - 22);
    ctx.lineTo(tpx, tpy - 20);
    ctx.stroke();
  }
}

function drawSpiritOrbIso(ctx: CanvasRenderingContext2D, orb: SpiritOrbEntity, t: number): void {
  const px = (orb.wx - orb.wy) * HALF_TW;
  const py = (orb.wx + orb.wy) * HALF_TH;
  const col = ELEMENT_COLORS[orb.element];
  const floatY = py - 38 + Math.sin(t * 5 + orb.angle) * 5;
  drawGlowSprite(ctx, px, floatY, 22, ORB_GLOW_INNER[orb.element], undefined, 0.5, ORB_GLOW_OUTER[orb.element]);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px, floatY, 6, 0, Math.PI * 2);
  ctx.fill();

  if (orb.beamTimer > 0) {
    const tpx = (orb.targetWx - orb.targetWy) * HALF_TW;
    const tpy = (orb.targetWx + orb.targetWy) * HALF_TH;
    ctx.strokeStyle = col;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(px, floatY);
    ctx.lineTo(tpx, tpy - 18);
    ctx.stroke();
  }
}

function drawZombieIso(
  ctx: CanvasRenderingContext2D,
  z: Zombie,
  t: number,
  skipShadow = false,
): void {
  const isoX = (z.wx - z.wy) * HALF_TW;
  const isoY = (z.wx + z.wy) * HALF_TH;
  if (z.kind === 'monster' && z.monsterId) {
    const mBp = getMonsterById(z.monsterId);
    if (mBp) {
      const moving = z.vx * z.vx + z.vy * z.vy > 0.0256;
      const anim = z.attackLungeTimer > 0 ? 'attack' : moving ? 'move' : 'idle';
      const facingLeft = Math.cos(z.facingScreenAngle) < 0;
      const expTele = z.explosiveTimer && z.explosiveTimer > 0 ? Math.min(1, z.explosiveTimer / 1.05) : 0;
      drawMonsterEntity(
        ctx,
        mBp,
        isoX,
        isoY,
        anim,
        t + z.phase,
        facingLeft,
        z.hitFlashTimer > 0,
        expTele,
        skipShadow,
      );
      if (!z.isBoss && z.hp < z.maxHp) {
        const hbw = Math.max(28, 30 * mBp.sizeScale);
        const pct = Math.max(0, z.hp / z.maxHp);
        const bx = isoX - hbw * 0.5;
        const by = isoY - 48 * mBp.sizeScale - (mBp.locomotion === 'fly' ? 16 : 0);
        ctx.fillStyle = 'rgba(9,12,22,0.85)';
        ctx.fillRect(bx - 1, by - 1, hbw + 2, 5.5);
        ctx.fillStyle = ELEMENT_COLORS[mBp.element];
        ctx.fillRect(bx, by, hbw * pct, 3.5);
      }
      if (z.slowTimer && z.slowTimer > 0) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(isoX, isoY + 2, 18, 9, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (z.poisonTimer && z.poisonTimer > 0) {
        ctx.fillStyle = '#4ade80';
        ctx.font = FONT_DISPLAY_8;
        ctx.textAlign = 'center';
        ctx.fillText('PSN', isoX, isoY - 56);
        ctx.textAlign = 'left';
      }
      void ELEMENT_SHORT;
      return;
    }
  }
  const bp = z.blueprintId ? getCharacterById(z.blueprintId) : undefined;
  const scaleOverride = z.kind === 'boss' ? 1.24 : z.kind === 'mutant' ? 1.08 : 1.02;
  const visualScale = (bp?.heightScale ?? 1.0) * scaleOverride;

  if (z.isBoss && z.slamTelegraphTimer > 0) {
    const prog = 1 - z.slamTelegraphTimer / (z.rageMode ? 0.68 : 0.9);
    ctx.globalAlpha = (z.rageMode ? 0.12 : 0.10) + prog * 0.14;
    ctx.fillStyle = z.rageMode ? '#e11d48' : '#7c3aed';
    ctx.beginPath();
    ctx.ellipse(isoX, isoY, Math.max(1, 152 * Math.max(0.2, prog)), Math.max(1, 76 * Math.max(0.2, prog)), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = z.rageMode ? '#fb7185' : '#c084fc';
    ctx.lineWidth = 4.2;
    ctx.stroke();
  }

  if (z.kind === 'hunter' && z.leapTelegraphTimer > 0) {
    const prog = 1 - z.leapTelegraphTimer / 0.45;
    ctx.globalAlpha = 0.5 + prog * 0.5;
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(isoX, isoY, Math.max(1, 20 + prog * 22), Math.max(1, 10 + prog * 11), 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  if (!skipShadow) {
    ctx.fillStyle = 'rgba(4, 7, 16, 0.58)';
    ctx.beginPath();
    ctx.ellipse(isoX, isoY + 4, Math.max(8, 15.5 * visualScale), Math.max(4, 7.8 * visualScale), 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const flash = z.hitFlashTimer > 0;
  const lunge = z.attackLungeTimer > 0 ? 9 : 0;
  const drawX = isoX + Math.cos(z.facingScreenAngle) * lunge;
  const drawY = isoY + Math.sin(z.facingScreenAngle) * lunge * 0.5;

  if (z.kind === 'mutant' || z.kind === 'boss' || z.kind === 'hunter') {
    const glow = 0.25 + 0.16 * Math.sin(t * 6.5 + z.phase);
    const rAura = Math.max(14, 28 * visualScale);
    const auraColor =
      z.kind === 'hunter'
        ? '#22d3ee'
        : z.kind === 'boss' && z.rageMode
          ? '#e11d48'
          : '#8b5cf6';
    const prevA = ctx.globalAlpha;
    ctx.globalAlpha = prevA * Math.min(0.65, glow + (z.kind === 'boss' && z.rageMode ? 0.18 : 0.06));
    drawGlowSprite(ctx, drawX, drawY - 24 * visualScale, rAura, auraColor);
    ctx.globalAlpha = prevA;
  }

  if ((z.kind === 'runner' || z.kind === 'hunter') && z.vx * z.vx + z.vy * z.vy > 1.21) {
    ctx.strokeStyle = z.kind === 'hunter' ? 'rgba(34,211,238,0.55)' : 'rgba(225,29,72,0.52)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(drawX - 22, drawY - 28);
    ctx.lineTo(drawX - 4, drawY - 28);
    ctx.moveTo(drawX - 26, drawY - 18);
    ctx.lineTo(drawX - 6, drawY - 18);
    ctx.stroke();
  }

  if (bp) {
    const moving = z.vx * z.vx + z.vy * z.vy > 0.0324;
    const animState = z.attackLungeTimer > 0 ? 'attack' : moving ? 'walk' : 'idle';
    drawModularEntity(
      ctx,
      bp,
      drawX,
      drawY,
      z.facingScreenAngle,
      animState,
      z.walkAnim * 0.25 + z.phase * 0.1,
      flash,
      1,
      scaleOverride,
    );
  } else {
    ctx.fillStyle = flash ? '#ffffff' : '#8ca382';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(drawX - 10, drawY - 40, 20, 40, 4);
    ctx.fill();
    ctx.stroke();
  }

  if (!z.isBoss && z.hp < z.maxHp) {
    const hbw = Math.max(28, 30 * visualScale);
    const pct = Math.max(0, z.hp / z.maxHp);
    const prevLag = zombieHpLagMap.get(z.id) ?? z.maxHp;
    const nextLag = prevLag > z.hp ? Math.max(z.hp, prevLag - z.maxHp * 0.65 * 0.016) : z.hp;
    zombieHpLagMap.set(z.id, nextLag);
    zombieHpSeenStamp.set(z.id, lagPruneStamp);
    const lagPct = Math.max(pct, nextLag / z.maxHp);

    const bx = isoX - hbw / 2;
    const by = isoY - 56 * visualScale;
    ctx.fillStyle = 'rgba(9, 12, 22, 0.85)';
    ctx.beginPath();
    ctx.roundRect(bx - 1, by - 1, hbw + 2, 6, 3);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.roundRect(bx, by, hbw * lagPct, 4, 2);
    ctx.fill();
    ctx.fillStyle =
      z.kind === 'hunter'
        ? THEME.bioCyan
        : z.kind === 'mutant'
          ? THEME.bioViolet
          : THEME.hazardRed;
    ctx.beginPath();
    ctx.roundRect(bx, by, hbw * pct, 4, 2);
    ctx.fill();
  }
}

function drawSafeHouseRing(ctx: CanvasRenderingContext2D, sh: SafeHouse, t: number): void {
  const px = (sh.doorWx - sh.doorWy) * HALF_TW;
  const py = (sh.doorWx + sh.doorWy) * HALF_TH;
  const pulse = 0.55 + 0.35 * Math.sin(t * 3.5);
  ctx.globalAlpha = pulse;
  ctx.strokeStyle = sh.claimed ? '#10b981' : '#fbbf24';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(px, py, 48, 24, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/**
 * Single batched ground-plane contact shadow pass across all queued props & characters.
 * Cuts ~60-120 individual shadow fill() calls per frame down to 2 crisp batched fills!
 */
function drawBatchedShadows(
  ctx: CanvasRenderingContext2D,
  items: RenderQueue['items'],
  count: number,
): void {
  // Pass 1: Props, turrets, survivors, pickups (~0.48 alpha)
  ctx.fillStyle = 'rgba(5, 8, 18, 0.48)';
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const it = items[i];
    if (it.kind === RenderKind.Prop) {
      const pr = it.ref as Prop;
      const sx = (pr.wx - pr.wy) * HALF_TW;
      const sy = (pr.wx + pr.wy) * HALF_TH + 3;
      const rx = Math.max(8, pr.colW * 34);
      const ry = Math.max(4, pr.colH * 17);
      ctx.moveTo(sx + rx, sy);
      ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
    } else if (it.kind === RenderKind.Turret) {
      const tu = it.ref as TurretUnit;
      const sx = (tu.wx - tu.wy) * HALF_TW;
      const sy = (tu.wx + tu.wy) * HALF_TH + 3;
      ctx.moveTo(sx + 15, sy);
      ctx.ellipse(sx, sy, 15, 7.5, 0, 0, Math.PI * 2);
    } else if (it.kind === RenderKind.Survivor) {
      const sv = it.ref as Survivor;
      const sx = (sv.wx - sv.wy) * HALF_TW;
      const sy = (sv.wx + sv.wy) * HALF_TH + 4;
      ctx.moveTo(sx + 13, sy);
      ctx.ellipse(sx, sy, 13, 6.5, 0, 0, Math.PI * 2);
    } else if (it.kind === RenderKind.Pickup) {
      const pk = it.ref as Pickup;
      const sx = (pk.wx - pk.wy) * HALF_TW;
      const sy = (pk.wx + pk.wy) * HALF_TH + 4;
      ctx.moveTo(sx + 13, sy);
      ctx.ellipse(sx, sy, 13, 6, 0, 0, Math.PI * 2);
    }
  }
  ctx.fill();

  // Pass 2: Characters, NPCs, merchants, zombies & monsters (~0.57 alpha)
  ctx.fillStyle = 'rgba(4, 7, 16, 0.57)';
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const it = items[i];
    if (it.kind === RenderKind.Zombie) {
      const z = it.ref as Zombie;
      const sx = (z.wx - z.wy) * HALF_TW;
      const sy = (z.wx + z.wy) * HALF_TH + 4;
      if (z.kind === 'monster' && z.monsterId) {
        const mBp = getMonsterById(z.monsterId);
        if (mBp) {
          const s = Math.max(0.72, Math.min(1.85, mBp.sizeScale));
          const ss = mBp.locomotion === 'fly' ? 0.72 : 1.0;
          const rx = Math.max(0.5, 16 * s * ss);
          const ry = Math.max(0.5, 8 * s * ss);
          ctx.moveTo(sx + rx, sy);
          ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
          continue;
        }
      }
      const bp = z.blueprintId ? getCharacterById(z.blueprintId) : undefined;
      const scaleOverride = z.kind === 'boss' ? 1.24 : z.kind === 'mutant' ? 1.08 : 1.02;
      const visualScale = (bp?.heightScale ?? 1.0) * scaleOverride;
      const rx = Math.max(8, 15.5 * visualScale);
      const ry = Math.max(4, 7.8 * visualScale);
      ctx.moveTo(sx + rx, sy);
      ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
    } else if (it.kind === RenderKind.Player) {
      const p = it.ref as PlayerState;
      const sx = (p.wx - p.wy) * HALF_TW;
      const sy = (p.wx + p.wy) * HALF_TH + 4;
      ctx.moveTo(sx + 17, sy);
      ctx.ellipse(sx, sy, 17, 8.5, 0, 0, Math.PI * 2);
    } else if (it.kind === RenderKind.Npc) {
      const npc = it.ref as AnimeNpcDef;
      const sx = (npc.wx - npc.wy) * HALF_TW;
      const sy = (npc.wx + npc.wy) * HALF_TH + 4;
      ctx.moveTo(sx + 15, sy);
      ctx.ellipse(sx, sy, 15, 7.5, 0, 0, Math.PI * 2);
    } else if (it.kind === RenderKind.Merchant) {
      const m = it.ref as MerchantNpcDef;
      const sx = (m.wx - m.wy) * HALF_TW;
      const sy = (m.wx + m.wy) * HALF_TH + 4;
      ctx.moveTo(sx + 14, sy);
      ctx.ellipse(sx, sy, 14, 7, 0, 0, Math.PI * 2);
    } else if (it.kind === RenderKind.WorshipMonster) {
      const wm = it.ref as WorshipMonster;
      const sx = (wm.wx - wm.wy) * HALF_TW;
      const sy = (wm.wx + wm.wy) * HALF_TH + (wm.pose === 'prone' ? 2 : 3);
      const ws = Math.max(0.75, Math.min(1.25, wm.heightScale));
      const rx = wm.pose === 'prone' ? 26 * ws : 18 * ws;
      const ry = wm.pose === 'prone' ? 10 * ws : 8.5 * ws;
      ctx.moveTo(sx + rx, sy);
      ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
    }
  }
  ctx.fill();
}

/**
 * Legible twilight lighting + dynamic muzzle flash illumination + colored neon/siren pools!
 * Uses cached radial cutout mask, cached cutout cone mask, cached full-res flashlight cone,
 * and a SINGLE additive `'lighter'` blend pass per frame!
 */
function drawLightingAndAtmosphere(
  ctx: CanvasRenderingContext2D,
  sim: WorldSim,
  canvasW: number,
  canvasH: number,
  zoom: number,
  minCx: number,
  maxCx: number,
  minCy: number,
  maxCy: number,
): void {
  const sunWave = Math.sin(sim.dayTime * Math.PI * 2);
  const darknessAlpha = Math.max(0.14, Math.min(0.32, 0.23 - sunWave * 0.09));

  const scale = 0.5;
  const lw = Math.max(1, Math.floor(canvasW * scale));
  const lh = Math.max(1, Math.floor(canvasH * scale));
  if (!cachedLightCanvas) cachedLightCanvas = document.createElement('canvas');
  if (cachedLightCanvas.width !== lw || cachedLightCanvas.height !== lh) {
    cachedLightCanvas.width = lw;
    cachedLightCanvas.height = lh;
  }
  const lctx = cachedLightCanvas.getContext('2d');
  if (!lctx) return;

  lctx.globalCompositeOperation = 'source-over';
  lctx.clearRect(0, 0, lw, lh);
  lctx.globalAlpha =
    sim.weather === 'crimson'
      ? Math.min(0.36, darknessAlpha + 0.06)
      : darknessAlpha;
  lctx.fillStyle = sim.weather === 'crimson' ? '#300c22' : '#0b0f1d';
  lctx.fillRect(0, 0, lw, lh);
  lctx.globalAlpha = 1;

  lctx.globalCompositeOperation = 'destination-out';
  const mask = getCutoutMaskSprite();

  const p = sim.player;
  const pIsoX = (p.wx - p.wy) * HALF_TW;
  const pIsoY = (p.wx + p.wy) * HALF_TH;
  const plx = ((pIsoX - sim.camIsoX) * zoom + canvasW * 0.5) * scale;
  const ply = ((pIsoY - sim.camIsoY) * zoom + canvasH * 0.5) * scale;
  const flicker = p.flashlightFlicker > 0 && Math.random() < 0.45 ? 0.65 : 1.0;

  // Player ambient cutout via cached mask sprite
  const ambR = Math.max(14, getConfig('ambientGlowRadius') * zoom * scale * 1.28);
  lctx.drawImage(mask, plx - ambR, ply - 10 - ambR, ambR * 2, ambR * 2);

  // Cached flashlight cutout cone (ZERO clip/arc/save/restore per frame!)
  const range = Math.max(24, getConfig('flashlightRange') * zoom * scale * flicker);
  const halfAng = (getConfig('flashlightHalfAngleDeg') * Math.PI) / 180;
  const cutoutCone = getCachedCutoutCone(halfAng);
  lctx.translate(plx, ply - 10);
  lctx.rotate(p.aimScreenAngle);
  lctx.drawImage(cutoutCone, 0, -range, range, range * 2);
  lctx.setTransform(1, 0, 0, 1, 0, 0);

  // Chunk-indexed visible lit props scan (O(visible) instead of whole 128x128 city!)
  visibleLitProps.length = 0;
  const propChunks = sim.map.propChunks;
  for (let cy = minCy; cy <= maxCy; cy++) {
    const row = propChunks[cy];
    if (!row) continue;
    for (let cx = minCx; cx <= maxCx; cx++) {
      const pList = row[cx];
      if (!pList) continue;
      for (let i = 0; i < pList.length; i++) {
        const pr = pList[i];
        if (!pr.lightRadius || pr.destroyed) continue;
        const isoX = (pr.wx - pr.wy) * HALF_TW;
        const isoY = (pr.wx + pr.wy) * HALF_TH;
        const lpx = ((isoX - sim.camIsoX) * zoom + canvasW * 0.5) * scale;
        const lpy = ((isoY - sim.camIsoY) * zoom + canvasH * 0.5) * scale;
        if (lpx < -160 || lpx > lw + 160 || lpy < -160 || lpy > lh + 160) continue;
        visibleLitProps.push(pr);
        const pulse = 1 + Math.sin(sim.globalTime * 6 + pr.phase) * 0.08;
        const r = Math.max(10, pr.lightRadius * zoom * scale * pulse);
        lctx.drawImage(mask, lpx - r, lpy - 8 - r, r * 2, r * 2);
      }
    }
  }

  if (sim.player.safeHouseUpgrades.lights) {
    for (let i = 0; i < sim.map.safeHouses.length; i++) {
      const sh = sim.map.safeHouses[i];
      if (!sh.claimed) continue;
      const isoX = (sh.doorWx - sh.doorWy) * HALF_TW;
      const isoY = (sh.doorWx + sh.doorWy) * HALF_TH;
      const spx = ((isoX - sim.camIsoX) * zoom + canvasW * 0.5) * scale;
      const spy = ((isoY - sim.camIsoY) * zoom + canvasH * 0.5) * scale;
      if (spx < -200 || spx > lw + 200 || spy < -200 || spy > lh + 200) continue;
      const sr = Math.max(20, 290 * zoom * scale);
      lctx.drawImage(mask, spx - sr, spy - 8 - sr, sr * 2, sr * 2);
    }
  }

  ctx.drawImage(cachedLightCanvas, 0, 0, canvasW, canvasH);

  // SINGLE additive `'lighter'` pass for flashlight beam, muzzle flash & colored halos!
  ctx.globalCompositeOperation = 'lighter';
  const fX = plx / scale;
  const fY = (ply - 10) / scale;
  const fR = Math.max(24, getConfig('flashlightRange') * zoom * flicker);
  const coneSprite = getCachedLightCone(halfAng);
  ctx.save();
  ctx.translate(fX, fY);
  ctx.rotate(p.aimScreenAngle);
  ctx.drawImage(coneSprite, 0, -fR, fR, fR * 2);
  ctx.restore();

  if (p.muzzleFlashTimer > 0) {
    const mx = fX + Math.cos(p.aimScreenAngle) * 28 * zoom;
    const my = fY + Math.sin(p.aimScreenAngle) * 28 * zoom;
    const mR = (p.activeWeapon === 'shotgun' ? 190 : p.activeWeapon === 'bio_pulse' ? 165 : 135) * zoom;
    drawGlowSprite(
      ctx,
      mx,
      my,
      mR,
      p.activeWeapon === 'bio_pulse'
        ? 'rgba(34, 211, 238, 0.42)'
        : 'rgba(254, 240, 138, 0.38)',
    );
  }

  for (let i = 0; i < visibleLitProps.length; i++) {
    const pr = visibleLitProps[i];
    const isoX = (pr.wx - pr.wy) * HALF_TW;
    const isoY = (pr.wx + pr.wy) * HALF_TH;
    const sx = (isoX - sim.camIsoX) * zoom + canvasW * 0.5;
    const sy = (isoY - sim.camIsoY) * zoom + canvasH * 0.5 - 12 / scale;
    if (sx < -220 || sx > canvasW + 220 || sy < -220 || sy > canvasH + 220) continue;

    let col = pr.lightColor;
    if (pr.kind === 'cruiser') {
      const flash = Math.sin(sim.globalTime * 9.5 + pr.phase) > 0;
      col = flash ? 'rgba(239, 68, 68, 0.34)' : 'rgba(59, 130, 246, 0.38)';
    }
    if (!col) continue;
    const r = Math.max(8, (pr.lightRadius ?? 120) * zoom * 0.94);
    drawGlowSprite(ctx, sx, sy, r, col);
  }
  ctx.globalCompositeOperation = 'source-over';
}

function drawWeatherAndFog(
  ctx: CanvasRenderingContext2D,
  sim: WorldSim,
  canvasW: number,
  canvasH: number,
): void {
  ctx.drawImage(getMoonlightShaftSprite(canvasW, canvasH), 0, 0);

  const fogCount = sim.weather === 'fog' ? 5 : 3;
  const fogAlpha = sim.weather === 'fog' ? 0.14 : 0.06;
  const prevA = ctx.globalAlpha;
  ctx.globalAlpha = prevA * fogAlpha;
  for (let i = 0; i < fogCount; i++) {
    const fx = ((sim.globalTime * (18 + i * 7) + i * 360) % (canvasW + 640)) - 320;
    const fy = 95 + i * (canvasH / (fogCount + 0.5));
    const col =
      sim.weather === 'crimson'
        ? 'rgb(192, 60, 120)'
        : i % 2 === 0
          ? 'rgb(120, 175, 235)'
          : 'rgb(155, 115, 235)';
    drawGlowSprite(ctx, fx, fy, 320, col);
  }
  ctx.globalAlpha = prevA;

  // Batched diagonal rain streaks in a single draw call!
  if (sim.weather === 'rain' || sim.weather === 'clear') {
    ctx.strokeStyle =
      sim.weather === 'rain'
        ? 'rgba(186, 230, 253, 0.34)'
        : 'rgba(186, 230, 253, 0.13)';
    ctx.lineWidth = sim.weather === 'rain' ? 1.35 : 1;
    ctx.beginPath();
    const t = sim.globalTime;
    const count =
      sim.perfMode === 'balanced'
        ? sim.weather === 'rain' ? 48 : 16
        : sim.weather === 'rain' ? 115 : 36;
    const wSpan = canvasW + 140;
    const hSpan = canvasH + 100;
    for (let i = 0; i < count; i++) {
      const rx = ((i * 97 + t * 460) % wSpan) - 70;
      const ry = ((i * 61 + t * 790) % hSpan) - 50;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 10, ry + 28);
    }
    ctx.stroke();
  }

  if (sim.weather === 'crimson') {
    ctx.fillStyle = 'rgba(153, 27, 27, 0.14)';
    ctx.fillRect(0, 0, canvasW, canvasH);
  }
}

function drawCompassPointers(
  ctx: CanvasRenderingContext2D,
  sim: WorldSim,
  canvasW: number,
  canvasH: number,
  zoom: number,
): void {
  const pad = 42;
  const cx = canvasW * 0.5;
  const cy = canvasH * 0.5;
  const pulse = 0.65 + 0.35 * Math.sin(sim.globalTime * 5.2);

  const drawEdge = (wx: number, wy: number, color: string, label: string) => {
    const isoX = (wx - wy) * HALF_TW;
    const isoY = (wx + wy) * HALF_TH;
    const sx = (isoX - sim.camIsoX) * zoom + cx;
    const sy = (isoY - sim.camIsoY) * zoom + cy;
    if (sx > 65 && sx < canvasW - 65 && sy > 75 && sy < canvasH - 80) return;
    const ang = Math.atan2(sy - cy, sx - cx);
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    const scale = Math.min(
      Math.abs(cos) > 0.001 ? (canvasW * 0.5 - pad) / Math.abs(cos) : Infinity,
      Math.abs(sin) > 0.001 ? (canvasH * 0.5 - pad - 24) / Math.abs(sin) : Infinity,
    );
    const ax = cx + cos * scale;
    const ay = cy + sin * scale;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.globalAlpha = pulse;
    ctx.rotate(ang);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-7, -7);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-7, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = color;
    ctx.font = FONT_BODY_9;
    ctx.textAlign = 'center';
    ctx.fillText(label, ax, ay + 16);
    ctx.textAlign = 'left';
  };

  let raidDist: WorldSim['districts'][number] | undefined;
  for (let i = 0; i < sim.districts.length; i++) {
    if (sim.districts[i].status === 'raid') {
      raidDist = sim.districts[i];
      break;
    }
  }
  if (raidDist) {
    drawEdge(
      raidDist.startX + raidDist.size * 0.5,
      raidDist.startY + raidDist.size * 0.5,
      '#f59e0b',
      'RAID',
    );
  }
  const lab = sim.districts[11];
  if (lab && !lab.bossDefeated && sim.activeDistrictId !== 11) {
    drawEdge(sim.map.bossSpawn.wx, sim.map.bossSpawn.wy, '#a855f7', 'LAB');
  }
}

export function drawIsometricWorld(
  ctx: CanvasRenderingContext2D,
  sim: WorldSim,
  canvasW: number,
  canvasH: number,
  mouseScreenX: number,
  mouseScreenY: number,
  showReticle: boolean,
  isPlaying: boolean,
  lastFrameMs = 16.6,
): void {
  const perfOn = perfMonitor.enabled;
  const renderT0 = perfOn ? performance.now() : 0;

  if (!ctx.imageSmoothingEnabled) ctx.imageSmoothingEnabled = true;
  if ('imageSmoothingQuality' in ctx && ctx.imageSmoothingQuality !== 'high') {
    ctx.imageSmoothingQuality = 'high';
  }

  if (sim.globalTime < lastRenderClock) lastRenderClock = sim.globalTime;
  if (sim.globalTime < lastFrameTime) lastFrameTime = sim.globalTime;
  const dtAlpha =
    lastFrameTime > 0 ? Math.min(0.1, Math.max(0.008, sim.globalTime - lastFrameTime)) : 0.016;
  lastFrameTime = sim.globalTime;
  renderFrameStamp++;

  if (sim.globalTime - lastRenderClock > 5) {
    lastRenderClock = sim.globalTime;
    const prevStamp = lagPruneStamp;
    lagPruneStamp++;
    zombieHpSeenStamp.forEach((stamp, id) => {
      if (stamp < prevStamp) {
        zombieHpSeenStamp.delete(id);
        zombieHpLagMap.delete(id);
      }
    });
  }

  const zoom = getViewportZoom(canvasW, canvasH, sim.cameraZoom);
  let shakeX = 0;
  let shakeY = 0;
  if (sim.shakeTime > 0 && sim.shakeMagnitude > 0) {
    shakeX = (Math.random() - 0.5) * 2 * sim.shakeMagnitude;
    shakeY = (Math.random() - 0.5) * 2 * sim.shakeMagnitude;
  }

  const camIsoX = sim.camIsoX - shakeX;
  const camIsoY = sim.camIsoY - shakeY;

  if (!cachedBgGrad || cachedBgGrad.ctx !== ctx || cachedBgGrad.h !== canvasH) {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, canvasH);
    bgGrad.addColorStop(0, '#121933');
    bgGrad.addColorStop(1, '#0e1324');
    cachedBgGrad = {ctx, h: canvasH, grad: bgGrad};
  }
  ctx.fillStyle = cachedBgGrad.grad;
  ctx.fillRect(0, 0, canvasW, canvasH);

  const viewWorldW = canvasW / zoom;
  const viewWorldH = canvasH / zoom;
  const padTiles = Math.max(5, Math.ceil(4.5 / Math.max(0.5, zoom)));
  const bounds = getVisibleTileBounds(
    camIsoX - viewWorldW * 0.5,
    camIsoY - viewWorldH * 0.5,
    viewWorldW,
    viewWorldH + 180,
    sim.map.cols,
    sim.map.rows,
    padTiles,
  );

  const minCx = Math.max(0, Math.floor(bounds.minX / sim.map.chunkSize));
  const maxCx = Math.min(sim.map.chunkCols - 1, Math.floor(bounds.maxX / sim.map.chunkSize));
  const minCy = Math.max(0, Math.floor(bounds.minY / sim.map.chunkSize));
  const maxCy = Math.min(sim.map.chunkRows - 1, Math.floor(bounds.maxY / sim.map.chunkSize));

  ctx.save();
  ctx.translate(canvasW * 0.5, canvasH * 0.5);
  ctx.scale(zoom, zoom);
  ctx.translate(-camIsoX, -camIsoY);

  // 1. Full-Resolution Static Ground Chunk Blitting
  let visChunks = 0;
  for (let cy = minCy; cy <= maxCy; cy++) {
    for (let cx = minCx; cx <= maxCx; cx++) {
      const chunkSprite = getGroundChunkSprite(sim, cx, cy);
      if (chunkSprite.canvas.width > 0) {
        ctx.drawImage(chunkSprite.canvas, chunkSprite.originIsoX, chunkSprite.originIsoY);
        visChunks++;
      }
    }
  }
  lastVisibleChunks = visChunks;

  // Smart spare-budget prefetch: warm at most 1 adjacent ground chunk when moving steadily & lastFrameMs < 11ms
  if (hasPrevCam && lastFrameMs < 11 && lastFrameMs > 0) {
    const camDx = sim.camIsoX - prevCamIsoX;
    const camDy = sim.camIsoY - prevCamIsoY;
    if (camDx * camDx + camDy * camDy > 1.0) {
      const leadX = (camDx / HALF_TW + camDy / HALF_TH) * 0.5;
      const leadY = (camDy / HALF_TH - camDx / HALF_TW) * 0.5;
      let targetCx = -1;
      let targetCy = -1;
      if (Math.abs(leadX) >= Math.abs(leadY)) {
        targetCx = leadX > 0 ? Math.min(sim.map.chunkCols - 1, maxCx + 1) : Math.max(0, minCx - 1);
        targetCy = (minCy + maxCy) >> 1;
      } else {
        targetCx = (minCx + maxCx) >> 1;
        targetCy = leadY > 0 ? Math.min(sim.map.chunkRows - 1, maxCy + 1) : Math.max(0, minCy - 1);
      }
      if (targetCx >= 0 && targetCy >= 0) {
        const prefKey = (targetCy << 8) | targetCx;
        if (!groundChunkCache.has(prefKey)) {
          getGroundChunkSprite(sim, targetCx, targetCy);
        }
      }
    }
  }
  prevCamIsoX = sim.camIsoX;
  prevCamIsoY = sim.camIsoY;
  hasPrevCam = true;

  // 2. Reflective wet puddles + batched specular highlights + animated raindrop splash rings
  const gTime = sim.globalTime;
  visiblePuddles.length = 0;
  let lastFill = '';
  let lastAlpha = 1;
  for (let cy = minCy; cy <= maxCy; cy++) {
    const pRow = sim.map.puddleChunks[cy];
    if (!pRow) continue;
    for (let cx = minCx; cx <= maxCx; cx++) {
      const pList = pRow[cx];
      if (!pList) continue;
      for (let i = 0; i < pList.length; i++) {
        const pd = pList[i];
        if (
          pd.wx < bounds.minX - 1 ||
          pd.wx > bounds.maxX + 1 ||
          pd.wy < bounds.minY - 1 ||
          pd.wy > bounds.maxY + 1
        ) {
          continue;
        }
        visiblePuddles.push(pd);
        const px = (pd.wx - pd.wy) * HALF_TW;
        const py = (pd.wx + pd.wy) * HALF_TH;
        const shimmer = 0.8 + 0.2 * Math.sin(gTime * 3.2 + pd.phase);
        const rx = Math.max(2, pd.rx * 42);
        const ry = Math.max(1, pd.ry * 21);

        if (lastFill !== pd.tint) {
          ctx.fillStyle = pd.tint;
          lastFill = pd.tint;
        }
        if (Math.abs(lastAlpha - shimmer) >= 0.005) {
          ctx.globalAlpha = shimmer;
          lastAlpha = shimmer;
        }
        ctx.beginPath();
        ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  if (visiblePuddles.length > 0) {
    // Batch ALL specular puddle highlight ellipses in 1 single fill()!
    if (lastAlpha !== 1) {
      ctx.globalAlpha = 1;
      lastAlpha = 1;
    }
    ctx.fillStyle = 'rgba(224, 242, 254, 0.26)';
    lastFill = 'rgba(224, 242, 254, 0.26)';
    ctx.beginPath();
    for (let i = 0; i < visiblePuddles.length; i++) {
      const pd = visiblePuddles[i];
      const px = (pd.wx - pd.wy) * HALF_TW;
      const py = (pd.wx + pd.wy) * HALF_TH;
      const rx = Math.max(2, pd.rx * 42);
      const ry = Math.max(1, pd.ry * 21);
      const hx = px - rx * 0.14;
      const hy = py - ry * 0.1;
      ctx.moveTo(hx + rx * 0.45, hy);
      ctx.ellipse(hx, hy, rx * 0.45, ry * 0.28, -0.1, 0, Math.PI * 2);
    }
    ctx.fill();

    // Splash rings with hoisted strokeStyle & lineWidth
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 1.25;
    for (let i = 0; i < visiblePuddles.length; i++) {
      const pd = visiblePuddles[i];
      const px = (pd.wx - pd.wy) * HALF_TW;
      const py = (pd.wx + pd.wy) * HALF_TH;
      const rx = Math.max(2, pd.rx * 42);
      const ry = Math.max(1, pd.ry * 21);
      const rProg = (gTime * 1.45 + pd.phase) % 1;
      const a = (1 - rProg) * 0.54;
      if (Math.abs(lastAlpha - a) >= 0.005) {
        ctx.globalAlpha = a;
        lastAlpha = a;
      }
      ctx.beginPath();
      ctx.ellipse(
        px,
        py,
        Math.max(1, rProg * rx * 0.88),
        Math.max(0.5, rProg * ry * 0.88),
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    }
    if (lastAlpha !== 1) {
      ctx.globalAlpha = 1;
      lastAlpha = 1;
    }
  }

  // 3. Ground decals & batched spinning ejected brass casings (ZERO save/restore!)
  for (let i = 0; i < sim.decals.length; i++) {
    const d = sim.decals[i];
    if (d.wx < bounds.minX || d.wx > bounds.maxX || d.wy < bounds.minY || d.wy > bounds.maxY) {
      continue;
    }
    const px = (d.wx - d.wy) * HALF_TW;
    const py = (d.wx + d.wy) * HALF_TH;
    if (Math.abs(lastAlpha - d.alpha) >= 0.005) {
      ctx.globalAlpha = d.alpha;
      lastAlpha = d.alpha;
    }
    if (lastFill !== d.color) {
      ctx.fillStyle = d.color;
      lastFill = d.color;
    }
    ctx.beginPath();
    ctx.ellipse(px, py, Math.max(1, d.radius * 28), Math.max(1, d.radius * 14), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (lastAlpha !== 1) {
    ctx.globalAlpha = 1;
    lastAlpha = 1;
  }

  if (sim.shells.length > 0) {
    ctx.fillStyle = THEME.ammoGold;
    lastFill = THEME.ammoGold;
    // Batch all solid gold casings (life >= 0.5) into 1 single fill()!
    ctx.beginPath();
    let hasSolid = false;
    for (let i = 0; i < sim.shells.length; i++) {
      const s = sim.shells[i];
      if (s.life < 0.5) continue;
      hasSolid = true;
      const px = (s.wx - s.wy) * HALF_TW;
      const py = (s.wx + s.wy) * HALF_TH;
      const ca = Math.cos(s.angle);
      const sa = Math.sin(s.angle);
      const dx1 = ca * 2.8;
      const dy1 = sa * 2.8;
      const dx2 = -sa * 1.1;
      const dy2 = ca * 1.1;
      ctx.moveTo(px - dx1 - dx2, py - dy1 - dy2);
      ctx.lineTo(px + dx1 - dx2, py + dy1 - dy2);
      ctx.lineTo(px + dx1 + dx2, py + dy1 + dy2);
      ctx.lineTo(px - dx1 + dx2, py - dy1 + dy2);
      ctx.closePath();
    }
    if (hasSolid) ctx.fill();

    // Draw fading casings cleanly without save/restore
    for (let i = 0; i < sim.shells.length; i++) {
      const s = sim.shells[i];
      if (s.life >= 0.5) continue;
      const px = (s.wx - s.wy) * HALF_TW;
      const py = (s.wx + s.wy) * HALF_TH;
      const a = Math.max(0, s.life / 0.5);
      if (Math.abs(lastAlpha - a) >= 0.005) {
        ctx.globalAlpha = a;
        lastAlpha = a;
      }
      const ca = Math.cos(s.angle);
      const sa = Math.sin(s.angle);
      const dx1 = ca * 2.8;
      const dy1 = sa * 2.8;
      const dx2 = -sa * 1.1;
      const dy2 = ca * 1.1;
      ctx.beginPath();
      ctx.moveTo(px - dx1 - dx2, py - dy1 - dy2);
      ctx.lineTo(px + dx1 - dx2, py + dy1 - dy2);
      ctx.lineTo(px + dx1 + dx2, py + dy1 + dy2);
      ctx.lineTo(px - dx1 + dx2, py - dy1 + dy2);
      ctx.closePath();
      ctx.fill();
    }
    if (lastAlpha !== 1) {
      ctx.globalAlpha = 1;
      lastAlpha = 1;
    }
  }

  // 4. Safe house interaction rings & sound ripples
  for (let i = 0; i < sim.map.safeHouses.length; i++) {
    const sh = sim.map.safeHouses[i];
    if (
      sh.doorWx < bounds.minX - 2 ||
      sh.doorWx > bounds.maxX + 2 ||
      sh.doorWy < bounds.minY - 2 ||
      sh.doorWy > bounds.maxY + 2
    ) {
      continue;
    }
    drawSafeHouseRing(ctx, sh, gTime);
  }

  for (let i = 0; i < sim.soundRipples.length; i++) {
    const r = sim.soundRipples[i];
    const px = (r.wx - r.wy) * HALF_TW;
    const py = (r.wx + r.wy) * HALF_TH;
    ctx.strokeStyle = r.color;
    ctx.globalAlpha = r.alpha;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(
      px,
      py,
      Math.max(0, r.radius * HALF_TW),
      Math.max(0, r.radius * HALF_TH),
      0,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  lastAlpha = 1;

  // 5. ZERO-CLOSURE Flat Reusable Painter's Sort Queue (wx + wy)
  renderQueue.reset();
  let playerOccluded = false;

  for (let i = 0; i < sim.map.bunkers.length; i++) {
    const bk = sim.map.bunkers[i];
    if (bk.wx < bounds.minX - 2 || bk.wx > bounds.maxX + 2 || bk.wy < bounds.minY - 2 || bk.wy > bounds.maxY + 2) continue;
    renderQueue.push(RenderKind.Bunker, isoDepth(bk.wx, bk.wy, -0.4), bk);
  }

  const alphaLerpRate = 1 - Math.exp(-9.5 * dtAlpha);
  const stamp = renderFrameStamp;
  let visBuildings = 0;
  for (let cy = minCy; cy <= maxCy; cy++) {
    const bRow = sim.map.buildingChunks[cy];
    if (!bRow) continue;
    for (let cx = minCx; cx <= maxCx; cx++) {
      const bList = bRow[cx];
      if (!bList) continue;
      for (let i = 0; i < bList.length; i++) {
        const b = bList[i];
        if (seenBuildingStamp.get(b.id) === stamp) continue;
        seenBuildingStamp.set(b.id, stamp);
        if (
          b.wx + b.w < bounds.minX - 4 ||
          b.wx > bounds.maxX + 4 ||
          b.wy + b.h < bounds.minY - 4 ||
          b.wy > bounds.maxY + 4
        ) {
          continue;
        }
        const occluding = buildingOccludesPlayer(b, sim.player);
        const targetAlpha = occluding ? 0.37 : 1.0;
        const prevAlpha = buildingAlphaMap.get(b.id) ?? 1.0;
        const nextAlpha = prevAlpha + (targetAlpha - prevAlpha) * alphaLerpRate;
        if (Math.abs(nextAlpha - 1.0) < 0.01) {
          buildingAlphaMap.delete(b.id);
        } else {
          buildingAlphaMap.set(b.id, nextAlpha);
        }
        if (occluding || nextAlpha < 0.85) {
          playerOccluded = true;
        }
        const bAlpha = Math.max(0.34, Math.min(1.0, nextAlpha));
        renderQueue.push(
          RenderKind.Building,
          isoDepth(b.wx + b.w, b.wy + b.h, 0.25),
          b,
          0,
          bAlpha,
        );
        visBuildings++;
      }
    }
  }
  lastVisibleBuildings = visBuildings;

  for (let cy = minCy; cy <= maxCy; cy++) {
    const pRow = sim.map.propChunks[cy];
    if (!pRow) continue;
    for (let cx = minCx; cx <= maxCx; cx++) {
      const pList = pRow[cx];
      if (!pList) continue;
      for (let i = 0; i < pList.length; i++) {
        const pr = pList[i];
        if (pr.destroyed) continue;
        if (pr.wx < bounds.minX - 2 || pr.wx > bounds.maxX + 2 || pr.wy < bounds.minY - 2 || pr.wy > bounds.maxY + 2) continue;
        renderQueue.push(
          RenderKind.Prop,
          isoDepth(pr.wx, pr.wy, pr.kind === 'campfire' ? -0.1 : 0.08),
          pr,
        );
      }
    }
  }

  for (let i = 0; i < sim.pickups.length; i++) {
    const pk = sim.pickups[i];
    if (pk.wx < bounds.minX - 1 || pk.wx > bounds.maxX + 1 || pk.wy < bounds.minY - 1 || pk.wy > bounds.maxY + 1) continue;
    renderQueue.push(RenderKind.Pickup, isoDepth(pk.wx, pk.wy, -0.05), pk);
  }

  for (let i = 0; i < sim.map.survivors.length; i++) {
    const sv = sim.map.survivors[i];
    if (sv.wx < bounds.minX - 2 || sv.wx > bounds.maxX + 2 || sv.wy < bounds.minY - 2 || sv.wy > bounds.maxY + 2) continue;
    renderQueue.push(RenderKind.Survivor, isoDepth(sv.wx, sv.wy, 0.05), sv);
  }

  for (let i = 0; i < sim.turrets.length; i++) {
    const tu = sim.turrets[i];
    if (tu.wx < bounds.minX - 2 || tu.wx > bounds.maxX + 2 || tu.wy < bounds.minY - 2 || tu.wy > bounds.maxY + 2) continue;
    renderQueue.push(RenderKind.Turret, isoDepth(tu.wx, tu.wy, 0.06), tu);
  }

  for (let i = 0; i < ANIME_NPCS.length; i++) {
    const npc = ANIME_NPCS[i];
    if (npc.wx < bounds.minX - 2 || npc.wx > bounds.maxX + 2 || npc.wy < bounds.minY - 2 || npc.wy > bounds.maxY + 2) continue;
    const talked = sim.player.talkedNpcIds.includes(npc.id) ? 1 : 0;
    renderQueue.push(RenderKind.Npc, isoDepth(npc.wx, npc.wy, 0.055), npc, i, talked);
  }

  for (let i = 0; i < MERCHANT_NPCS.length; i++) {
    const m = MERCHANT_NPCS[i];
    if (m.wx < bounds.minX - 2 || m.wx > bounds.maxX + 2 || m.wy < bounds.minY - 2 || m.wy > bounds.maxY + 2) continue;
    renderQueue.push(RenderKind.Merchant, isoDepth(m.wx, m.wy, 0.055), m);
  }

  if (sim.companion) {
    renderQueue.push(
      RenderKind.Companion,
      isoDepth(sim.companion.wx, sim.companion.wy, 0.058),
      sim.companion,
    );
  }

  for (let i = 0; i < sim.spiritOrbs.length; i++) {
    const orb = sim.spiritOrbs[i];
    renderQueue.push(RenderKind.SpiritOrb, isoDepth(orb.wx, orb.wy, 0.12), orb);
  }

  for (let i = 0; i < sim.zombiePool.length; i++) {
    const z = sim.zombiePool[i];
    if (!z.active) continue;
    if (z.wx < bounds.minX - 2 || z.wx > bounds.maxX + 2 || z.wy < bounds.minY - 2 || z.wy > bounds.maxY + 2) continue;
    renderQueue.push(RenderKind.Zombie, isoDepth(z.wx, z.wy, 0.05), z);
  }

  for (let i = 0; i < sim.worshipMonsters.length; i++) {
    const wm = sim.worshipMonsters[i];
    if (wm.wx < bounds.minX - 2 || wm.wx > bounds.maxX + 2 || wm.wy < bounds.minY - 2 || wm.wy > bounds.maxY + 2) continue;
    renderQueue.push(RenderKind.WorshipMonster, isoDepth(wm.wx, wm.wy, 0.052), wm);
  }

  renderQueue.push(RenderKind.Player, isoDepth(sim.player.wx, sim.player.wy, 0.06), sim.player);

  const sortT0 = perfOn ? performance.now() : 0;
  renderQueue.sort();
  if (perfOn) perfMonitor.recordSortMs(performance.now() - sortT0);

  const items = renderQueue.items;
  const count = renderQueue.count;

  // Batched grounded elliptical contact shadows (2 fill calls instead of ~60-120!)
  drawBatchedShadows(ctx, items, count);

  for (let i = 0; i < count; i++) {
    const it = items[i];
    switch (it.kind) {
      case RenderKind.Bunker:
        drawBunkerHatch(ctx, it.ref as Bunker, gTime);
        break;
      case RenderKind.Building:
        if (it.extra < 0.995) {
          ctx.globalAlpha = it.extra;
          drawBuildingIso(ctx, it.ref as Building, sim);
          ctx.globalAlpha = 1;
        } else {
          drawBuildingIso(ctx, it.ref as Building, sim);
        }
        break;
      case RenderKind.Prop:
        drawPropIso(ctx, it.ref as Prop, gTime, true);
        break;
      case RenderKind.Pickup:
        drawPickupIso(ctx, it.ref as Pickup, gTime, true);
        break;
      case RenderKind.Survivor:
        drawSurvivorIso(ctx, it.ref as Survivor, gTime, true);
        break;
      case RenderKind.Turret:
        drawTurretIso(ctx, it.ref as TurretUnit, gTime, true);
        break;
      case RenderKind.Npc:
        drawAnimeNpcIso(ctx, it.ref as AnimeNpcDef, it.extra === 1, gTime, true);
        break;
      case RenderKind.Merchant:
        drawMerchantIso(ctx, it.ref as MerchantNpcDef, gTime, true);
        break;
      case RenderKind.Companion:
        drawCompanionIso(ctx, it.ref as CompanionEntity);
        break;
      case RenderKind.SpiritOrb:
        drawSpiritOrbIso(ctx, it.ref as SpiritOrbEntity, gTime);
        break;
      case RenderKind.Zombie:
        drawZombieIso(ctx, it.ref as Zombie, gTime, true);
        break;
      case RenderKind.WorshipMonster: {
        const wm = it.ref as WorshipMonster;
        drawWorshipMonster(
          ctx,
          wm,
          (wm.wx - wm.wy) * HALF_TW,
          (wm.wx + wm.wy) * HALF_TH,
          gTime,
          true,
        );
        break;
      }
      case RenderKind.Player:
        drawPlayerIso(ctx, it.ref as PlayerState, gTime, false, true);
        break;
    }
  }

  // Dodge afterimage ghosts
  for (let i = 0; i < sim.afterimages.length; i++) {
    const ai = sim.afterimages[i];
    const pIsoX = (ai.wx - ai.wy) * HALF_TW;
    const pIsoY = (ai.wx + ai.wy) * HALF_TH;
    const alpha = Math.max(0, (ai.life / ai.maxLife) * 0.52);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.roundRect(pIsoX - 8.5, pIsoY - 38, 17, 30, 5);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(pIsoX, pIsoY - 45, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  if (sim.afterimages.length > 0) ctx.globalAlpha = 1;

  // Multi-layered curved crescent anime slash ribbon + spark motes
  for (let i = 0; i < sim.slashArcs.length; i++) {
    const sa = sim.slashArcs[i];
    const pIsoX = (sa.wx - sa.wy) * HALF_TW;
    const pIsoY = (sa.wx + sa.wy) * HALF_TH;
    const prog = 1 - sa.life / sa.maxLife;
    const alpha = Math.max(0, 1 - prog);
    ctx.save();
    ctx.translate(pIsoX, pIsoY - 26);
    ctx.rotate(sa.angle);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#0ea5e9';
    ctx.lineWidth = 16 * (1 - prog * 0.55);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 44 + prog * 18, -1.18, 1.18);
    ctx.stroke();
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 9 * (1 - prog * 0.55);
    ctx.beginPath();
    ctx.arc(0, 0, 47 + prog * 16, -1.05, 1.05);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.arc(0, 0, 51 + prog * 14, -0.82, 0.82);
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    for (let k = -1; k <= 1; k++) {
      const ang = k * 0.65;
      const rr = 54 + prog * 24;
      const mx = Math.cos(ang) * rr;
      const my = Math.sin(ang) * rr;
      ctx.moveTo(mx + 2.2 * alpha, my);
      ctx.arc(mx, my, 2.2 * alpha, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.restore();
  }

  // Layered explosion / EMP shockwave rings
  for (let i = 0; i < sim.shockwaves.length; i++) {
    const sw = sim.shockwaves[i];
    const pIsoX = (sw.wx - sw.wy) * HALF_TW;
    const pIsoY = (sw.wx + sw.wy) * HALF_TH;
    const ratio = Math.max(0, sw.life / sw.maxLife);
    if (ratio > 0.7) {
      ctx.globalAlpha = (ratio - 0.7) * 2.4;
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.ellipse(pIsoX, pIsoY, Math.max(2, sw.radius * 34), Math.max(1, sw.radius * 17), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = ratio;
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = 7 * ratio + 1.5;
    ctx.beginPath();
    ctx.ellipse(pIsoX, pIsoY, Math.max(1, sw.radius * 52), Math.max(1, sw.radius * 26), 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  if (playerOccluded) {
    drawPlayerIso(ctx, sim.player, gTime, true, true);
  }

  // 6. Batched glowing bullet tracer ribbons (outer pass + single batched white core pass!)
  if (sim.bullets.length > 0) {
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.42;
    let lastStroke = '';
    let lastWidth = -1;
    for (let i = 0; i < sim.bullets.length; i++) {
      const b = sim.bullets[i];
      const p0x = (b.prevWx - b.prevWy) * HALF_TW;
      const p0y = (b.prevWx + b.prevWy) * HALF_TH - 25;
      const p1x = (b.wx - b.wy) * HALF_TW;
      const p1y = (b.wx + b.wy) * HALF_TH - 25;
      const w = b.width * 2.6;
      if (lastStroke !== b.color) {
        ctx.strokeStyle = b.color;
        lastStroke = b.color;
      }
      if (lastWidth !== w) {
        ctx.lineWidth = w;
        lastWidth = w;
      }
      ctx.beginPath();
      ctx.moveTo(p0x, p0y);
      ctx.lineTo(p1x, p1y);
      ctx.stroke();
    }

    // Batch white inner cores in 1 single beginPath()/stroke() call!
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < sim.bullets.length; i++) {
      const b = sim.bullets[i];
      ctx.moveTo((b.prevWx - b.prevWy) * HALF_TW, (b.prevWx + b.prevWy) * HALF_TH - 25);
      ctx.lineTo((b.wx - b.wy) * HALF_TW, (b.wx + b.wy) * HALF_TH - 25);
    }
    ctx.stroke();
  }

  // 7. Sparks, embers & smoke plumes (style/alpha deduplicated!)
  if (sim.particles.length > 0) {
    let pLastFill = '';
    let pLastAlpha = 1;
    for (let i = 0; i < sim.particles.length; i++) {
      const pt = sim.particles[i];
      const px = (pt.wx - pt.wy) * HALF_TW;
      const py = (pt.wx + pt.wy) * HALF_TH - pt.wz;
      if (Math.abs(pLastAlpha - pt.alpha) >= 0.005) {
        ctx.globalAlpha = pt.alpha;
        pLastAlpha = pt.alpha;
      }
      if (pLastFill !== pt.color) {
        ctx.fillStyle = pt.color;
        pLastFill = pt.color;
      }
      const sz = Math.max(1, pt.size) * 0.58;
      ctx.beginPath();
      ctx.arc(px, py, sz, 0, Math.PI * 2);
      ctx.fill();
    }
    if (pLastAlpha !== 1) ctx.globalAlpha = 1;
  }

  ctx.restore();

  // 8. Legible twilight lighting + dynamic muzzle flash illumination (single additive pass!)
  drawLightingAndAtmosphere(ctx, sim, canvasW, canvasH, zoom, minCx, maxCx, minCy, maxCy);

  // 9. Atmospheric light shafts, fog bands & batched diagonal rain
  drawWeatherAndFog(ctx, sim, canvasW, canvasH);

  // 10. Floating styled combat text with crisp dark outline
  if (sim.floatingTexts.length > 0) {
    ctx.save();
    ctx.translate(canvasW * 0.5, canvasH * 0.5);
    ctx.scale(zoom, zoom);
    ctx.translate(-camIsoX, -camIsoY);
    ctx.font = FONT_DISPLAY_13;
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#090c14';
    ctx.lineWidth = 3.2;
    let ftLastFill = '';
    let ftLastAlpha = 1;
    for (let i = 0; i < sim.floatingTexts.length; i++) {
      const ft = sim.floatingTexts[i];
      const px = (ft.wx - ft.wy) * HALF_TW;
      const py = (ft.wx + ft.wy) * HALF_TH - ft.wz;
      const a = Math.max(0, Math.min(1, ft.life / 0.4));
      if (Math.abs(ftLastAlpha - a) >= 0.005) {
        ctx.globalAlpha = a;
        ftLastAlpha = a;
      }
      ctx.strokeText(ft.text, px, py);
      if (ftLastFill !== ft.color) {
        ctx.fillStyle = ft.color;
        ftLastFill = ft.color;
      }
      ctx.fillText(ft.text, px, py);
    }
    if (ftLastAlpha !== 1) ctx.globalAlpha = 1;
    ctx.restore();
  }

  // 11. Cached edge vignette + low-HP crimson heartbeat pulse
  ctx.drawImage(getCoolVignetteSprite(canvasW, canvasH), 0, 0);

  const lowHpRatio =
    sim.player.hp < sim.player.maxHp * 0.35
      ? (1 - sim.player.hp / (sim.player.maxHp * 0.35)) *
        (0.45 + 0.35 * Math.sin(gTime * 8))
      : 0;
  const dangerAlpha = Math.max(
    lowHpRatio,
    sim.nearZombieDanger * 0.34,
    sim.player.hurtFlashTimer > 0 ? 0.5 : 0,
  );
  if (isPlaying && dangerAlpha > 0.02) {
    ctx.globalAlpha = Math.min(0.68, dangerAlpha);
    ctx.drawImage(getDangerVignetteSprite(canvasW, canvasH), 0, 0);
    ctx.globalAlpha = 1;
  }

  // 12. Off-screen objective arrows
  if (isPlaying) {
    drawCompassPointers(ctx, sim, canvasW, canvasH, zoom);
  }

  // 13. Desktop Aim Reticle & Hit-Marker
  if (isPlaying && showReticle) {
    const hit = sim.hitMarkerTimer > 0;
    ctx.strokeStyle = hit ? THEME.hazardRed : THEME.ammoGold;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(mouseScreenX, mouseScreenY, hit ? 11 : 8, 0, Math.PI * 2);
    ctx.moveTo(mouseScreenX - 14, mouseScreenY);
    ctx.lineTo(mouseScreenX - 5, mouseScreenY);
    ctx.moveTo(mouseScreenX + 5, mouseScreenY);
    ctx.lineTo(mouseScreenX + 14, mouseScreenY);
    ctx.moveTo(mouseScreenX, mouseScreenY - 14);
    ctx.lineTo(mouseScreenX, mouseScreenY - 5);
    ctx.moveTo(mouseScreenX, mouseScreenY + 5);
    ctx.lineTo(mouseScreenX, mouseScreenY + 14);
    ctx.stroke();
  }

  if (perfOn) {
    perfMonitor.recordRenderMs(performance.now() - renderT0);
  }
}
