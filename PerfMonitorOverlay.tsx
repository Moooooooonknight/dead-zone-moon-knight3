// tslint:disable
/* eslint-disable */
import {Activity, RotateCw, X} from 'lucide-react';
import React, {useEffect, useRef, useState} from 'react';
import {THEME} from '../constants';
import {
  PERF_HISTORY_CAPACITY,
  perfMonitor,
  PerfSnapshot,
} from '../game/perfMonitor';

const GRAPH_W = 312;
const GRAPH_H = 108;

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

function drawTelemetryGraph(
  canvas: HTMLCanvasElement,
  snap: PerfSnapshot,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, GRAPH_W, GRAPH_H);

  // Subtle dark slate grid background
  ctx.fillStyle = 'rgba(10, 14, 26, 0.85)';
  ctx.fillRect(0, 0, GRAPH_W, GRAPH_H);

  // Reference lines: 60 FPS, 30 FPS, 33.3ms frame time
  const y60 = GRAPH_H - (60 / 90) * (GRAPH_H - 12) - 6;
  const y30 = GRAPH_H - (30 / 90) * (GRAPH_H - 12) - 6;

  ctx.strokeStyle = 'rgba(16, 185, 129, 0.28)';
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(0, y60);
  ctx.lineTo(GRAPH_W, y60);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(245, 158, 11, 0.28)';
  ctx.beginPath();
  ctx.moveTo(0, y30);
  ctx.lineTo(GRAPH_W, y30);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.font = 'bold 8px JetBrains Mono, monospace';
  ctx.fillStyle = 'rgba(110, 231, 183, 0.65)';
  ctx.fillText('60', 3, y60 - 2);
  ctx.fillStyle = 'rgba(252, 211, 77, 0.65)';
  ctx.fillText('30', 3, y30 - 2);

  const count = snap.sampleCount;
  if (count < 2) {
    ctx.fillStyle = 'rgba(148, 163, 184, 0.7)';
    ctx.textAlign = 'center';
    ctx.fillText('Sampling 60s history (1 Hz)...', GRAPH_W * 0.5, GRAPH_H * 0.52);
    ctx.textAlign = 'left';
    return;
  }

  const fpsBuf = perfMonitor.fpsHistory;
  const msBuf = perfMonitor.frameTimeHistory;
  const heapBuf = perfMonitor.heapHistoryMB;
  const stepX = GRAPH_W / Math.max(1, PERF_HISTORY_CAPACITY - 1);
  const startOffset = PERF_HISTORY_CAPACITY - count;

  // 1. Frame Time line (amber, scaled 0..66.6ms so 33.3ms lands mid-chart)
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const rIdx =
      (snap.writeIdx - count + i + PERF_HISTORY_CAPACITY) % PERF_HISTORY_CAPACITY;
    const ms = Math.min(66.6, Math.max(0, msBuf[rIdx]));
    const x = (startOffset + i) * stepX;
    const y = GRAPH_H - (ms / 66.6) * (GRAPH_H - 12) - 6;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // 2. Heap Memory line (bio-violet, only when real performance.memory is available)
  if (snap.memoryAvailable) {
    let minM = Infinity;
    let maxM = -Infinity;
    for (let i = 0; i < count; i++) {
      const rIdx =
        (snap.writeIdx - count + i + PERF_HISTORY_CAPACITY) %
        PERF_HISTORY_CAPACITY;
      const v = heapBuf[rIdx];
      if (v >= 0) {
        if (v < minM) minM = v;
        if (v > maxM) maxM = v;
      }
    }
    if (Number.isFinite(minM) && Number.isFinite(maxM)) {
      const span = Math.max(8, maxM - minM + 4);
      const base = Math.max(0, minM - 2);
      ctx.strokeStyle = '#a78bfa';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      let started = false;
      for (let i = 0; i < count; i++) {
        const rIdx =
          (snap.writeIdx - count + i + PERF_HISTORY_CAPACITY) %
          PERF_HISTORY_CAPACITY;
        const v = heapBuf[rIdx];
        if (v < 0) continue;
        const x = (startOffset + i) * stepX;
        const y = GRAPH_H - ((v - base) / span) * (GRAPH_H - 12) - 6;
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
    }
  }

  // 3. FPS line (cyber cyan / emerald, scaled 0..90 FPS)
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const rIdx =
      (snap.writeIdx - count + i + PERF_HISTORY_CAPACITY) % PERF_HISTORY_CAPACITY;
    const fps = Math.min(90, Math.max(0, fpsBuf[rIdx]));
    const x = (startOffset + i) * stepX;
    const y = GRAPH_H - (fps / 90) * (GRAPH_H - 12) - 6;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Subtle right-edge baseline markers
  ctx.fillStyle = 'rgba(245, 158, 11, 0.72)';
  ctx.textAlign = 'right';
  ctx.fillText('33ms', GRAPH_W - 3, GRAPH_H * 0.5 - 2);
  ctx.textAlign = 'left';
}

export function PerfMonitorOverlay(): React.ReactElement | null {
  const [enabled, setEnabled] = useState(() => perfMonitor.enabled);
  const [expanded, setExpanded] = useState(() => perfMonitor.expanded);
  const [snap, setSnap] = useState<PerfSnapshot>(() => perfMonitor.getSnapshot());
  const graphRef = useRef<HTMLCanvasElement>(null);

  // Lightweight subscription for ON/OFF & expand/collapse only
  useEffect(() => {
    return perfMonitor.subscribe(() => {
      setEnabled(perfMonitor.enabled);
      setExpanded(perfMonitor.expanded);
      if (perfMonitor.enabled) {
        setSnap(perfMonitor.getSnapshot());
      }
    });
  }, []);

  // Throttled 2 Hz (500ms) refresh strictly while monitor is enabled!
  useEffect(() => {
    if (!enabled) return;
    const tick = () => {
      const next = perfMonitor.getSnapshot();
      setSnap(next);
      if (expanded && graphRef.current) {
        drawTelemetryGraph(graphRef.current, next);
      }
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [enabled, expanded]);

  // Draw immediately when expanding
  useEffect(() => {
    if (enabled && expanded && graphRef.current) {
      drawTelemetryGraph(graphRef.current, snap);
    }
  }, [enabled, expanded, snap]);

  // Literally zero DOM / zero timers / zero listeners when disabled!
  if (!enabled) return null;

  const hasCrit = snap.warnings.some((w) => w.severity === 'crit');
  const hasWarn = snap.warnings.length > 0;
  const dotColor =
    snap.currentFps > 0 && snap.currentFps < 30
      ? '#e11d48'
      : hasCrit
        ? '#e11d48'
        : snap.currentFps > 0 && snap.currentFps < 50
          ? '#f59e0b'
          : hasWarn
            ? '#f59e0b'
            : '#10b981';
  const fpsDisplay = snap.currentFps > 0 ? Math.round(snap.currentFps) : '--';
  const msDisplay = snap.rawFrameMs > 0 ? snap.emaFrameMs.toFixed(1) : '--';

  // Collapsed Mini Badge tucked safely below the top-left Mission chip (0 touch-corner overlap!)
  if (!expanded) {
    return (
      <button
        type="button"
        onClick={() => perfMonitor.setExpanded(true)}
        aria-label="Expand Performance Monitor"
        style={{fontFamily: THEME.fontBody}}
        className="pointer-events-auto absolute top-[50px] sm:top-[66px] left-2 z-[28] flex items-center gap-1.5 px-2 py-1 rounded-md bg-slate-950/78 hover:bg-slate-900/90 backdrop-blur-sm border border-slate-700/75 text-[10px] font-bold text-slate-100 shadow-lg cursor-pointer touch-manipulation">
        <span
          className={`w-2 h-2 rounded-full shrink-0 ${hasCrit ? 'animate-pulse' : ''}`}
          style={{backgroundColor: dotColor, boxShadow: `0 0 6px ${dotColor}`}}
        />
        <span className="tabular-nums text-cyan-300">{fpsDisplay} FPS</span>
        <span className="text-slate-500">·</span>
        <span className="tabular-nums text-amber-300">{msDisplay}ms</span>
      </button>
    );
  }

  return (
    <div
      style={{fontFamily: THEME.fontBody}}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className="pointer-events-auto absolute top-2 left-2 z-[35] w-[min(342px,calc(100vw-16px))] max-h-[calc(100dvh-88px)] overflow-y-auto touch-auto rounded-xl bg-[#0e1120]/90 backdrop-blur-md border border-cyan-500/50 shadow-[0_8px_32px_rgba(0,0,0,0.65)] text-[10px] text-slate-200 select-none">
      {/* Header */}
      <div className="sticky top-0 z-10 flex items-center justify-between gap-1.5 px-2.5 py-1.5 bg-[#0e1120]/95 border-b border-slate-700/80">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${hasCrit ? 'animate-pulse' : ''}`}
            style={{backgroundColor: dotColor, boxShadow: `0 0 6px ${dotColor}`}}
          />
          <Activity size={12} className="text-cyan-300 shrink-0" />
          <span
            className="font-bold tracking-wider text-cyan-200 truncate text-[10px]"
            style={{fontFamily: THEME.fontDisplay}}>
            PERF MONITOR
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => perfMonitor.resetStats()}
            title="Reset Statistics"
            aria-label="Reset Performance Statistics"
            className="min-w-[30px] min-h-[28px] px-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600/80 text-amber-300 flex items-center justify-center gap-0.5 font-bold cursor-pointer">
            <RotateCw size={11} />
            <span className="max-[350px]:hidden text-[9px]">RST</span>
          </button>
          <button
            type="button"
            onClick={() => perfMonitor.setExpanded(false)}
            title="Collapse"
            aria-label="Collapse Performance Monitor"
            className="min-w-[30px] min-h-[28px] px-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600/80 text-cyan-200 flex items-center justify-center font-bold text-[10px] cursor-pointer">
            ▲
          </button>
          <button
            type="button"
            onClick={() => perfMonitor.setEnabled(false)}
            title="Hide / Turn Off"
            aria-label="Turn Off Performance Monitor"
            className="min-w-[30px] min-h-[28px] px-1.5 rounded bg-rose-950/80 hover:bg-rose-900 border border-rose-500/60 text-rose-200 flex items-center justify-center cursor-pointer">
            <X size={13} />
          </button>
        </div>
      </div>

      <div className="p-2.5 space-y-2">
        {/* Live Warnings Strip */}
        <div className="flex flex-wrap items-center gap-1">
          {snap.warnings.length === 0 ? (
            <span className="px-1.5 py-0.5 rounded bg-emerald-950/75 border border-emerald-500/50 text-emerald-300 font-bold text-[9px]">
              ● NOMINAL
            </span>
          ) : (
            snap.warnings.map((w) => (
              <span
                key={w.code}
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-bold text-[9px] border ${
                  w.severity === 'crit'
                    ? 'bg-rose-950/85 border-rose-500/70 text-rose-300 animate-pulse'
                    : 'bg-amber-950/85 border-amber-500/70 text-amber-300'
                }`}>
                <span aria-hidden="true">⚠</span>
                {w.label}: {w.detail}
              </span>
            ))
          )}
        </div>

        {/* Frame Timing */}
        <div className="rounded-lg bg-slate-950/75 border border-slate-800 p-2 space-y-1">
          <div className="text-[9px] font-bold tracking-widest text-cyan-300">
            FRAME TIMING
          </div>
          <div className="grid grid-cols-4 gap-1 text-center">
            <div className="bg-slate-900/80 rounded px-1 py-0.5">
              <div className="text-[8px] text-slate-400">CUR</div>
              <div className="font-bold tabular-nums text-cyan-200">{fpsDisplay}</div>
            </div>
            <div className="bg-slate-900/80 rounded px-1 py-0.5">
              <div className="text-[8px] text-slate-400">AVG</div>
              <div className="font-bold tabular-nums text-slate-100">
                {snap.avgFps > 0 ? Math.round(snap.avgFps) : '--'}
              </div>
            </div>
            <div className="bg-slate-900/80 rounded px-1 py-0.5">
              <div className="text-[8px] text-slate-400">MIN</div>
              <div className="font-bold tabular-nums text-amber-300">
                {snap.minFps > 0 ? Math.round(snap.minFps) : '--'}
              </div>
            </div>
            <div className="bg-slate-900/80 rounded px-1 py-0.5">
              <div className="text-[8px] text-slate-400">MAX</div>
              <div className="font-bold tabular-nums text-emerald-300">
                {snap.maxFps > 0 ? Math.round(snap.maxFps) : '--'}
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between text-[9px] text-slate-300 pt-0.5">
            <span>
              Frame: <strong className="tabular-nums text-amber-300">{msDisplay}ms</strong>{' '}
              <span className="text-slate-500">
                (raw {snap.rawFrameMs > 0 ? snap.rawFrameMs.toFixed(1) : '--'})
              </span>
            </span>
            <span>
              Spk <strong className="tabular-nums text-rose-300">{snap.spikeCount}</strong> · Stt{' '}
              <strong className="tabular-nums text-amber-200">{snap.stutterCount}</strong>
            </span>
          </div>
          <div className="text-[9px] text-slate-300 border-t border-slate-800/70 pt-1 tabular-nums">
            CPU: Upd <strong className="text-cyan-300">{snap.updateMs.toFixed(2)}ms</strong> • Sort{' '}
            <strong className="text-violet-300">{snap.sortMs.toFixed(2)}ms</strong> • Draw{' '}
            <strong className="text-emerald-300">{snap.renderMs.toFixed(2)}ms</strong>
          </div>
        </div>

        {/* Real-Time 60s Canvas Graph */}
        <div className="rounded-lg bg-slate-950/75 border border-slate-800 p-1.5 space-y-1">
          <div className="flex items-center justify-between text-[8px] font-bold tracking-wider px-0.5">
            <span className="text-cyan-300">60s HISTORY (1 Hz)</span>
            <span className="flex items-center gap-2">
              <span className="text-cyan-300">■ FPS</span>
              <span className="text-amber-300">■ MS</span>
              <span className={snap.memoryAvailable ? 'text-violet-300' : 'text-slate-500'}>
                {snap.memoryAvailable ? '■ MEM' : 'MEM: N/A'}
              </span>
            </span>
          </div>
          <canvas
            ref={graphRef}
            width={GRAPH_W}
            height={GRAPH_H}
            className="w-full h-[92px] block rounded border border-slate-800/80"
          />
        </div>

        {/* Memory (JS Heap) */}
        <div className="rounded-lg bg-slate-950/75 border border-slate-800 p-2 space-y-0.5">
          <div className="text-[9px] font-bold tracking-widest text-violet-300">
            MEMORY (JS HEAP)
          </div>
          {snap.memoryAvailable ? (
            <div className="flex items-center justify-between text-[9px] tabular-nums">
              <span>
                Used: <strong className="text-violet-200">{snap.heapUsedMB.toFixed(1)} MB</strong>{' '}
                <span className="text-slate-500">/ {snap.heapLimitMB.toFixed(0)} MB</span>
              </span>
              <span
                className={
                  snap.heapDeltaMB > 8
                    ? 'text-amber-300 font-bold'
                    : 'text-emerald-300 font-bold'
                }>
                Δ {snap.heapDeltaMB >= 0 ? '+' : ''}
                {snap.heapDeltaMB.toFixed(1)} MB
              </span>
            </div>
          ) : (
            <div className="text-[9px] text-slate-400 italic">
              N/A (Browser API unavailable)
            </div>
          )}
        </div>

        {/* Engine & Caches */}
        <div className="rounded-lg bg-slate-950/75 border border-slate-800 p-2 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[9px] font-bold tracking-widest text-emerald-300">
              ENGINE &amp; CACHES
            </span>
            <span className="text-[9px] text-amber-300 font-bold tabular-nums">
              {formatBytes(snap.totalEstCacheBytes)} <span className="text-slate-500 font-normal">est.</span>
            </span>
          </div>

          <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[9px]">
            <div className="flex justify-between">
              <span className="text-slate-400">Objects Total</span>
              <strong className="tabular-nums text-white">{snap.activeObjectsTotal}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">NPCs / Allies</span>
              <strong className="tabular-nums text-cyan-200">{snap.activeNpcs}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Zombies / Mon</span>
              <strong className="tabular-nums text-rose-300">
                {snap.activeZombies}/{snap.activeMonsters}
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Dormant Pool</span>
              <strong className="tabular-nums text-slate-400">{snap.dormantEnemies}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Projectiles</span>
              <strong className="tabular-nums text-amber-200">{snap.activeProjectiles}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Particles/VFX</span>
              <strong className="tabular-nums text-violet-200">{snap.activeParticlesVfx}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Vis Buildings</span>
              <strong className="tabular-nums text-emerald-200">{snap.visibleBuildings}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Vis Chunks</span>
              <strong className="tabular-nums text-emerald-200">{snap.visibleChunks}</strong>
            </div>
          </div>

          <div className="border-t border-slate-800/80 pt-1 space-y-0.5 text-[9px]">
            <div className="flex justify-between font-bold text-slate-200">
              <span>All Caches ({snap.totalCacheEntries})</span>
              <span className="tabular-nums text-emerald-300">
                {snap.totalCacheHitRatePct.toFixed(1)}% ({snap.totalCacheHits}/{snap.totalCacheMisses})
              </span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Ground ({snap.groundCache.cached}/{snap.groundCache.max})</span>
              <span className="tabular-nums">
                {snap.groundCache.hitRatePct.toFixed(0)}% · {formatBytes(snap.groundCache.estBytes)} est.
              </span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Buildings ({snap.buildingCache.cached}/{snap.buildingCache.max})</span>
              <span className="tabular-nums">
                {snap.buildingCache.hitRatePct.toFixed(0)}% · {formatBytes(snap.buildingCache.estBytes)} est.
              </span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Props ({snap.propCache.cached}/{snap.propCache.max})</span>
              <span className="tabular-nums">
                {snap.propCache.hitRatePct.toFixed(0)}% · {formatBytes(snap.propCache.estBytes)} est.
              </span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Glow/Mask ({snap.glowCache.cached}/{snap.glowCache.max})</span>
              <span className="tabular-nums">
                {snap.glowCache.hitRatePct.toFixed(0)}% · {formatBytes(snap.glowCache.estBytes)} est.
              </span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Characters ({snap.characterCache.cached}/{snap.characterCache.max})</span>
              <span className="tabular-nums">
                {snap.characterCache.hitRatePct.toFixed(0)}% · {formatBytes(snap.characterCache.estBytes)} est.
              </span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Monsters ({snap.monsterCache.cached}/{snap.monsterCache.max})</span>
              <span className="tabular-nums">
                {snap.monsterCache.hitRatePct.toFixed(0)}% · {formatBytes(snap.monsterCache.estBytes)} est.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
