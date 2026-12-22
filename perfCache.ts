// tslint:disable
/* eslint-disable */
/**
 * Zero-allocation performance helpers & full-resolution offscreen sprite caches
 * for Dead Zone. Preserves 100% visual fidelity while eliminating per-frame GC
 * churn, gradient creation overhead, shadowBlur GPU stalls, and O(N^2) queries.
 */

import {HudSnapshot} from './types';

// ============================================================================
// 1. FULL-RESOLUTION CACHED RADIAL GLOW & MASK SPRITES (LRU-bounded)
// ============================================================================

const MAX_GLOW_CACHE = 96;
const glowCache = new Map<string, HTMLCanvasElement>();
/** Zero-string-concat fast path for standard 128px single-stop glow sprites */
const defaultGlowCache = new Map<string, HTMLCanvasElement>();
let lastGlowKey = '';
let lastGlowCanvas: HTMLCanvasElement | null = null;
let lastDefaultColor = '';
let lastDefaultCanvas: HTMLCanvasElement | null = null;
let cutoutMaskCanvas: HTMLCanvasElement | null = null;
let moonlightShaftCache: {w: number; h: number; canvas: HTMLCanvasElement} | null = null;
let coolVignetteCache: {w: number; h: number; canvas: HTMLCanvasElement} | null = null;
let dangerVignetteCache: {w: number; h: number; canvas: HTMLCanvasElement} | null = null;

// Primitive telemetry counters (zero-allocation hit/miss & VRAM estimate tracking)
let glowCacheHits = 0;
let glowCacheMisses = 0;
let glowMapEstBytes = 0;

export function releaseOffscreenCanvas(c: HTMLCanvasElement | null | undefined): void {
  if (!c) return;
  c.width = 0;
  c.height = 0;
}

function evictLruCanvasIfNeeded(map: Map<string, HTMLCanvasElement>, max: number): void {
  while (map.size >= max) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) break;
    const oldCanvas = map.get(oldest);
    if (oldCanvas) {
      glowMapEstBytes = Math.max(0, glowMapEstBytes - oldCanvas.width * oldCanvas.height * 4);
    }
    if (oldest === lastGlowKey) {
      lastGlowKey = '';
      lastGlowCanvas = null;
    }
    if (oldest === lastDefaultColor) {
      lastDefaultColor = '';
      lastDefaultCanvas = null;
    }
    releaseOffscreenCanvas(oldCanvas);
    map.delete(oldest);
  }
}

/**
 * Returns a cached crisp radial glow sprite fading from `innerColor` to `outerColor`.
 * Drawn with `drawImage` at any target radius for pixel-accurate soft bloom with
 * zero per-frame `ctx.createRadialGradient()` or string-key allocations.
 */
export function getGlowSprite(
  innerColor: string,
  midColor?: string,
  midStop = 0.5,
  outerColor = 'rgba(0,0,0,0)',
  size = 128,
): HTMLCanvasElement {
  // Fast zero-allocation path for standard 128px radial glows
  if (size === 128 && midColor === undefined && outerColor === 'rgba(0,0,0,0)') {
    if (innerColor === lastDefaultColor && lastDefaultCanvas) {
      glowCacheHits++;
      return lastDefaultCanvas;
    }
    const dHit = defaultGlowCache.get(innerColor);
    if (dHit) {
      glowCacheHits++;
      lastDefaultColor = innerColor;
      lastDefaultCanvas = dHit;
      return dHit;
    }
    glowCacheMisses++;
    if (defaultGlowCache.size + glowCache.size >= MAX_GLOW_CACHE) {
      evictLruCanvasIfNeeded(
        defaultGlowCache.size >= glowCache.size ? defaultGlowCache : glowCache,
        Math.max(1, (defaultGlowCache.size >= glowCache.size ? defaultGlowCache.size : glowCache.size)),
      );
    }
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const g = c.getContext('2d');
    if (g) {
      const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      grad.addColorStop(0, innerColor);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
    }
    defaultGlowCache.set(innerColor, c);
    glowMapEstBytes += 128 * 128 * 4;
    lastDefaultColor = innerColor;
    lastDefaultCanvas = c;
    return c;
  }

  const key = `${size}|${innerColor}|${midColor ?? ''}|${midStop}|${outerColor}`;
  if (key === lastGlowKey && lastGlowCanvas) {
    glowCacheHits++;
    return lastGlowCanvas;
  }
  const hit = glowCache.get(key);
  if (hit) {
    glowCacheHits++;
    // Refresh LRU position
    glowCache.delete(key);
    glowCache.set(key, hit);
    lastGlowKey = key;
    lastGlowCanvas = hit;
    return hit;
  }

  glowCacheMisses++;
  evictLruCanvasIfNeeded(glowCache, MAX_GLOW_CACHE);
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (g) {
    const half = size * 0.5;
    const grad = g.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, innerColor);
    if (midColor) grad.addColorStop(midStop, midColor);
    grad.addColorStop(1, outerColor);
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
  }
  glowCache.set(key, c);
  glowMapEstBytes += c.width * c.height * 4;
  lastGlowKey = key;
  lastGlowCanvas = c;
  return c;
}

export function drawGlowSprite(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  innerColor: string,
  midColor?: string,
  midStop = 0.5,
  outerColor = 'rgba(0,0,0,0)',
): void {
  if (!Number.isFinite(radius) || radius <= 0.5) return;
  const sprite = getGlowSprite(innerColor, midColor, midStop, outerColor, 128);
  const d = radius * 2;
  ctx.drawImage(sprite, cx - radius, cy - radius, d, d);
}

export function drawEllipseGlowSprite(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  innerColor: string,
  midColor?: string,
  midStop = 0.5,
  outerColor = 'rgba(0,0,0,0)',
): void {
  if (!Number.isFinite(rx) || !Number.isFinite(ry) || rx <= 0.5 || ry <= 0.5) return;
  const sprite = getGlowSprite(innerColor, midColor, midStop, outerColor, 128);
  ctx.drawImage(sprite, cx - rx, cy - ry, rx * 2, ry * 2);
}

/**
 * Shared radial cutout mask for `destination-out` dynamic lightmap punches.
 * Replaces dozens of per-frame `createRadialGradient` calls on the lightmap!
 */
export function getCutoutMaskSprite(): HTMLCanvasElement {
  if (cutoutMaskCanvas && cutoutMaskCanvas.width > 0) {
    glowCacheHits++;
    return cutoutMaskCanvas;
  }
  glowCacheMisses++;
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (g) {
    const half = size * 0.5;
    const grad = g.createRadialGradient(half, half, half * 0.08, half, half, half);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(0.62, 'rgba(0,0,0,0.88)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
  }
  cutoutMaskCanvas = c;
  return c;
}

export function getMoonlightShaftSprite(w: number, h: number): HTMLCanvasElement {
  if (moonlightShaftCache && moonlightShaftCache.w === w && moonlightShaftCache.h === h) {
    glowCacheHits++;
    return moonlightShaftCache.canvas;
  }
  glowCacheMisses++;
  releaseOffscreenCanvas(moonlightShaftCache?.canvas);
  const c = document.createElement('canvas');
  c.width = Math.max(1, w);
  c.height = Math.max(1, h);
  const g = c.getContext('2d');
  if (g) {
    const shaft = g.createLinearGradient(0, 0, w * 0.55, h * 0.85);
    shaft.addColorStop(0, 'rgba(148, 197, 255, 0.08)');
    shaft.addColorStop(0.5, 'rgba(124, 58, 237, 0.03)');
    shaft.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = shaft;
    g.beginPath();
    g.moveTo(-40, 0);
    g.lineTo(w * 0.42, 0);
    g.lineTo(w * 0.72, h);
    g.lineTo(w * 0.14, h);
    g.closePath();
    g.fill();
  }
  moonlightShaftCache = {w, h, canvas: c};
  return c;
}

export function getCoolVignetteSprite(w: number, h: number): HTMLCanvasElement {
  if (coolVignetteCache && coolVignetteCache.w === w && coolVignetteCache.h === h) {
    glowCacheHits++;
    return coolVignetteCache.canvas;
  }
  glowCacheMisses++;
  releaseOffscreenCanvas(coolVignetteCache?.canvas);
  const c = document.createElement('canvas');
  c.width = Math.max(1, w);
  c.height = Math.max(1, h);
  const g = c.getContext('2d');
  if (g) {
    const coolVig = g.createRadialGradient(w * 0.5, h * 0.5, h * 0.34, w * 0.5, h * 0.5, w * 0.72);
    coolVig.addColorStop(0, 'rgba(9, 12, 22, 0)');
    coolVig.addColorStop(1, 'rgba(9, 12, 22, 0.28)');
    g.fillStyle = coolVig;
    g.fillRect(0, 0, w, h);
  }
  coolVignetteCache = {w, h, canvas: c};
  return c;
}

export function getDangerVignetteSprite(w: number, h: number): HTMLCanvasElement {
  if (dangerVignetteCache && dangerVignetteCache.w === w && dangerVignetteCache.h === h) {
    glowCacheHits++;
    return dangerVignetteCache.canvas;
  }
  glowCacheMisses++;
  releaseOffscreenCanvas(dangerVignetteCache?.canvas);
  const c = document.createElement('canvas');
  c.width = Math.max(1, w);
  c.height = Math.max(1, h);
  const g = c.getContext('2d');
  if (g) {
    const vGrad = g.createRadialGradient(w * 0.5, h * 0.5, h * 0.25, w * 0.5, h * 0.5, w * 0.65);
    vGrad.addColorStop(0, 'rgba(185, 28, 28, 0)');
    vGrad.addColorStop(1, 'rgba(185, 28, 28, 1)');
    g.fillStyle = vGrad;
    g.fillRect(0, 0, w, h);
  }
  dangerVignetteCache = {w, h, canvas: c};
  return c;
}

export function getGlowCacheStats(): {
  cached: number;
  max: number;
  hits: number;
  misses: number;
  estBytes: number;
} {
  let extras = 0;
  let extraBytes = 0;
  if (cutoutMaskCanvas && cutoutMaskCanvas.width > 0) {
    extras++;
    extraBytes += cutoutMaskCanvas.width * cutoutMaskCanvas.height * 4;
  }
  if (moonlightShaftCache && moonlightShaftCache.canvas.width > 0) {
    extras++;
    extraBytes += moonlightShaftCache.canvas.width * moonlightShaftCache.canvas.height * 4;
  }
  if (coolVignetteCache && coolVignetteCache.canvas.width > 0) {
    extras++;
    extraBytes += coolVignetteCache.canvas.width * coolVignetteCache.canvas.height * 4;
  }
  if (dangerVignetteCache && dangerVignetteCache.canvas.width > 0) {
    extras++;
    extraBytes += dangerVignetteCache.canvas.width * dangerVignetteCache.canvas.height * 4;
  }
  return {
    cached: glowCache.size + defaultGlowCache.size + extras,
    max: MAX_GLOW_CACHE + 4,
    hits: glowCacheHits,
    misses: glowCacheMisses,
    estBytes: glowMapEstBytes + extraBytes,
  };
}

export function resetGlowCacheCounters(): void {
  glowCacheHits = 0;
  glowCacheMisses = 0;
}

export function clearGlowCaches(): void {
  glowCache.forEach((c) => releaseOffscreenCanvas(c));
  glowCache.clear();
  defaultGlowCache.forEach((c) => releaseOffscreenCanvas(c));
  defaultGlowCache.clear();
  glowMapEstBytes = 0;
  lastGlowKey = '';
  lastGlowCanvas = null;
  lastDefaultColor = '';
  lastDefaultCanvas = null;
  releaseOffscreenCanvas(cutoutMaskCanvas);
  cutoutMaskCanvas = null;
  releaseOffscreenCanvas(moonlightShaftCache?.canvas);
  moonlightShaftCache = null;
  releaseOffscreenCanvas(coolVignetteCache?.canvas);
  coolVignetteCache = null;
  releaseOffscreenCanvas(dangerVignetteCache?.canvas);
  dangerVignetteCache = null;
}

// ============================================================================
// 2. PRE-ALLOCATED FLAT RENDER QUEUE (Zero Closure Allocation Per Frame!)
// ============================================================================

export enum RenderKind {
  Bunker = 0,
  Building = 1,
  Prop = 2,
  Pickup = 3,
  Survivor = 4,
  Turret = 5,
  Npc = 6,
  Merchant = 7,
  Companion = 8,
  SpiritOrb = 9,
  Zombie = 10,
  Player = 11,
  WorshipMonster = 12,
}

export interface RenderItem {
  kind: RenderKind;
  depth: number;
  index: number;
  extra: number; // e.g. building opacity or NPC talked flag (0/1)
  ref: unknown;
}

export class RenderQueue {
  public items: RenderItem[] = [];
  public count = 0;

  public reset(): void {
    this.count = 0;
  }

  public push(
    kind: RenderKind,
    depth: number,
    ref: unknown,
    index = 0,
    extra = 0,
  ): void {
    if (this.count >= this.items.length) {
      this.items.push({kind, depth, index, extra, ref});
    } else {
      const slot = this.items[this.count];
      slot.kind = kind;
      slot.depth = depth;
      slot.index = index;
      slot.extra = extra;
      slot.ref = ref;
    }
    this.count += 1;
  }

  /**
   * Temporal-coherent in-place Insertion Sort (stable, near O(N) on consecutive
   * frames, zero closures/allocations). Falls back to zero-allocation Shell-gap
   * sort only when `n > 220` and heavily out-of-order.
   */
  public sort(): void {
    const n = this.count;
    const arr = this.items;
    if (n <= 1) return;

    if (n > 220) {
      let inversions = 0;
      for (let i = 1; i < n; i++) {
        if (arr[i].depth < arr[i - 1].depth) {
          inversions++;
          if (inversions > 24) {
            this.shellSort(n);
            return;
          }
        }
      }
    }

    for (let i = 1; i < n; i++) {
      const cur = arr[i];
      const curDepth = cur.depth;
      if (arr[i - 1].depth <= curDepth) continue;
      let j = i - 1;
      while (j >= 0 && arr[j].depth > curDepth) {
        arr[j + 1] = arr[j];
        j--;
      }
      arr[j + 1] = cur;
    }
  }

  private shellSort(n: number): void {
    const arr = this.items;
    const gaps = RenderQueue.SHELL_GAPS;
    for (let gIdx = 0; gIdx < gaps.length; gIdx++) {
      const gap = gaps[gIdx];
      if (gap >= n) continue;
      for (let i = gap; i < n; i++) {
        const cur = arr[i];
        const curDepth = cur.depth;
        let j = i;
        while (j >= gap && arr[j - gap].depth > curDepth) {
          arr[j] = arr[j - gap];
          j -= gap;
        }
        arr[j] = cur;
      }
    }
  }

  private static readonly SHELL_GAPS = [701, 301, 132, 57, 23, 10, 4, 1];
}

// ============================================================================
// 3. ZERO-ALLOCATION SPATIAL HASH GRID FOR O(1) COLLISION & AI QUERIES
// ============================================================================

export class SpatialGrid<T> {
  private readonly cellSize: number;
  private readonly invCellSize: number;
  private readonly cols: number;
  private readonly maxRow: number;
  private readonly buckets: T[][];
  private readonly activeKeys: number[] = [];

  constructor(worldCols: number, worldRows: number, cellSize = 4) {
    this.cellSize = cellSize;
    this.invCellSize = 1 / cellSize;
    this.cols = Math.ceil(worldCols / cellSize) + 2;
    const rows = Math.ceil(worldRows / cellSize) + 2;
    this.maxRow = rows - 1;
    const total = this.cols * rows;
    this.buckets = new Array(total);
    for (let i = 0; i < total; i++) {
      this.buckets[i] = [];
    }
  }

  public clear(): void {
    const keys = this.activeKeys;
    const buckets = this.buckets;
    for (let i = 0; i < keys.length; i++) {
      buckets[keys[i]].length = 0;
    }
    keys.length = 0;
  }

  private key(wx: number, wy: number): number {
    const cx = Math.max(0, Math.min(this.cols - 1, Math.floor(wx * this.invCellSize)));
    const cy = Math.max(0, Math.min(this.maxRow, Math.floor(wy * this.invCellSize)));
    return cy * this.cols + cx;
  }

  public insert(wx: number, wy: number, item: T): void {
    const k = this.key(wx, wy);
    const b = this.buckets[k];
    if (b.length === 0) this.activeKeys.push(k);
    b.push(item);
  }

  /** Populates a caller-owned reusable array with nearby items (zero array & zero closure alloc!). */
  public queryNearby(wx: number, wy: number, radius: number, out: T[]): number {
    out.length = 0;
    const inv = this.invCellSize;
    const minCx = Math.max(0, Math.floor((wx - radius) * inv));
    const maxCx = Math.min(this.cols - 1, Math.floor((wx + radius) * inv));
    const minCy = Math.max(0, Math.floor((wy - radius) * inv));
    const maxCy = Math.min(this.maxRow, Math.floor((wy + radius) * inv));
    const buckets = this.buckets;
    const cols = this.cols;
    for (let cy = minCy; cy <= maxCy; cy++) {
      const rowOff = cy * cols;
      for (let cx = minCx; cx <= maxCx; cx++) {
        const b = buckets[rowOff + cx];
        for (let i = 0; i < b.length; i++) {
          out.push(b[i]);
        }
      }
    }
    return out.length;
  }

  /** Populates a caller-owned reusable array with items inside an AABB (zero array & zero closure alloc!). */
  public queryInBounds(
    minX: number,
    minY: number,
    maxX: number,
    maxY: number,
    out: T[],
  ): number {
    out.length = 0;
    const inv = this.invCellSize;
    const minCx = Math.max(0, Math.floor(minX * inv));
    const maxCx = Math.min(this.cols - 1, Math.floor(maxX * inv));
    const minCy = Math.max(0, Math.floor(minY * inv));
    const maxCy = Math.min(this.maxRow, Math.floor(maxY * inv));
    const buckets = this.buckets;
    const cols = this.cols;
    for (let cy = minCy; cy <= maxCy; cy++) {
      const rowOff = cy * cols;
      for (let cx = minCx; cx <= maxCx; cx++) {
        const b = buckets[rowOff + cx];
        for (let i = 0; i < b.length; i++) {
          out.push(b[i]);
        }
      }
    }
    return out.length;
  }

  /** Iterates all items inside the bounding circle cells without allocating arrays. */
  public forEachNearby(wx: number, wy: number, radius: number, fn: (item: T) => void): void {
    const minCx = Math.max(0, Math.floor((wx - radius) * this.invCellSize));
    const maxCx = Math.min(this.cols - 1, Math.floor((wx + radius) * this.invCellSize));
    const minCy = Math.max(0, Math.floor((wy - radius) * this.invCellSize));
    const maxCy = Math.min(this.maxRow, Math.floor((wy + radius) * this.invCellSize));
    const buckets = this.buckets;
    const cols = this.cols;
    for (let cy = minCy; cy <= maxCy; cy++) {
      const rowOff = cy * cols;
      for (let cx = minCx; cx <= maxCx; cx++) {
        const b = buckets[rowOff + cx];
        for (let i = 0; i < b.length; i++) {
          fn(b[i]);
        }
      }
    }
  }

  /** Same as `forEachNearby` with a segment AABB for fast bullet ray sweeps. */
  public forEachInBounds(
    minX: number,
    minY: number,
    maxX: number,
    maxY: number,
    fn: (item: T) => boolean | void,
  ): void {
    const minCx = Math.max(0, Math.floor(minX * this.invCellSize));
    const maxCx = Math.min(this.cols - 1, Math.floor(maxX * this.invCellSize));
    const minCy = Math.max(0, Math.floor(minY * this.invCellSize));
    const maxCy = Math.min(this.maxRow, Math.floor(maxY * this.invCellSize));
    const buckets = this.buckets;
    const cols = this.cols;
    for (let cy = minCy; cy <= maxCy; cy++) {
      const rowOff = cy * cols;
      for (let cx = minCx; cx <= maxCx; cx++) {
        const b = buckets[rowOff + cx];
        for (let i = 0; i < b.length; i++) {
          if (fn(b[i]) === true) return;
        }
      }
    }
  }

  public getCellSize(): number {
    return this.cellSize;
  }
}

// ============================================================================
// 4. LIGHTWEIGHT INTERNAL PERF RING-BUFFER (Zero HUD clutter, zero console spam)
// ============================================================================

const PERF_RING_SIZE = 60;
const frameTimes = new Float32Array(PERF_RING_SIZE);
let perfIdx = 0;
let perfSamples = 0;

export function recordFrameSample(ms: number): void {
  if (!Number.isFinite(ms) || ms < 0) return;
  frameTimes[perfIdx] = Math.min(250, ms);
  perfIdx = (perfIdx + 1) % PERF_RING_SIZE;
  if (perfSamples < PERF_RING_SIZE) perfSamples++;
}

export function getPerfSnapshot(): {avgMs: number; maxMs: number; samples: number} {
  if (perfSamples === 0) return {avgMs: 0, maxMs: 0, samples: 0};
  let sum = 0;
  let max = 0;
  for (let i = 0; i < perfSamples; i++) {
    const v = frameTimes[i];
    sum += v;
    if (v > max) max = v;
  }
  return {avgMs: sum / perfSamples, maxMs: max, samples: perfSamples};
}

// ============================================================================
// 5. HUD SNAPSHOT SHALLOW EQUALITY (Eliminates redundant React DOM reconciles!)
// ============================================================================

export function areHudSnapshotsEqual(a: HudSnapshot, b: HudSnapshot): boolean {
  if (a === b) return true;
  if (
    a.hp !== b.hp ||
    a.maxHp !== b.maxHp ||
    a.armor !== b.armor ||
    a.maxArmor !== b.maxArmor ||
    a.stamina !== b.stamina ||
    a.maxStamina !== b.maxStamina ||
    a.activeWeapon !== b.activeWeapon ||
    a.mag !== b.mag ||
    a.magSize !== b.magSize ||
    a.reserve !== b.reserve ||
    a.reloading !== b.reloading ||
    a.sprinting !== b.sprinting ||
    a.medkits !== b.medkits ||
    a.scrap !== b.scrap ||
    a.bioHerbs !== b.bioHerbs ||
    a.bioCores !== b.bioCores ||
    a.pulseCharges !== b.pulseCharges ||
    a.level !== b.level ||
    a.kills !== b.kills ||
    a.score !== b.score ||
    a.districtId !== b.districtId ||
    a.districtStatus !== b.districtStatus ||
    a.districtInfection !== b.districtInfection ||
    a.liberatedCount !== b.liberatedCount ||
    a.cameraZoom !== b.cameraZoom ||
    a.survivorsRescued !== b.survivorsRescued ||
    a.docsFound !== b.docsFound ||
    a.dayPhaseLabel !== b.dayPhaseLabel ||
    a.clockText !== b.clockText ||
    a.weather !== b.weather ||
    a.launchActive !== b.launchActive ||
    a.launchLabel !== b.launchLabel ||
    a.bannerText !== b.bannerText ||
    a.bannerColor !== b.bannerColor ||
    a.storyStage !== b.storyStage ||
    a.dodgeReady !== b.dodgeReady ||
    a.meleeReady !== b.meleeReady ||
    a.nearSafeHouse !== b.nearSafeHouse ||
    a.raidDistrictName !== b.raidDistrictName ||
    a.turretCount !== b.turretCount ||
    a.selectedSurvivorId !== b.selectedSurvivorId ||
    a.selectedSurvivorLevel !== b.selectedSurvivorLevel ||
    a.unlockedCount !== b.unlockedCount ||
    a.discoveredCount !== b.discoveredCount ||
    a.xp !== b.xp ||
    a.xpToNext !== b.xpToNext ||
    a.coins !== b.coins ||
    a.shards !== b.shards ||
    a.activeElement !== b.activeElement ||
    a.activeWeaponLevel !== b.activeWeaponLevel ||
    a.activeWeaponIsMelee !== b.activeWeaponIsMelee ||
    a.monsterDiscoveredCount !== b.monsterDiscoveredCount ||
    a.activeCompanionName !== b.activeCompanionName ||
    a.spiritOrbActive !== b.spiritOrbActive ||
    a.potionCount !== b.potionCount ||
    a.scrollReadyCount !== b.scrollReadyCount ||
    a.claimableQuestsCount !== b.claimableQuestsCount ||
    a.safeHouseUpgrades.lights !== b.safeHouseUpgrades.lights ||
    a.safeHouseUpgrades.medbay !== b.safeHouseUpgrades.medbay ||
    a.safeHouseUpgrades.workshop !== b.safeHouseUpgrades.workshop ||
    a.safeHouseUpgrades.turret !== b.safeHouseUpgrades.turret
  ) {
    return false;
  }

  // Prompt comparison
  if (a.prompt !== b.prompt) {
    if (!a.prompt || !b.prompt) return false;
    if (
      a.prompt.id !== b.prompt.id ||
      a.prompt.label !== b.prompt.label ||
      a.prompt.canActivate !== b.prompt.canActivate
    ) {
      return false;
    }
  }

  // Boss bar comparison
  if (a.boss !== b.boss) {
    if (!a.boss || !b.boss) return false;
    if (
      a.boss.hp !== b.boss.hp ||
      a.boss.maxHp !== b.boss.maxHp ||
      a.boss.telegraph !== b.boss.telegraph ||
      a.boss.rage !== b.boss.rage ||
      a.boss.name !== b.boss.name ||
      a.boss.element !== b.boss.element ||
      a.boss.rarity !== b.boss.rarity
    ) {
      return false;
    }
  }

  // Active dialogue comparison
  if (a.activeDialogue !== b.activeDialogue) {
    if (!a.activeDialogue || !b.activeDialogue) return false;
    if (
      a.activeDialogue.npcId !== b.activeDialogue.npcId ||
      a.activeDialogue.stage !== b.activeDialogue.stage
    ) {
      return false;
    }
  }

  // Skill readiness (ignore tiny float ticks when already on/off cooldown)
  if (
    (a.skillCooldowns.z <= 0) !== (b.skillCooldowns.z <= 0) ||
    (a.skillCooldowns.x <= 0) !== (b.skillCooldowns.x <= 0) ||
    (a.skillCooldowns.b <= 0) !== (b.skillCooldowns.b <= 0)
  ) {
    return false;
  }

  return true;
}
