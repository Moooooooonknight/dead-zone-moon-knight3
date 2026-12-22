// tslint:disable
/* eslint-disable */
import {RotateCw, Trophy, X} from 'lucide-react';
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {THEME} from '../constants';
import {
  ELEMENT_COLORS,
  ELEMENT_SHORT,
  getAllMonsters,
  getMonsterDatabaseStats,
  MONSTER_AI_BEHAVIORS,
  MONSTER_CATEGORIES,
  MONSTER_CATEGORY_META,
  MONSTER_ELEMENTS,
  MONSTER_RARITY_COLORS,
  MONSTER_RARITY_ORDER,
  MonsterAiBehavior,
  MonsterBlueprint,
  MonsterCategory,
  MonsterElement,
  MonsterRarity,
} from '../game/monsterDatabase';
import {
  drawMonsterPreview,
  getCachedMonsterThumb,
  getMonsterCacheStats,
  MonsterAnimState,
} from '../game/monsterRenderer';
import {MenuOverlay} from '../utils/helper';

export interface MonsterEncyclopediaModalProps {
  isPlaying: boolean;
  discoveredIds: string[];
  monsterKills: Record<string, number>;
  onClose: () => void;
  onSpawnHunt: (monsterId: string) => void;
}

const PAGE_SIZE = 24;

function fmtLabel(raw: string): string {
  return raw.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function MonsterThumb({m}: {m: MonsterBlueprint}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const cached = getCachedMonsterThumb(m);
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(cached, 0, 0, c.width, c.height);
  }, [m]);

  return (
    <canvas
      ref={ref}
      width={88}
      height={88}
      className="w-16 h-16 sm:w-[70px] sm:h-[70px] mx-auto block shrink-0"
    />
  );
}

function MonsterAnimatedInspector({
  m,
  animState,
}: {
  m: MonsterBlueprint;
  animState: MonsterAnimState;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef(animState);
  stateRef.current = animState;

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const render = (now: number) => {
      const c = ref.current;
      if (c) {
        const ctx = c.getContext('2d');
        if (ctx) {
          drawMonsterPreview(ctx, m, c.width, c.height, stateRef.current, (now - start) / 1000);
        }
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [m]);

  return (
    <canvas
      ref={ref}
      width={220}
      height={190}
      className="w-[180px] h-[156px] sm:w-[220px] sm:h-[190px] mx-auto block"
    />
  );
}

export function MonsterEncyclopediaModal({
  isPlaying,
  discoveredIds,
  monsterKills,
  onClose,
  onSpawnHunt,
}: MonsterEncyclopediaModalProps) {
  const allMonsters = useMemo(() => getAllMonsters(), []);
  const stats = useMemo(() => getMonsterDatabaseStats(), []);
  const discoveredSet = useMemo(() => new Set(discoveredIds), [discoveredIds]);

  const [catFilter, setCatFilter] = useState<'all' | MonsterCategory>('all');
  const [elemFilter, setElemFilter] = useState<'all' | MonsterElement>('all');
  const [aiFilter, setAiFilter] = useState<'all' | MonsterAiBehavior>('all');
  const [rarityFilter, setRarityFilter] = useState<'all' | MonsterRarity>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [selectedId, setSelectedId] = useState<string>('MON-0001');
  const [animState, setAnimState] = useState<MonsterAnimState>('move');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allMonsters.filter((m) => {
      if (catFilter !== 'all' && m.category !== catFilter) return false;
      if (elemFilter !== 'all' && m.element !== elemFilter) return false;
      if (aiFilter !== 'all' && m.aiBehavior !== aiFilter) return false;
      if (rarityFilter !== 'all' && m.rarity !== rarityFilter) return false;
      if (q) {
        if (!m.name.toLowerCase().includes(q) && !m.id.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [allMonsters, catFilter, elemFilter, aiFilter, rarityFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pageItems = useMemo(
    () => filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE),
    [filtered, safePage],
  );

  const selected = useMemo(
    () => allMonsters.find((m) => m.id === selectedId) ?? filtered[0] ?? allMonsters[0],
    [allMonsters, selectedId, filtered],
  );

  const cacheStats = getMonsterCacheStats();
  const handleFilter = <T,>(fn: (v: T) => void, val: T) => {
    fn(val);
    setPage(0);
  };

  return (
    <MenuOverlay layout="fill" tone="neutral" zIndex={64} backdropClassName="bg-[#070a12]/94">
      <div className="w-full h-full flex flex-col p-2 sm:p-4 max-w-6xl mx-auto">
        <div className="w-full max-h-[calc(100dvh-16px)] flex flex-col bg-[#0e1120] border-2 border-violet-400/75 rounded-xl shadow-[0_0_50px_rgba(124,58,237,0.28)] overflow-hidden">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-slate-950/90 border-b border-slate-800 shrink-0">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <h2
                className="text-sm sm:text-lg font-bold text-violet-300 tracking-wider"
                style={{fontFamily: THEME.fontDisplay}}>
                BESTIARY · 8,000 MONSTERS
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-emerald-950/90 border border-emerald-400/70 text-[10px] font-bold text-emerald-300 whitespace-nowrap">
                {stats.uniqueCount.toLocaleString()} Unique Species · 0 Duplicates
              </span>
              <span className="hidden lg:inline-block text-[10px] text-slate-400">
                Discovered: {discoveredIds.length.toLocaleString()} · LRU {cacheStats.cached}/{cacheStats.max}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Bestiary"
              className="p-1.5 min-w-[36px] min-h-[36px] rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 flex items-center justify-center cursor-pointer">
              <X size={16} />
            </button>
          </div>

          {/* Filters */}
          <div className="px-3 py-2 bg-slate-950/60 border-b border-slate-800 flex flex-col gap-1.5 shrink-0">
            <div className="flex items-center gap-1 overflow-x-auto pb-1 whitespace-nowrap">
              <button
                type="button"
                onClick={() => handleFilter(setCatFilter, 'all')}
                className={`px-2 py-1 rounded border text-[10px] font-bold cursor-pointer shrink-0 ${
                  catFilter === 'all'
                    ? 'bg-violet-500/30 border-violet-300 text-white'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}>
                ALL ({stats.total})
              </button>
              {MONSTER_CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => handleFilter(setCatFilter, c)}
                  className={`px-2 py-1 rounded border text-[10px] font-bold cursor-pointer shrink-0 ${
                    catFilter === c
                      ? 'bg-violet-500/30 border-violet-300 text-white'
                      : 'bg-slate-900 border-slate-700 text-slate-400'
                  }`}>
                  {MONSTER_CATEGORY_META[c].short} ({stats.byCategory[c]})
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="text"
                value={search}
                onChange={(e) => handleFilter(setSearch, e.target.value)}
                placeholder="Search ID or Name (e.g. MON-0420)..."
                className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500"
              />
              <select
                value={elemFilter}
                onChange={(e) => handleFilter(setElemFilter, e.target.value as 'all' | MonsterElement)}
                className="px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-[10px] text-slate-200">
                <option value="all">All Elements</option>
                {MONSTER_ELEMENTS.map((el) => (
                  <option key={el} value={el}>{fmtLabel(el)}</option>
                ))}
              </select>
              <select
                value={aiFilter}
                onChange={(e) => handleFilter(setAiFilter, e.target.value as 'all' | MonsterAiBehavior)}
                className="px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-[10px] text-slate-200">
                <option value="all">All AI</option>
                {MONSTER_AI_BEHAVIORS.map((ai) => (
                  <option key={ai} value={ai}>{fmtLabel(ai)}</option>
                ))}
              </select>
              <select
                value={rarityFilter}
                onChange={(e) => handleFilter(setRarityFilter, e.target.value as 'all' | MonsterRarity)}
                className="px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-[10px] text-slate-200">
                <option value="all">All Rarities</option>
                {MONSTER_RARITY_ORDER.map((r) => (
                  <option key={r} value={r}>{fmtLabel(r)}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Body: Paginated Grid + Animated Non-Human Inspector */}
          <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden">
            <div className="flex-1 min-w-0 flex flex-col lg:overflow-hidden">
              <div className="flex-1 overflow-y-auto p-2.5">
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-4 xl:grid-cols-6 gap-2">
                  {pageItems.map((m) => {
                    const isSel = m.id === selected.id;
                    const rCol = MONSTER_RARITY_COLORS[m.rarity];
                    const eCol = ELEMENT_COLORS[m.element];
                    const seen = discoveredSet.has(m.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSelectedId(m.id)}
                        className={`rounded-lg border-2 p-1.5 bg-slate-950/90 text-left flex flex-col items-center cursor-pointer hover:scale-[1.03] transition-transform ${
                          isSel ? 'ring-2 ring-cyan-300' : ''
                        }`}
                        style={{borderColor: isSel ? '#22d3ee' : `${rCol}88`}}>
                        <div className="w-full flex items-center justify-between text-[8px] font-bold">
                          <span style={{color: rCol}}>{m.id}</span>
                          <span style={{color: eCol}}>{ELEMENT_SHORT[m.element]}</span>
                        </div>
                        <MonsterThumb m={m} />
                        <div className="w-full text-[9px] font-bold text-white truncate text-center leading-tight">
                          {m.name}
                        </div>
                        <div className="w-full flex items-center justify-between text-[8px] mt-0.5">
                          <span className="text-slate-400 uppercase">{MONSTER_CATEGORY_META[m.category].short}</span>
                          <span className={seen ? 'text-emerald-300 font-bold' : 'text-slate-600'}>
                            {seen ? 'SEEN' : '---'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="flex items-center justify-between px-3 py-2 bg-slate-950/90 border-t border-slate-800 text-xs shrink-0">
                <span className="text-slate-400 text-[10px] tabular-nums">
                  {filtered.length.toLocaleString()} results · Page {safePage + 1}/{totalPages}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    className="px-2.5 py-1 rounded bg-slate-800 disabled:opacity-40 text-white text-[10px] font-bold cursor-pointer">
                    ◀ Prev
                  </button>
                  <button
                    type="button"
                    disabled={safePage >= totalPages - 1}
                    onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                    className="px-2.5 py-1 rounded bg-slate-800 disabled:opacity-40 text-white text-[10px] font-bold cursor-pointer">
                    Next ▶
                  </button>
                </div>
              </div>
            </div>

            {/* Right Inspector */}
            <div className="w-full lg:w-[320px] shrink-0 bg-slate-950/95 border-t lg:border-t-0 lg:border-l border-slate-800 p-3 flex flex-col gap-2 overflow-y-auto">
              <div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span
                    className="text-[10px] font-bold px-1.5 py-0.5 rounded uppercase border"
                    style={{
                      borderColor: MONSTER_RARITY_COLORS[selected.rarity],
                      color: MONSTER_RARITY_COLORS[selected.rarity],
                    }}>
                    {selected.rarity}
                  </span>
                  <span
                    className="text-[10px] font-bold px-1.5 py-0.5 rounded uppercase border"
                    style={{
                      borderColor: ELEMENT_COLORS[selected.element],
                      color: ELEMENT_COLORS[selected.element],
                    }}>
                    {selected.element}
                  </span>
                  <span className="text-[10px] text-slate-400 font-bold">{selected.id}</span>
                </div>
                <h3 className="text-base font-bold text-white mt-1" style={{fontFamily: THEME.fontDisplay}}>
                  {selected.name}
                </h3>
                <div className="text-[10px] text-cyan-300">
                  {selected.categoryLabel} · Habitat: {selected.habitatLabel}
                </div>
              </div>

              <div className="rounded-lg bg-[#090d19] border border-slate-800 p-2 flex flex-col items-center gap-2">
                <MonsterAnimatedInspector m={selected} animState={animState} />
                <div className="w-full grid grid-cols-3 gap-1">
                  {(['idle', 'move', 'attack'] as MonsterAnimState[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setAnimState(st)}
                      className={`py-1 rounded border text-[10px] font-bold uppercase cursor-pointer ${
                        animState === st
                          ? 'bg-violet-600/85 border-violet-300 text-white'
                          : 'bg-slate-900 border-slate-700 text-slate-400'
                      }`}>
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between px-2.5 py-1.5 rounded bg-slate-900 border border-slate-800 text-[10px]">
                <span className={discoveredSet.has(selected.id) ? 'text-emerald-300 font-bold' : 'text-slate-500'}>
                  {discoveredSet.has(selected.id) ? 'DISCOVERED' : 'UNDISCOVERED'}
                </span>
                <span className="text-amber-300 font-bold flex items-center gap-1 tabular-nums">
                  <Trophy size={12} /> {monsterKills[selected.id] ?? 0} KILLS
                </span>
              </div>

              {isPlaying && (
                <button
                  type="button"
                  onClick={() => onSpawnHunt(selected.id)}
                  className="w-full min-h-[42px] rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold tracking-wider flex items-center justify-center gap-1.5 cursor-pointer">
                  <RotateCw size={14} /> HUNT TEST (SPAWN IN WORLD)
                </button>
              )}

              <div className="grid grid-cols-4 gap-1 text-center bg-slate-900 border border-slate-800 rounded p-2 text-[10px]">
                <div><div className="text-slate-500">HP</div><div className="font-bold text-emerald-300">{selected.hp}</div></div>
                <div><div className="text-slate-500">DMG</div><div className="font-bold text-rose-300">{selected.damage}</div></div>
                <div><div className="text-slate-500">SPD</div><div className="font-bold text-cyan-300">{selected.speed}</div></div>
                <div><div className="text-slate-500">ARM</div><div className="font-bold text-amber-300">{selected.armor}</div></div>
              </div>

              <div className="rounded bg-slate-900/70 border border-slate-800 p-2 text-[10px] space-y-1">
                <div className="flex justify-between"><span className="text-slate-500">Weakness (1.5×)</span><span style={{color: ELEMENT_COLORS[selected.weakness]}} className="font-bold uppercase">{selected.weakness}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Resistance</span><span style={{color: ELEMENT_COLORS[selected.resistance]}} className="font-bold uppercase">{selected.resistance}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Ability</span><span className="text-amber-300 font-bold">{selected.specialAbility}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Locomotion</span><span className="text-slate-200">{fmtLabel(selected.locomotion)}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">AI Behavior</span><span className="text-slate-200">{fmtLabel(selected.aiBehavior)}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Body Plan</span><span className="text-slate-200">{fmtLabel(selected.bodyPlan)}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Limbs / Eyes</span><span className="text-slate-200">{selected.limbCount} / {selected.eyeCount} ({fmtLabel(selected.eyeOrgan)})</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Surface</span><span className="text-slate-200">{fmtLabel(selected.surfacePattern)}</span></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </MenuOverlay>
  );
}
