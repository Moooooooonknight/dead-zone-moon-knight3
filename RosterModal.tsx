// tslint:disable
/* eslint-disable */
import {
  RotateCw,
  Shield,
  Sparkles,
  Star,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {THEME} from '../constants';
import {
  CharacterBlueprint,
  CharacterCategory,
  CharacterProgressEntry,
  CharacterRarity,
  computeScaledStats,
  DISTRICT_LABELS,
  getAllCharacters,
  getCharacterUpgradeCost,
  getDatabaseStats,
  RARITY_COLORS,
  RARITY_ORDER,
} from '../game/characterDatabase';
import {
  DIR_LABELS_8,
  drawModularCharacterPreview,
  getSpriteCacheStats,
  ModularAnimState,
} from '../game/modularRenderer';
import {MenuOverlay} from '../utils/helper';

export interface RosterModalProps {
  isPlaying: boolean;
  scrap: number;
  selectedSurvivorId: string;
  unlockedIds: string[];
  discoveredIds: string[];
  progress: Record<string, CharacterProgressEntry>;
  onClose: () => void;
  onEquip: (id: string) => void;
  onUnlock: (id: string) => void;
  onUpgrade: (id: string) => void;
  onSpawnHunt: (id: string) => void;
}

type CategoryFilter = 'all' | CharacterCategory;
type StatusFilter = 'all' | 'featured' | 'unlocked' | 'discovered';

const PAGE_SIZE = 24;

function ModularThumb({bp}: {bp: CharacterBlueprint}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    drawModularCharacterPreview(ctx, bp, c.width, c.height, 0, 'idle', 0.2);
  }, [bp]);

  return (
    <canvas
      ref={ref}
      width={88}
      height={88}
      className="w-16 h-16 sm:w-[74px] sm:h-[74px] mx-auto block shrink-0"
    />
  );
}

function ModularAnimatedInspector({
  bp,
  dirIndex,
  animState,
}: {
  bp: CharacterBlueprint;
  dirIndex: number;
  animState: ModularAnimState;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const dirRef = useRef(dirIndex);
  const stateRef = useRef(animState);
  dirRef.current = dirIndex;
  stateRef.current = animState;

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const render = (now: number) => {
      const c = ref.current;
      if (c) {
        const ctx = c.getContext('2d');
        if (ctx) {
          drawModularCharacterPreview(
            ctx,
            bp,
            c.width,
            c.height,
            dirRef.current,
            stateRef.current,
            (now - start) / 1000,
          );
        }
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [bp]);

  return (
    <canvas
      ref={ref}
      width={220}
      height={200}
      className="w-[180px] h-[164px] sm:w-[220px] sm:h-[200px] mx-auto block"
    />
  );
}

function fmtLabel(raw: string): string {
  return raw.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function RosterModal({
  isPlaying,
  scrap,
  selectedSurvivorId,
  unlockedIds,
  discoveredIds,
  progress,
  onClose,
  onEquip,
  onUnlock,
  onUpgrade,
  onSpawnHunt,
}: RosterModalProps) {
  const allChars = useMemo(() => getAllCharacters(), []);
  const dbStats = useMemo(() => getDatabaseStats(), []);

  const unlockedSet = useMemo(() => new Set(unlockedIds), [unlockedIds]);
  const discoveredSet = useMemo(() => new Set(discoveredIds), [discoveredIds]);

  const [catFilter, setCatFilter] = useState<CategoryFilter>('all');
  const [rarityFilter, setRarityFilter] = useState<'all' | CharacterRarity>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [selectedId, setSelectedId] = useState<string>(selectedSurvivorId || 'SUR-0001');
  const [dirIndex, setDirIndex] = useState<number>(0);
  const [animState, setAnimState] = useState<ModularAnimState>('idle');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allChars.filter((c) => {
      if (catFilter !== 'all' && c.category !== catFilter) return false;
      if (rarityFilter !== 'all' && c.rarity !== rarityFilter) return false;
      if (statusFilter === 'featured' && !c.featured) return false;
      if (statusFilter === 'unlocked' && !unlockedSet.has(c.id)) return false;
      if (statusFilter === 'discovered' && !discoveredSet.has(c.id)) return false;
      if (q) {
        if (
          !c.name.toLowerCase().includes(q) &&
          !c.callsign.toLowerCase().includes(q) &&
          !c.id.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [allChars, catFilter, rarityFilter, statusFilter, search, unlockedSet, discoveredSet]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pageItems = useMemo(
    () => filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE),
    [filtered, safePage],
  );

  const selectedBp = useMemo(
    () => allChars.find((c) => c.id === selectedId) ?? filtered[0] ?? allChars[0],
    [allChars, selectedId, filtered],
  );

  const selProg = progress[selectedBp.id] ?? {level: 1, xp: 0, kills: 0};
  const selStats = computeScaledStats(selectedBp, selProg.level);
  const selUnlocked = unlockedSet.has(selectedBp.id);
  const selDiscovered = discoveredSet.has(selectedBp.id);
  const selEquipped = selectedBp.id === selectedSurvivorId;
  const upgradeCost = getCharacterUpgradeCost(selProg.level, selectedBp.rarity);
  const cacheStats = getSpriteCacheStats();

  const handleFilterChange = <T,>(setter: (v: T) => void, val: T) => {
    setter(val);
    setPage(0);
  };

  return (
    <MenuOverlay layout="fill" tone="neutral" zIndex={62} backdropClassName="bg-[#080b14]/92">
      <div className="w-full h-full flex flex-col p-2 sm:p-4 max-w-6xl mx-auto">
        <div className="w-full max-h-[calc(100dvh-16px)] flex flex-col bg-[#0e1120] border-2 border-cyan-400/70 rounded-xl shadow-[0_0_50px_rgba(34,211,238,0.2)] overflow-hidden">
          {/* Header Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 bg-slate-950/90 border-b border-slate-800 shrink-0">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <h2
                className="text-sm sm:text-lg font-bold text-cyan-300 tracking-wider"
                style={{fontFamily: THEME.fontDisplay}}>
                MODULAR ROSTER &amp; CODEX
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-emerald-950/90 border border-emerald-400/70 text-[10px] font-bold text-emerald-300 whitespace-nowrap">
                {dbStats.uniqueCount.toLocaleString()} Unique · 0 Duplicates
              </span>
              <span className="hidden md:inline-block px-2 py-0.5 rounded-full bg-slate-900 border border-slate-700 text-[10px] text-slate-300 whitespace-nowrap">
                {dbStats.byCategory.survivor} SUR / {dbStats.byCategory.zombie} ZOM / {dbStats.byCategory.mutant} MUT / {dbStats.byCategory.boss} BOS
              </span>
              <span className="hidden lg:inline-block text-[10px] text-slate-500">
                Atlas LRU {cacheStats.cached}/{cacheStats.max}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="px-2.5 py-1 rounded-md bg-amber-950/70 border border-amber-400/60 text-[11px] font-bold text-amber-300 whitespace-nowrap tabular-nums">
                SCRAP: {scrap}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Roster"
                className="p-1.5 min-w-[36px] min-h-[36px] rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 flex items-center justify-center cursor-pointer">
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Filter Toolbar */}
          <div className="px-3 py-2 bg-slate-950/60 border-b border-slate-800/80 flex flex-col gap-2 shrink-0">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  {id: 'all', label: `ALL (${dbStats.total})`},
                  {id: 'survivor', label: `SUR (${dbStats.byCategory.survivor})`},
                  {id: 'zombie', label: `ZOM (${dbStats.byCategory.zombie})`},
                  {id: 'mutant', label: `MUT (${dbStats.byCategory.mutant})`},
                  {id: 'boss', label: `BOS (${dbStats.byCategory.boss})`},
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleFilterChange(setCatFilter, t.id)}
                  className={`px-2 py-1 rounded border text-[10px] sm:text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                    catFilter === t.id
                      ? 'bg-cyan-500/25 border-cyan-300 text-cyan-200'
                      : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
                  }`}>
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="text"
                value={search}
                onChange={(e) => handleFilterChange(setSearch, e.target.value)}
                placeholder="Search Name, Callsign, or ID (e.g. BOS-0042)..."
                className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-md bg-slate-900 border border-slate-700 focus:border-cyan-400 outline-none text-xs text-white placeholder-slate-500"
              />
              <select
                value={rarityFilter}
                onChange={(e) =>
                  handleFilterChange(setRarityFilter, e.target.value as 'all' | CharacterRarity)
                }
                aria-label="Filter by Rarity"
                className="px-2 py-1.5 rounded-md bg-slate-900 border border-slate-700 text-[11px] text-slate-200">
                <option value="all">All Rarities</option>
                {RARITY_ORDER.map((r) => (
                  <option key={r} value={r}>
                    {fmtLabel(r)}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) =>
                  handleFilterChange(setStatusFilter, e.target.value as StatusFilter)
                }
                aria-label="Filter by Status"
                className="px-2 py-1.5 rounded-md bg-slate-900 border border-slate-700 text-[11px] text-slate-200">
                <option value="all">All Status</option>
                <option value="featured">Flagship 20</option>
                <option value="unlocked">Unlocked ({unlockedIds.length})</option>
                <option value="discovered">Discovered ({discoveredIds.length})</option>
              </select>
            </div>
          </div>

          {/* Main Split Body: Paginated Grid + Detail Inspector */}
          <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden">
            {/* Left: Paginated Card Grid */}
            <div className="flex-1 min-w-0 flex flex-col lg:overflow-hidden">
              <div className="flex-1 overflow-y-auto p-2.5 sm:p-3">
                {pageItems.length === 0 ? (
                  <div className="text-center text-sm text-slate-400 py-10">
                    No characters match your search filters.
                  </div>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-4 xl:grid-cols-6 gap-2">
                    {pageItems.map((bp) => {
                      const isSel = bp.id === selectedBp.id;
                      const isEq = bp.id === selectedSurvivorId;
                      const isOwned = unlockedSet.has(bp.id);
                      const isDisc = discoveredSet.has(bp.id);
                      const rCol = RARITY_COLORS[bp.rarity];
                      const lvl = progress[bp.id]?.level ?? 1;
                      return (
                        <button
                          key={bp.id}
                          type="button"
                          onClick={() => setSelectedId(bp.id)}
                          className={`relative rounded-lg border-2 p-1.5 text-left transition-transform cursor-pointer flex flex-col items-center bg-slate-950/90 hover:scale-[1.03] ${
                            isSel ? 'ring-2 ring-cyan-300' : ''
                          }`}
                          style={{
                            borderColor: isEq ? '#10b981' : isSel ? '#22d3ee' : `${rCol}88`,
                          }}>
                          <div className="w-full flex items-center justify-between text-[8px] font-bold">
                            <span style={{color: rCol}}>{bp.id}</span>
                            {bp.featured && <Star size={9} className="text-amber-300 fill-amber-300" />}
                          </div>

                          <ModularThumb bp={bp} />

                          <div className="w-full text-[9px] sm:text-[10px] font-bold text-white truncate text-center leading-tight mt-0.5">
                            {bp.name}
                          </div>
                          <div className="w-full flex items-center justify-between text-[8px] mt-0.5">
                            <span style={{color: rCol}} className="uppercase">
                              {bp.rarity.slice(0, 4)}
                            </span>
                            {isEq ? (
                              <span className="text-emerald-300 font-bold">ACTIVE</span>
                            ) : bp.category === 'survivor' ? (
                              <span className={isOwned ? 'text-cyan-300 font-bold' : 'text-slate-500'}>
                                {isOwned ? `LV.${lvl}` : `${bp.unlockCost}S`}
                              </span>
                            ) : (
                              <span className={isDisc ? 'text-amber-300 font-bold' : 'text-slate-600'}>
                                {isDisc ? 'SEEN' : '---'}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Pagination Footer */}
              <div className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-950/90 border-t border-slate-800 text-xs shrink-0">
                <span className="text-slate-400 text-[10px] sm:text-xs tabular-nums">
                  {filtered.length.toLocaleString()} results · Page {safePage + 1}/{totalPages}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1 cursor-pointer">
                    ◀ Prev
                  </button>
                  <button
                    type="button"
                    disabled={safePage >= totalPages - 1}
                    onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1 cursor-pointer">
                    Next ▶
                  </button>
                </div>
              </div>
            </div>

            {/* Right: Interactive Live Inspector & Actions */}
            <div className="w-full lg:w-[320px] xl:w-[350px] shrink-0 bg-slate-950/90 border-t lg:border-t-0 lg:border-l border-slate-800 p-3 flex flex-col gap-2.5 overflow-y-auto">
              {/* Top Identity Header */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className="text-[10px] font-bold px-1.5 py-0.5 rounded uppercase"
                      style={{
                        backgroundColor: `${RARITY_COLORS[selectedBp.rarity]}28`,
                        color: RARITY_COLORS[selectedBp.rarity],
                        border: `1px solid ${RARITY_COLORS[selectedBp.rarity]}88`,
                      }}>
                      {selectedBp.rarity}
                    </span>
                    <span className="text-[10px] font-bold text-slate-400">
                      {selectedBp.id}
                    </span>
                    {selectedBp.featured && (
                      <span className="text-[9px] font-bold text-amber-300 flex items-center gap-0.5">
                        <Star size={10} className="fill-amber-300" /> FLAGSHIP
                      </span>
                    )}
                  </div>
                  <h3
                    className="text-base font-bold text-white leading-tight mt-1"
                    style={{fontFamily: THEME.fontDisplay}}>
                    {selectedBp.name}
                  </h3>
                  <div className="text-[10px] text-cyan-300">
                    {selectedBp.callsign} · {fmtLabel(selectedBp.category)} · {DISTRICT_LABELS[selectedBp.districtAffinity]}
                  </div>
                </div>
              </div>

              {/* Live Animated 8-Direction Viewer */}
              <div className="rounded-lg bg-[#090d19] border border-slate-800 p-2 flex flex-col items-center gap-2">
                <ModularAnimatedInspector
                  bp={selectedBp}
                  dirIndex={dirIndex}
                  animState={animState}
                />
                <div className="w-full flex items-center justify-between gap-1">
                  <button
                    type="button"
                    onClick={() => setDirIndex((d) => (d + 7) % 8)}
                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 text-[10px] font-bold cursor-pointer">
                    ◀ Rot
                  </button>
                  <span className="text-[10px] font-bold text-cyan-300 tabular-nums">
                    DIR: {DIR_LABELS_8[dirIndex]}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDirIndex((d) => (d + 1) % 8)}
                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 text-[10px] font-bold cursor-pointer">
                    Rot ▶
                  </button>
                </div>
                <div className="w-full grid grid-cols-3 gap-1">
                  {(['idle', 'walk', 'attack'] as ModularAnimState[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setAnimState(st)}
                      className={`py-1 rounded border text-[10px] font-bold uppercase cursor-pointer ${
                        animState === st
                          ? 'bg-violet-600/80 border-violet-300 text-white'
                          : 'bg-slate-900 border-slate-700 text-slate-400'
                      }`}>
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {/* Real Working Actions */}
              {selectedBp.category === 'survivor' ? (
                <div className="flex flex-col gap-1.5">
                  {selEquipped ? (
                    <div className="w-full py-2 rounded-lg bg-emerald-950/70 border border-emerald-400 text-emerald-300 text-xs font-extrabold text-center flex items-center justify-center gap-1.5">
                      <Shield size={14} /> EQUIPPED &amp; ACTIVE (LV.{selProg.level})
                    </div>
                  ) : selUnlocked ? (
                    <button
                      type="button"
                      onClick={() => onEquip(selectedBp.id)}
                      className="w-full min-h-[42px] rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-extrabold tracking-wider cursor-pointer">
                      EQUIP {selectedBp.callsign}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={scrap < selectedBp.unlockCost}
                      onClick={() => onUnlock(selectedBp.id)}
                      className={`w-full min-h-[42px] rounded-lg text-xs font-extrabold tracking-wider cursor-pointer ${
                        scrap >= selectedBp.unlockCost
                          ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                          : 'bg-slate-800 text-slate-500 border border-slate-700'
                      }`}>
                      UNLOCK ({selectedBp.unlockCost} SCRAP)
                    </button>
                  )}

                  {selUnlocked && selProg.level < 10 && (
                    <button
                      type="button"
                      disabled={scrap < upgradeCost}
                      onClick={() => onUpgrade(selectedBp.id)}
                      className={`w-full min-h-[38px] rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                        scrap >= upgradeCost
                          ? 'bg-cyan-500/25 hover:bg-cyan-500/40 border border-cyan-300 text-cyan-100'
                          : 'bg-slate-900 border border-slate-800 text-slate-500'
                      }`}>
                      <Zap size={13} /> UPGRADE LV.{selProg.level} → LV.{selProg.level + 1} ({upgradeCost} Scrap)
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-[11px]">
                    <span className={selDiscovered ? 'text-amber-300 font-bold' : 'text-slate-500'}>
                      {selDiscovered ? 'CODEX DISCOVERED' : 'UNDISCOVERED'}
                    </span>
                    <span className="text-rose-300 font-bold tabular-nums flex items-center gap-1">
                      <Trophy size={12} /> {selProg.kills} KILLS
                    </span>
                  </div>
                  {isPlaying && (
                    <button
                      type="button"
                      onClick={() => onSpawnHunt(selectedBp.id)}
                      className="w-full min-h-[40px] rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold tracking-wider flex items-center justify-center gap-1.5 cursor-pointer">
                      <RotateCw size={14} /> SPAWN HUNT IN CITY
                    </button>
                  )}
                </div>
              )}

              {/* Stats & Perk */}
              <div className="grid grid-cols-3 gap-1.5 text-center bg-slate-900/90 border border-slate-800 rounded-lg p-2 text-[10px]">
                <div>
                  <div className="text-slate-500">HP</div>
                  <div className="font-bold text-emerald-300 tabular-nums">{selStats.hp}</div>
                </div>
                <div>
                  <div className="text-slate-500">SPD</div>
                  <div className="font-bold text-cyan-300 tabular-nums">{selStats.speed}</div>
                </div>
                <div>
                  <div className="text-slate-500">DMG</div>
                  <div className="font-bold text-rose-300 tabular-nums">{selStats.damage}</div>
                </div>
              </div>

              <div className="rounded-lg bg-violet-950/35 border border-violet-500/40 px-2.5 py-1.5 text-[10px] flex items-center justify-between gap-2">
                <span className="text-violet-200 font-bold flex items-center gap-1">
                  <Sparkles size={11} /> {selectedBp.category === 'survivor' ? 'PERK' : 'TRAIT'}
                </span>
                <span className="text-white font-bold">{selectedBp.perkLabel}</span>
              </div>

              {/* Modular DNA Breakdown */}
              <div className="rounded-lg bg-slate-900/70 border border-slate-800 p-2 text-[10px] space-y-1">
                <div className="font-bold text-slate-300 uppercase tracking-wider mb-1">
                  Modular DNA (Batch {selectedBp.batch})
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Face / Eyes</span>
                  <span className="text-slate-200 text-right">{fmtLabel(selectedBp.faceShape)} · {fmtLabel(selectedBp.eyeStyle)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Feature</span>
                  <span className="text-slate-200 text-right">{fmtLabel(selectedBp.faceFeature)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Hair / Crest</span>
                  <span className="text-slate-200 text-right">{fmtLabel(selectedBp.hairStyle)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Build / Pose</span>
                  <span className="text-slate-200 text-right">{fmtLabel(selectedBp.build)} · {fmtLabel(selectedBp.posture)} ({selectedBp.heightScale}x)</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Outfit / Armor</span>
                  <span className="text-slate-200 text-right">{fmtLabel(selectedBp.outfitStyle)} (T{selectedBp.armorTier})</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Mask / Pack</span>
                  <span className="text-slate-200 text-right">{fmtLabel(selectedBp.accessory)} · {fmtLabel(selectedBp.backpack)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Weapon / Limb</span>
                  <span className="text-slate-200 text-right">{fmtLabel(selectedBp.weaponType)} · {fmtLabel(selectedBp.mutationLimbs)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Anim / AI</span>
                  <span className="text-slate-200 text-right">{fmtLabel(selectedBp.animStyle)} · {fmtLabel(selectedBp.behavior)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Archetype</span>
                  <span className="text-amber-300 text-right">{selectedBp.personality}</span>
                </div>
                <div className="flex justify-between gap-2 pt-1 border-t border-slate-800/80">
                  <span className="text-slate-500">Kills</span>
                  <span className="text-slate-200 text-right tabular-nums">{selProg.kills}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </MenuOverlay>
  );
}
