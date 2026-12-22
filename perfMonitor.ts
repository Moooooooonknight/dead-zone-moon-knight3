// tslint:disable
/* eslint-disable */
/**
 * Real-time, zero-allocation Performance Monitor core for Dead Zone.
 * Driven strictly by the existing requestAnimationFrame loop in App.tsx.
 * When disabled (`enabled === false`), `recordFrame()` exits in a single boolean branch
 * with literally zero runtime overhead, zero timers, and zero allocations.
 */

import {STORAGE_KEYS} from '../constants';
import {getIsoCacheStats, resetIsoCacheCounters} from './isoRenderer';
import {MERCHANT_NPCS} from './merchantsAndAllies';
import {
  getSpriteCacheStats,
  resetModularSpriteCacheCounters,
} from './modularRenderer';
import {
  getMonsterCacheStats,
  resetMonsterCacheCounters,
} from './monsterRenderer';
import {ANIME_NPCS} from './npcStory';
import {getGlowCacheStats, resetGlowCacheCounters} from './perfCache';
import {WorldSim} from './types';

export const PERF_HISTORY_CAPACITY = 60; // 60 seconds sampled at 1 Hz

export type PerfWarningCode =
  | 'LOW_FPS'
  | 'UNSTABLE_FPS'
  | 'SLOW_FRAME'
  | 'SPIKE'
  | 'MEM_GROWTH'
  | 'HIGH_OBJECTS';

export interface PerfWarning {
  code: PerfWarningCode;
  label: string;
  severity: 'warn' | 'crit';
  detail: string;
}

export interface CacheBucketSnapshot {
  cached: number;
  max: number;
  hits: number;
  misses: number;
  hitRatePct: number;
  estBytes: number;
}

export interface PerfSnapshot {
  enabled: boolean;
  expanded: boolean;
  // Frame timing
  currentFps: number;
  avgFps: number;
  minFps: number;
  maxFps: number;
  rawFrameMs: number;
  emaFrameMs: number;
  updateMs: number;
  sortMs: number;
  renderMs: number;
  spikeCount: number;
  stutterCount: number;
  sampleCount: number;
  writeIdx: number;
  // Memory (Chromium / Android WebView `performance.memory`)
  memoryAvailable: boolean;
  heapUsedMB: number;
  heapLimitMB: number;
  heapBaselineMB: number;
  heapDeltaMB: number;
  // Engine active object counts
  activeObjectsTotal: number;
  activeZombies: number;
  activeMonsters: number;
  activeWorshipMonsters: number;
  dormantEnemies: number;
  activeNpcs: number;
  activeProjectiles: number;
  activeParticlesVfx: number;
  visibleBuildings: number;
  visibleChunks: number;
  // Real cache stats
  groundCache: CacheBucketSnapshot;
  buildingCache: CacheBucketSnapshot;
  propCache: CacheBucketSnapshot;
  glowCache: CacheBucketSnapshot;
  characterCache: CacheBucketSnapshot;
  monsterCache: CacheBucketSnapshot;
  totalCacheEntries: number;
  totalCacheHits: number;
  totalCacheMisses: number;
  totalCacheHitRatePct: number;
  totalEstCacheBytes: number;
  // Live warnings
  warnings: PerfWarning[];
  // Timestamp of last 1 Hz sample
  lastSampleAtMs: number;
}

interface PerformanceMemoryLike {
  usedJSHeapSize?: number;
  jsHeapSizeLimit?: number;
  totalJSHeapSize?: number;
}

function readBoolStorage(key: string, fallback: boolean): boolean {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === '1' || raw === 'true') return true;
    if (raw === '0' || raw === 'false') return false;
  } catch {
    // Ignore restricted storage environments.
  }
  return fallback;
}

function writeBoolStorage(key: string, value: boolean): void {
  try {
    window.localStorage.setItem(key, value ? '1' : '0');
  } catch {
    // Ignore restricted storage environments.
  }
}

function readJsHeap(): {available: boolean; usedMB: number; limitMB: number} {
  if (typeof performance === 'undefined') {
    return {available: false, usedMB: -1, limitMB: -1};
  }
  const mem = (performance as unknown as {memory?: PerformanceMemoryLike})?.memory;
  if (
    !mem ||
    typeof mem.usedJSHeapSize !== 'number' ||
    typeof mem.jsHeapSizeLimit !== 'number' ||
    !Number.isFinite(mem.usedJSHeapSize) ||
    !Number.isFinite(mem.jsHeapSizeLimit) ||
    mem.jsHeapSizeLimit <= 0
  ) {
    return {available: false, usedMB: -1, limitMB: -1};
  }
  const MB = 1024 * 1024;
  return {
    available: true,
    usedMB: mem.usedJSHeapSize / MB,
    limitMB: mem.jsHeapSizeLimit / MB,
  };
}

function calcHitRatePct(hits: number, misses: number): number {
  const total = hits + misses;
  if (total <= 0) return 100;
  return (hits / total) * 100;
}

function makeEmptyBucket(): CacheBucketSnapshot {
  return {cached: 0, max: 0, hits: 0, misses: 0, hitRatePct: 100, estBytes: 0};
}

class PerfMonitorController {
  // Public fast-path flag checked directly inside the rAF loop
  public enabled = false;
  public expanded = false;

  // Pre-allocated 60-second ring buffers (1 Hz) — zero GC allocations!
  public readonly fpsHistory = new Float32Array(PERF_HISTORY_CAPACITY);
  public readonly frameTimeHistory = new Float32Array(PERF_HISTORY_CAPACITY);
  public readonly heapHistoryMB = new Float32Array(PERF_HISTORY_CAPACITY);

  public writeIdx = 0;
  public sampleCount = 0;

  // Frame timing accumulators (zero allocations per frame)
  private lastNowMs = 0;
  private skipNext = true;
  private rawFrameMs = 0;
  private prevRawFrameMs = 0;
  private emaFrameMs = 16.67;
  private rollingAvgMs = 16.67;
  private updateMs = 0;
  private sortMs = 0;
  private renderMs = 0;
  private currentFps = 0;
  private minFps = Infinity;
  private maxFps = 0;
  private fpsSumTotal = 0;
  private fpsTotalFrames = 0;
  private spikeCount = 0;
  private stutterCount = 0;
  private lastSpikeAtMs = 0;
  private lastSpikeMs = 0;

  // 1 Hz sampling bucket
  private bucketFrames = 0;
  private bucketMs = 0;
  private bucketMaxMs = 0;
  private lastSampleAtMs = 0;

  // Memory tracking
  private memoryAvailable = false;
  private heapUsedMB = -1;
  private heapLimitMB = -1;
  private heapBaselineMB = -1;
  private prevSampleHeapMB = -1;
  private memRisingStreak = 0;
  private memGrowthDetected = false;

  // Engine & cache snapshot (updated at 1 Hz only — zero per-frame reads!)
  private activeObjectsTotal = 0;
  private activeZombies = 0;
  private activeMonsters = 0;
  private activeWorshipMonsters = 0;
  private dormantEnemies = 0;
  private activeNpcs = 0;
  private activeProjectiles = 0;
  private activeParticlesVfx = 0;
  private visibleBuildings = 0;
  private visibleChunks = 0;
  private groundCache: CacheBucketSnapshot = makeEmptyBucket();
  private buildingCache: CacheBucketSnapshot = makeEmptyBucket();
  private propCache: CacheBucketSnapshot = makeEmptyBucket();
  private glowCache: CacheBucketSnapshot = makeEmptyBucket();
  private characterCache: CacheBucketSnapshot = makeEmptyBucket();
  private monsterCache: CacheBucketSnapshot = makeEmptyBucket();
  private totalCacheEntries = 0;
  private totalCacheHits = 0;
  private totalCacheMisses = 0;
  private totalCacheHitRatePct = 100;
  private totalEstCacheBytes = 0;

  // Pre-allocated warnings list
  private warnings: PerfWarning[] = [];

  // Toggle listeners (notifies PerfMonitorOverlay & Pause Menu only)
  private readonly listeners = new Set<() => void>();

  constructor() {
    this.heapHistoryMB.fill(-1);
    if (typeof window !== 'undefined') {
      this.enabled = readBoolStorage(STORAGE_KEYS.perfMonitorEnabled, false);
      this.expanded = readBoolStorage(STORAGE_KEYS.perfMonitorExpanded, false);
      const mem = readJsHeap();
      this.memoryAvailable = mem.available;
      if (mem.available) {
        this.heapUsedMB = mem.usedMB;
        this.heapLimitMB = mem.limitMB;
        this.heapBaselineMB = mem.usedMB;
        this.prevSampleHeapMB = mem.usedMB;
      }
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', this.onVisibilityChange);
      }
    }
  }

  private readonly onVisibilityChange = (): void => {
    this.markFrameSkip();
  };

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    this.listeners.forEach((fn) => fn());
  }

  public setEnabled(next: boolean): void {
    if (this.enabled === next) return;
    this.enabled = next;
    writeBoolStorage(STORAGE_KEYS.perfMonitorEnabled, next);
    if (next) {
      this.markFrameSkip();
      const mem = readJsHeap();
      this.memoryAvailable = mem.available;
      if (mem.available && this.heapBaselineMB < 0) {
        this.heapBaselineMB = mem.usedMB;
        this.heapUsedMB = mem.usedMB;
        this.heapLimitMB = mem.limitMB;
        this.prevSampleHeapMB = mem.usedMB;
      }
    }
    this.emit();
  }

  public toggleEnabled(): boolean {
    this.setEnabled(!this.enabled);
    return this.enabled;
  }

  public setExpanded(next: boolean): void {
    if (this.expanded === next) return;
    this.expanded = next;
    writeBoolStorage(STORAGE_KEYS.perfMonitorExpanded, next);
    this.emit();
  }

  public toggleExpanded(): boolean {
    this.setExpanded(!this.expanded);
    return this.expanded;
  }

  /** Prevents false frame spikes after tab switching, pause/resume, or enabling. */
  public markFrameSkip(): void {
    this.skipNext = true;
    this.lastNowMs = 0;
  }

  /** Real per-phase CPU timings (called ONLY when `perfMonitor.enabled` is true). */
  public recordUpdateMs(ms: number): void {
    if (!this.enabled || !Number.isFinite(ms) || ms < 0) return;
    this.updateMs += (ms - this.updateMs) * 0.2;
  }

  public recordSortMs(ms: number): void {
    if (!this.enabled || !Number.isFinite(ms) || ms < 0) return;
    this.sortMs += (ms - this.sortMs) * 0.2;
  }

  public recordRenderMs(ms: number): void {
    if (!this.enabled || !Number.isFinite(ms) || ms < 0) return;
    this.renderMs += (ms - this.renderMs) * 0.2;
  }

  /**
   * Zero-allocation per-frame entry point called by the EXISTING rAF loop.
   * Exits immediately in a single boolean check when disabled!
   */
  public recordFrame(nowMs: number, sim: WorldSim | null): void {
    if (!this.enabled) return;

    if (this.skipNext || this.lastNowMs <= 0) {
      this.skipNext = false;
      this.lastNowMs = nowMs;
      return;
    }

    const rawMs = nowMs - this.lastNowMs;
    this.lastNowMs = nowMs;

    if (!Number.isFinite(rawMs) || rawMs <= 0.1) return;

    // Detect background suspend (>2s pause) defensively even if visibilitychange lagged
    if (rawMs > 2000) {
      this.prevRawFrameMs = 0;
      return;
    }

    this.rawFrameMs = rawMs;
    this.emaFrameMs += (rawMs - this.emaFrameMs) * 0.12;
    this.rollingAvgMs += (Math.min(120, rawMs) - this.rollingAvgMs) * 0.04;

    const instFps = 1000 / Math.max(1, rawMs);
    this.currentFps = 1000 / Math.max(1, this.emaFrameMs);

    if (instFps < this.minFps) this.minFps = instFps;
    if (instFps > this.maxFps) this.maxFps = instFps;

    this.fpsSumTotal += instFps;
    this.fpsTotalFrames += 1;

    // Real frame-time spike detection (>33.3ms OR >2.2x rolling average)
    const isSpike =
      rawMs > 33.3 || (this.rollingAvgMs > 4 && rawMs > this.rollingAvgMs * 2.2);
    if (isSpike) {
      this.spikeCount += 1;
      this.lastSpikeAtMs = nowMs;
      this.lastSpikeMs = rawMs;
    }

    // Real stutter detection (sudden jump >16.7ms frame-to-frame)
    if (this.prevRawFrameMs > 0 && Math.abs(rawMs - this.prevRawFrameMs) > 16.7) {
      this.stutterCount += 1;
    }
    this.prevRawFrameMs = rawMs;

    // Accumulate into 1 Hz sampling bucket
    this.bucketFrames += 1;
    this.bucketMs += rawMs;
    if (rawMs > this.bucketMaxMs) this.bucketMaxMs = rawMs;

    if (this.bucketMs >= 1000) {
      this.commitSecondSample(nowMs, sim);
    }
  }

  private commitSecondSample(nowMs: number, sim: WorldSim | null): void {
    const avgMs = this.bucketMs / Math.max(1, this.bucketFrames);
    const sampleFps = Math.min(240, 1000 / Math.max(1, avgMs));

    // Read real memory if available (never fabricate!)
    const mem = readJsHeap();
    this.memoryAvailable = mem.available;
    if (mem.available) {
      this.heapUsedMB = mem.usedMB;
      this.heapLimitMB = mem.limitMB;
      if (this.heapBaselineMB < 0) this.heapBaselineMB = mem.usedMB;
      if (this.prevSampleHeapMB >= 0 && mem.usedMB > this.prevSampleHeapMB + 0.05) {
        this.memRisingStreak += 1;
      } else if (this.prevSampleHeapMB >= 0 && mem.usedMB < this.prevSampleHeapMB - 0.5) {
        this.memRisingStreak = 0;
      }
      this.prevSampleHeapMB = mem.usedMB;
    } else {
      this.heapUsedMB = -1;
      this.heapLimitMB = -1;
      this.memRisingStreak = 0;
    }

    // Write into pre-allocated ring buffers (zero allocation!)
    const idx = this.writeIdx;
    this.fpsHistory[idx] = sampleFps;
    this.frameTimeHistory[idx] = avgMs;
    this.heapHistoryMB[idx] = mem.available ? mem.usedMB : -1;
    this.writeIdx = (idx + 1) % PERF_HISTORY_CAPACITY;
    if (this.sampleCount < PERF_HISTORY_CAPACITY) this.sampleCount += 1;

    this.memGrowthDetected = this.evaluateMemoryGrowth();

    // Reset 1 Hz bucket
    this.bucketFrames = 0;
    this.bucketMs = 0;
    this.bucketMaxMs = 0;
    this.lastSampleAtMs = nowMs;

    // Sample engine object counts & cache telemetry once per second (zero frame cost!)
    this.sampleEngineAndCaches(sim);
    this.evaluateWarnings(nowMs);
  }

  private evaluateMemoryGrowth(): boolean {
    if (!this.memoryAvailable || this.sampleCount < 20) return false;
    if (this.memRisingStreak >= 20) {
      const oldestIdx =
        (this.writeIdx - 20 + PERF_HISTORY_CAPACITY) % PERF_HISTORY_CAPACITY;
      const newestIdx =
        (this.writeIdx - 1 + PERF_HISTORY_CAPACITY) % PERF_HISTORY_CAPACITY;
      const oldVal = this.heapHistoryMB[oldestIdx];
      const newVal = this.heapHistoryMB[newestIdx];
      if (oldVal >= 0 && newVal >= 0 && newVal - oldVal > 2.0) return true;
    }
    // Check steady upward slope over the most recent 24 samples
    const n = Math.min(24, this.sampleCount);
    if (n < 20) return false;
    let sumX = 0;
    let sumY = 0;
    let sumXY = 0;
    let sumXX = 0;
    let firstHalfMax = -Infinity;
    let secondHalfMin = Infinity;
    const half = Math.floor(n / 2);
    for (let i = 0; i < n; i++) {
      const rIdx =
        (this.writeIdx - n + i + PERF_HISTORY_CAPACITY) % PERF_HISTORY_CAPACITY;
      const y = this.heapHistoryMB[rIdx];
      if (y < 0) return false;
      sumX += i;
      sumY += y;
      sumXY += i * y;
      sumXX += i * i;
      if (i < half) {
        if (y > firstHalfMax) firstHalfMax = y;
      } else {
        if (y < secondHalfMin) secondHalfMin = y;
      }
    }
    const denom = n * sumXX - sumX * sumX;
    if (denom <= 0) return false;
    const slope = (n * sumXY - sumX * sumY) / denom;
    return slope >= 0.25 && secondHalfMin > firstHalfMax + 1.5;
  }

  private sampleEngineAndCaches(sim: WorldSim | null): void {
    // 1. Engine active objects
    if (sim) {
      let zAct = 0;
      let mAct = 0;
      let dormant = 0;
      const pool = sim.zombiePool;
      for (let i = 0; i < pool.length; i++) {
        const z = pool[i];
        if (!z.active) {
          dormant++;
        } else if (z.kind === 'monster') {
          mAct++;
        } else {
          zAct++;
        }
      }
      const proj = sim.bullets.length;
      const vfx =
        sim.particles.length +
        sim.shells.length +
        sim.floatingTexts.length +
        sim.soundRipples.length +
        sim.afterimages.length +
        sim.slashArcs.length +
        sim.shockwaves.length;
      const worshipCount = sim.worshipMonsters.length;
      const npcs =
        ANIME_NPCS.length +
        MERCHANT_NPCS.length +
        sim.map.survivors.length +
        (sim.companion ? 1 : 0);

      this.activeZombies = zAct;
      this.activeMonsters = mAct;
      this.activeWorshipMonsters = worshipCount;
      this.dormantEnemies = dormant;
      this.activeNpcs = npcs;
      this.activeProjectiles = proj;
      this.activeParticlesVfx = vfx;
      this.activeObjectsTotal =
        1 + // player
        zAct +
        mAct +
        worshipCount +
        npcs +
        proj +
        vfx +
        sim.pickups.length +
        sim.turrets.length +
        sim.spiritOrbs.length;
    }

    // 2. Real renderer cache counters
    const iso = getIsoCacheStats();
    const glow = getGlowCacheStats();
    const chars = getSpriteCacheStats();
    const mons = getMonsterCacheStats();

    this.visibleChunks = iso.visibleChunks;
    this.visibleBuildings = iso.visibleBuildings;

    this.groundCache.cached = iso.groundChunks;
    this.groundCache.max = iso.groundMax;
    this.groundCache.hits = iso.groundHits;
    this.groundCache.misses = iso.groundMisses;
    this.groundCache.hitRatePct = calcHitRatePct(iso.groundHits, iso.groundMisses);
    this.groundCache.estBytes = iso.groundEstBytes + iso.tileCacheEstBytes;

    this.buildingCache.cached = iso.buildingSprites;
    this.buildingCache.max = iso.buildingMax;
    this.buildingCache.hits = iso.buildingHits;
    this.buildingCache.misses = iso.buildingMisses;
    this.buildingCache.hitRatePct = calcHitRatePct(iso.buildingHits, iso.buildingMisses);
    this.buildingCache.estBytes = iso.buildingEstBytes;

    this.propCache.cached = iso.propSprites;
    this.propCache.max = iso.propMax;
    this.propCache.hits = iso.propHits;
    this.propCache.misses = iso.propMisses;
    this.propCache.hitRatePct = calcHitRatePct(iso.propHits, iso.propMisses);
    this.propCache.estBytes = iso.propEstBytes;

    this.glowCache.cached = glow.cached;
    this.glowCache.max = glow.max;
    this.glowCache.hits = glow.hits;
    this.glowCache.misses = glow.misses;
    this.glowCache.hitRatePct = calcHitRatePct(glow.hits, glow.misses);
    this.glowCache.estBytes = glow.estBytes;

    this.characterCache.cached = chars.cached;
    this.characterCache.max = chars.max;
    this.characterCache.hits = chars.hits;
    this.characterCache.misses = chars.misses;
    this.characterCache.hitRatePct = calcHitRatePct(chars.hits, chars.misses);
    this.characterCache.estBytes = chars.estBytes;

    this.monsterCache.cached = mons.cached;
    this.monsterCache.max = mons.max;
    this.monsterCache.hits = mons.hits;
    this.monsterCache.misses = mons.misses;
    this.monsterCache.hitRatePct = calcHitRatePct(mons.hits, mons.misses);
    this.monsterCache.estBytes = mons.estBytes;

    this.totalCacheEntries =
      this.groundCache.cached +
      this.buildingCache.cached +
      this.propCache.cached +
      this.glowCache.cached +
      this.characterCache.cached +
      this.monsterCache.cached;
    this.totalCacheHits =
      this.groundCache.hits +
      this.buildingCache.hits +
      this.propCache.hits +
      this.glowCache.hits +
      this.characterCache.hits +
      this.monsterCache.hits;
    this.totalCacheMisses =
      this.groundCache.misses +
      this.buildingCache.misses +
      this.propCache.misses +
      this.glowCache.misses +
      this.characterCache.misses +
      this.monsterCache.misses;
    this.totalCacheHitRatePct = calcHitRatePct(
      this.totalCacheHits,
      this.totalCacheMisses,
    );
    this.totalEstCacheBytes =
      this.groundCache.estBytes +
      this.buildingCache.estBytes +
      this.propCache.estBytes +
      this.glowCache.estBytes +
      this.characterCache.estBytes +
      this.monsterCache.estBytes;
  }

  private evaluateWarnings(nowMs: number): void {
    const out: PerfWarning[] = [];

    // 5s recent avg FPS
    const recent5 = Math.min(5, this.sampleCount);
    let sum5 = 0;
    for (let i = 0; i < recent5; i++) {
      const rIdx =
        (this.writeIdx - 1 - i + PERF_HISTORY_CAPACITY) % PERF_HISTORY_CAPACITY;
      sum5 += this.fpsHistory[rIdx];
    }
    const avg5 = recent5 > 0 ? sum5 / recent5 : this.currentFps;

    if (this.sampleCount > 0 && (this.currentFps < 30 || avg5 < 30)) {
      out.push({
        code: 'LOW_FPS',
        label: 'LOW FPS',
        severity: 'crit',
        detail: `${Math.round(Math.min(this.currentFps, avg5))} FPS (<30)`,
      });
    }

    // Spread / oscillation check over last 10s
    const recent10 = Math.min(10, this.sampleCount);
    if (recent10 >= 4) {
      let lo = Infinity;
      let hi = -Infinity;
      let osc = 0;
      let prev = -1;
      for (let i = 0; i < recent10; i++) {
        const rIdx =
          (this.writeIdx - recent10 + i + PERF_HISTORY_CAPACITY) %
          PERF_HISTORY_CAPACITY;
        const v = this.fpsHistory[rIdx];
        if (v < lo) lo = v;
        if (v > hi) hi = v;
        if (prev >= 0 && Math.abs(v - prev) > 12) osc++;
        prev = v;
      }
      if (hi - lo > 18 || osc >= 3) {
        out.push({
          code: 'UNSTABLE_FPS',
          label: 'UNSTABLE',
          severity: 'warn',
          detail: `±${Math.round((hi - lo) * 0.5)} FPS spread`,
        });
      }
    }

    if (this.emaFrameMs > 33.3 || this.rawFrameMs > 33.3) {
      out.push({
        code: 'SLOW_FRAME',
        label: 'SLOW FRAME',
        severity: this.emaFrameMs > 50 ? 'crit' : 'warn',
        detail: `${this.emaFrameMs.toFixed(1)} ms`,
      });
    }

    if (this.lastSpikeAtMs > 0 && nowMs - this.lastSpikeAtMs < 3500) {
      out.push({
        code: 'SPIKE',
        label: 'SPIKE',
        severity: this.lastSpikeMs > 50 ? 'crit' : 'warn',
        detail: `${this.lastSpikeMs.toFixed(0)} ms peak`,
      });
    }

    if (this.memoryAvailable && this.memGrowthDetected) {
      const delta = this.heapUsedMB - Math.max(0, this.heapBaselineMB);
      out.push({
        code: 'MEM_GROWTH',
        label: 'MEM GROWTH',
        severity: 'warn',
        detail: `+${delta.toFixed(1)} MB trend`,
      });
    }

    const dynamicPooled =
      this.activeZombies +
      this.activeMonsters +
      this.activeProjectiles +
      this.activeParticlesVfx;
    if (dynamicPooled > 260) {
      out.push({
        code: 'HIGH_OBJECTS',
        label: 'HIGH OBJS',
        severity: 'warn',
        detail: `${dynamicPooled} dynamic`,
      });
    }

    this.warnings = out;
  }

  public resetStats(): void {
    this.fpsHistory.fill(0);
    this.frameTimeHistory.fill(0);
    this.heapHistoryMB.fill(-1);
    this.writeIdx = 0;
    this.sampleCount = 0;
    this.rawFrameMs = 0;
    this.prevRawFrameMs = 0;
    this.emaFrameMs = 16.67;
    this.rollingAvgMs = 16.67;
    this.updateMs = 0;
    this.sortMs = 0;
    this.renderMs = 0;
    this.currentFps = 0;
    this.minFps = Infinity;
    this.maxFps = 0;
    this.fpsSumTotal = 0;
    this.fpsTotalFrames = 0;
    this.spikeCount = 0;
    this.stutterCount = 0;
    this.lastSpikeAtMs = 0;
    this.lastSpikeMs = 0;
    this.bucketFrames = 0;
    this.bucketMs = 0;
    this.bucketMaxMs = 0;
    this.warnings = [];
    this.memRisingStreak = 0;
    this.memGrowthDetected = false;
    this.markFrameSkip();

    const mem = readJsHeap();
    this.memoryAvailable = mem.available;
    if (mem.available) {
      this.heapUsedMB = mem.usedMB;
      this.heapLimitMB = mem.limitMB;
      this.heapBaselineMB = mem.usedMB;
      this.prevSampleHeapMB = mem.usedMB;
    } else {
      this.heapUsedMB = -1;
      this.heapLimitMB = -1;
      this.heapBaselineMB = -1;
      this.prevSampleHeapMB = -1;
    }

    resetIsoCacheCounters();
    resetGlowCacheCounters();
    resetModularSpriteCacheCounters();
    resetMonsterCacheCounters();
    this.emit();
  }

  /** Computes the throttled UI snapshot (called at 2 Hz only by PerfMonitorOverlay). */
  public getSnapshot(): PerfSnapshot {
    let avgFps = 0;
    if (this.sampleCount > 0) {
      let sum = 0;
      for (let i = 0; i < this.sampleCount; i++) sum += this.fpsHistory[i];
      avgFps = sum / this.sampleCount;
    } else if (this.fpsTotalFrames > 0) {
      avgFps = this.fpsSumTotal / this.fpsTotalFrames;
    }

    const heapDeltaMB =
      this.memoryAvailable && this.heapBaselineMB >= 0 && this.heapUsedMB >= 0
        ? this.heapUsedMB - this.heapBaselineMB
        : 0;

    return {
      enabled: this.enabled,
      expanded: this.expanded,
      currentFps: this.currentFps,
      avgFps,
      minFps: Number.isFinite(this.minFps) ? this.minFps : 0,
      maxFps: this.maxFps,
      rawFrameMs: this.rawFrameMs,
      emaFrameMs: this.emaFrameMs,
      updateMs: this.updateMs,
      sortMs: this.sortMs,
      renderMs: this.renderMs,
      spikeCount: this.spikeCount,
      stutterCount: this.stutterCount,
      sampleCount: this.sampleCount,
      writeIdx: this.writeIdx,
      memoryAvailable: this.memoryAvailable,
      heapUsedMB: this.heapUsedMB,
      heapLimitMB: this.heapLimitMB,
      heapBaselineMB: this.heapBaselineMB,
      heapDeltaMB,
      activeObjectsTotal: this.activeObjectsTotal,
      activeZombies: this.activeZombies,
      activeMonsters: this.activeMonsters,
      activeWorshipMonsters: this.activeWorshipMonsters,
      dormantEnemies: this.dormantEnemies,
      activeNpcs: this.activeNpcs,
      activeProjectiles: this.activeProjectiles,
      activeParticlesVfx: this.activeParticlesVfx,
      visibleBuildings: this.visibleBuildings,
      visibleChunks: this.visibleChunks,
      groundCache: {...this.groundCache},
      buildingCache: {...this.buildingCache},
      propCache: {...this.propCache},
      glowCache: {...this.glowCache},
      characterCache: {...this.characterCache},
      monsterCache: {...this.monsterCache},
      totalCacheEntries: this.totalCacheEntries,
      totalCacheHits: this.totalCacheHits,
      totalCacheMisses: this.totalCacheMisses,
      totalCacheHitRatePct: this.totalCacheHitRatePct,
      totalEstCacheBytes: this.totalEstCacheBytes,
      warnings: this.warnings.slice(),
      lastSampleAtMs: this.lastSampleAtMs,
    };
  }
}

export const perfMonitor = new PerfMonitorController();
