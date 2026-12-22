// tslint:disable
/* eslint-disable */
import {Shield, Sparkles, X, Zap} from 'lucide-react';
import React, {useState} from 'react';
import {THEME} from '../constants';
import {
  buyConsumableFromShop,
  buyEquipmentFromShop,
  buySafeHouseUpgrade,
  buyWeaponFromShop,
  claimQuestReward,
  craftItem,
  dismissCompanionAlly,
  equipMagicItem,
  getQuestProgress,
  recruitCompanionAlly,
  sellResourceForCoins,
  switchPlayerWeapon,
  upgradeWeaponLevel,
  consumeRpgItem,
} from '../game/engine';
import {MERCHANT_NPCS, MerchantId, STORY_COMPANIONS} from '../game/merchantsAndAllies';
import {ELEMENT_COLORS} from '../game/monsterDatabase';
import {CRAFT_RECIPES, SAFE_HOUSE_UPGRADES} from '../game/npcStory';
import {QUEST_CATEGORY_COLORS, QUEST_DEFS, QuestCategory} from '../game/quests';
import {
  CONSUMABLES,
  EQUIPMENT_ITEMS,
  getEquipmentById,
  getWeaponUpgradeCost,
  RPG_RARITY_COLORS,
  RPG_WEAPON_ORDER,
  RPG_WEAPONS,
  RpgWeaponCategory,
  WEAPON_CATEGORIES,
} from '../game/rpgItems';
import {WorldSim} from '../game/types';
import {MenuOverlay} from '../utils/helper';
import {WeaponIcon} from './WeaponIcon';

export type RpgHubTab = 'weapons' | 'magic' | 'shop' | 'quests' | 'allies' | 'craft';

export interface RpgHubModalProps {
  sim: WorldSim;
  initialTab?: RpgHubTab;
  initialMerchantId?: MerchantId;
  onClose: () => void;
  onRefresh: () => void;
  onScoreChange: (sc: number) => void;
  onOpenBestiary: () => void;
  onOpenRoster: () => void;
}

function fmt(raw: string): string {
  return raw.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function RpgHubModal({
  sim,
  initialTab = 'weapons',
  initialMerchantId = 'vance',
  onClose,
  onRefresh,
  onScoreChange,
  onOpenBestiary,
  onOpenRoster,
}: RpgHubModalProps) {
  const [tab, setTab] = useState<RpgHubTab>(initialTab);
  const [weaponCat, setWeaponCat] = useState<'all' | RpgWeaponCategory>('all');
  const [merchantId, setMerchantId] = useState<MerchantId>(initialMerchantId);
  const [questCat, setQuestCat] = useState<'all' | QuestCategory>('all');

  const p = sim.player;
  const merchant = MERCHANT_NPCS.find((m) => m.id === merchantId) ?? MERCHANT_NPCS[0];
  const activeWeaponDef = RPG_WEAPONS[p.activeWeapon];
  const activeWeaponLv = p.weaponLevels[p.activeWeapon] ?? 1;
  const activeUpgradeCost = getWeaponUpgradeCost(activeWeaponLv);

  const filteredWeapons = RPG_WEAPON_ORDER.map((id) => RPG_WEAPONS[id]).filter(
    (w) => weaponCat === 'all' || w.category === weaponCat,
  );
  const filteredQuests = QUEST_DEFS.filter((q) => questCat === 'all' || q.category === questCat);

  const doAction = (fn: () => void) => {
    fn();
    onRefresh();
  };

  return (
    <MenuOverlay layout="fill" tone="neutral" zIndex={58} backdropClassName="bg-[#070a12]/90">
      <div className="w-full h-full flex flex-col p-2 sm:p-4 max-w-5xl mx-auto">
        <div className="w-full max-h-[calc(100dvh-16px)] flex flex-col bg-[#0e1120] border-2 border-cyan-400/75 rounded-xl shadow-[0_0_45px_rgba(34,211,238,0.22)] overflow-hidden">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-slate-950/90 border-b border-slate-800 shrink-0">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <h2 className="text-sm sm:text-lg font-bold text-cyan-300 tracking-wider" style={{fontFamily: THEME.fontDisplay}}>
                RPG HUB
              </h2>
              <span className="px-2 py-0.5 rounded bg-amber-950/80 border border-amber-400/60 text-[10px] font-bold text-amber-300 tabular-nums">
                {p.coins}G
              </span>
              <span className="px-2 py-0.5 rounded bg-cyan-950/80 border border-cyan-400/60 text-[10px] font-bold text-cyan-200 tabular-nums">
                {p.shards} SHARD
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10px] font-bold text-slate-200 tabular-nums">
                {p.scrap} SCRAP
              </span>
              <span className="hidden sm:inline-block px-2 py-0.5 rounded bg-violet-950/70 border border-violet-400/60 text-[10px] font-bold text-violet-200 tabular-nums">
                {p.bioCores} CORE
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onOpenBestiary}
                className="px-2 py-1 rounded bg-violet-950/90 border border-violet-400/70 text-violet-200 text-[10px] font-bold cursor-pointer">
                BESTIARY (8K)
              </button>
              <button
                type="button"
                onClick={onOpenRoster}
                className="px-2 py-1 rounded bg-emerald-950/90 border border-emerald-400/70 text-emerald-200 text-[10px] font-bold flex items-center gap-1 cursor-pointer">
                <Sparkles size={11} /> ROSTER
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close RPG Hub"
                className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white cursor-pointer">
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Tab Bar */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1 p-2 bg-slate-950/60 border-b border-slate-800 shrink-0 text-[10px] font-bold">
            {([
              {id: 'weapons', label: 'WEAPONS (24)'},
              {id: 'magic', label: 'MAGIC & GEAR'},
              {id: 'shop', label: 'SHOP & FORGE'},
              {id: 'quests', label: 'QUESTS'},
              {id: 'allies', label: 'ALLIES'},
              {id: 'craft', label: 'CRAFT & BASE'},
            ] as const).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`py-2 rounded border cursor-pointer ${
                  tab === t.id
                    ? 'bg-cyan-500/30 border-cyan-300 text-white'
                    : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
                }`}>
                {t.label}
              </button>
            ))}
          </div>

          {/* Content */}
          <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
            {/* WEAPONS TAB */}
            {tab === 'weapons' && (
              <div className="space-y-2">
                <div className="flex items-center gap-1 overflow-x-auto pb-1 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => setWeaponCat('all')}
                    className={`px-2 py-1 rounded border text-[10px] font-bold cursor-pointer shrink-0 ${
                      weaponCat === 'all' ? 'bg-amber-500/30 border-amber-300 text-white' : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}>
                    ALL
                  </button>
                  {WEAPON_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setWeaponCat(cat)}
                      className={`px-2 py-1 rounded border text-[10px] font-bold uppercase cursor-pointer shrink-0 ${
                        weaponCat === cat ? 'bg-amber-500/30 border-amber-300 text-white' : 'bg-slate-900 border-slate-700 text-slate-400'
                      }`}>
                      {fmt(cat)}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {filteredWeapons.map((w) => {
                    const slot = p.weapons[w.id];
                    const owned = Boolean(slot?.unlocked);
                    const equipped = p.activeWeapon === w.id;
                    const lv = p.weaponLevels[w.id] ?? 1;
                    const upCost = getWeaponUpgradeCost(lv);
                    return (
                      <div
                        key={w.id}
                        className={`rounded-lg border p-2.5 flex items-center justify-between gap-2 ${
                          equipped
                            ? 'bg-amber-950/45 border-amber-400'
                            : owned
                              ? 'bg-slate-900/90 border-slate-700'
                              : 'bg-slate-950/70 border-slate-800/80'
                        }`}>
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-12 h-9 rounded bg-slate-950 border border-slate-800 flex items-center justify-center shrink-0">
                            <WeaponIcon weaponId={w.id} size={34} />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-bold truncate" style={{color: RPG_RARITY_COLORS[w.rarity]}}>
                                {w.name}
                              </span>
                              <span className="text-[9px] font-bold uppercase px-1 rounded border" style={{borderColor: ELEMENT_COLORS[w.element], color: ELEMENT_COLORS[w.element]}}>
                                {w.element}
                              </span>
                              {owned && <span className="text-[9px] text-amber-300 font-bold">LV.{lv}</span>}
                            </div>
                            <div className="text-[10px] text-slate-400 truncate">
                              DMG {w.damage} · {w.specialAbility} · {w.isMelee ? 'MELEE' : w.magSize === 0 ? '∞ MAGIC' : `MAG ${w.magSize}`}
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-col gap-1 shrink-0">
                          {owned ? (
                            <>
                              {equipped ? (
                                <span className="text-[9px] px-2 py-1 rounded bg-emerald-500/25 border border-emerald-400 text-emerald-300 font-bold text-center">ACTIVE</span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => doAction(() => switchPlayerWeapon(sim, w.id))}
                                  className="px-2.5 py-1 rounded bg-amber-400 text-slate-950 text-[10px] font-bold cursor-pointer">
                                  EQUIP
                                </button>
                              )}
                              {lv < 10 && (
                                <button
                                  type="button"
                                  onClick={() => doAction(() => upgradeWeaponLevel(sim, w.id))}
                                  className="px-2 py-0.5 rounded bg-cyan-900/70 border border-cyan-400/60 text-cyan-200 text-[9px] font-bold cursor-pointer">
                                  UP {upCost.coins}G
                                </button>
                              )}
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => doAction(() => buyWeaponFromShop(sim, w.id))}
                              className={`px-2.5 py-1.5 rounded text-[10px] font-bold cursor-pointer ${
                                p.coins >= w.price ? 'bg-emerald-400 text-slate-950' : 'bg-slate-800 text-slate-500'
                              }`}>
                              BUY {w.price}G
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* MAGIC & EQUIPMENT TAB */}
            {tab === 'magic' && (
              <div className="space-y-3">
                {/* Active Equipped Slots */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {([
                    {label: 'ARMOR', id: p.equippedArmorId},
                    {label: 'RING', id: p.equippedRingId},
                    {label: 'ARTIFACT', id: p.equippedArtifactId},
                    {label: 'CRYSTAL', id: p.equippedCrystalId},
                  ] as const).map((slot) => {
                    const it = getEquipmentById(slot.id);
                    return (
                      <div key={slot.label} className="rounded-lg border border-slate-700 bg-slate-950 p-2.5 text-[10px]">
                        <div className="text-slate-500 font-bold">{slot.label}</div>
                        <div className="font-bold mt-0.5 truncate" style={{color: it?.color ?? '#94a3b8'}}>
                          {it?.name ?? 'Empty Slot'}
                        </div>
                        <div className="text-[9px] text-slate-400 truncate">{it?.description ?? 'Visit Oracle Nyx / Shop'}</div>
                      </div>
                    );
                  })}
                </div>

                {/* Potions, Scrolls & Summoning Orbs */}
                <div>
                  <h3 className="text-xs font-bold text-violet-300 uppercase mb-1.5">Potions, Summon Orbs &amp; Ability Scrolls</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {CONSUMABLES.map((c) => {
                      const count = p.consumables[c.id] ?? 0;
                      return (
                        <div key={c.id} className="rounded-lg border border-slate-700 bg-slate-900 p-2.5 flex flex-col justify-between gap-1.5">
                          <div>
                            <div className="flex items-center justify-between text-[11px] font-bold">
                              <span style={{color: c.color}}>{c.name}</span>
                              <span className="text-white">×{count}</span>
                            </div>
                            <div className="text-[10px] text-slate-400">{c.description}</div>
                          </div>
                          <div className="flex gap-1">
                            <button
                              type="button"
                              disabled={count <= 0}
                              onClick={() => doAction(() => consumeRpgItem(sim, c.id))}
                              className={`flex-1 py-1 rounded text-[10px] font-bold cursor-pointer ${
                                count > 0 ? 'bg-violet-500 text-white' : 'bg-slate-800 text-slate-600'
                              }`}>
                              USE
                            </button>
                            <button
                              type="button"
                              onClick={() => doAction(() => buyConsumableFromShop(sim, c.id))}
                              className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer ${
                                p.coins >= c.price ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-500'
                              }`}>
                              {c.price}G
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Owned / Equipable Magical Gear */}
                <div>
                  <h3 className="text-xs font-bold text-cyan-300 uppercase mb-1.5">Enchanted Armor, Rings, Artifacts &amp; Crystals</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {EQUIPMENT_ITEMS.map((it) => {
                      const owned = p.ownedEquipmentIds.includes(it.id);
                      const active =
                        p.equippedArmorId === it.id ||
                        p.equippedRingId === it.id ||
                        p.equippedArtifactId === it.id ||
                        p.equippedCrystalId === it.id;
                      return (
                        <div key={it.id} className="rounded-lg border border-slate-700 bg-slate-950/90 p-2 flex items-center justify-between gap-2 text-[10px]">
                          <div className="min-w-0">
                            <div className="font-bold flex items-center gap-1.5 flex-wrap">
                              <span style={{color: it.color}}>{it.name}</span>
                              <span className="text-[9px] uppercase text-slate-400">{it.slot}</span>
                              {it.isCursed && <span className="text-[8px] px-1 rounded bg-rose-950 text-rose-300 border border-rose-500">CURSED</span>}
                            </div>
                            <div className="text-slate-400">{it.description}</div>
                          </div>
                          {active ? (
                            <span className="px-2 py-1 rounded bg-emerald-950 border border-emerald-400 text-emerald-300 font-bold shrink-0">WORN</span>
                          ) : owned ? (
                            <button
                              type="button"
                              onClick={() => doAction(() => equipMagicItem(sim, it.id))}
                              className="px-2.5 py-1 rounded bg-cyan-400 text-slate-950 font-bold cursor-pointer shrink-0">
                              EQUIP
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => doAction(() => buyEquipmentFromShop(sim, it.id))}
                              className={`px-2.5 py-1 rounded font-bold cursor-pointer shrink-0 ${
                                p.coins >= it.price ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-500'
                              }`}>
                              {it.price}G
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* SHOP & BLACKSMITH TAB */}
            {tab === 'shop' && (
              <div className="space-y-3">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 whitespace-nowrap">
                  {MERCHANT_NPCS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMerchantId(m.id)}
                      className={`px-2.5 py-1.5 rounded border text-[10px] font-bold cursor-pointer shrink-0 ${
                        merchantId === m.id ? 'bg-amber-500/30 border-amber-300 text-white' : 'bg-slate-900 border-slate-700 text-slate-400'
                      }`}>
                      {m.shortName} · {m.role.split(' ')[0]}
                    </button>
                  ))}
                </div>

                <div className="rounded-lg bg-slate-950 border p-3 flex flex-wrap items-center justify-between gap-2" style={{borderColor: merchant.accentColor}}>
                  <div>
                    <div className="font-bold text-sm" style={{color: merchant.accentColor}}>{merchant.name}</div>
                    <div className="text-[11px] text-slate-300">{merchant.greeting}</div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[10px]">
                    <button
                      type="button"
                      onClick={() => doAction(() => sellResourceForCoins(sim, 'scrap'))}
                      className="px-2 py-1 rounded bg-slate-800 border border-slate-600 hover:border-amber-400 text-amber-200 font-bold cursor-pointer">
                      Sell 10 Scrap (+28G)
                    </button>
                    <button
                      type="button"
                      onClick={() => doAction(() => sellResourceForCoins(sim, 'shard'))}
                      className="px-2 py-1 rounded bg-slate-800 border border-slate-600 hover:border-amber-400 text-cyan-200 font-bold cursor-pointer">
                      Sell 1 Shard (+50G)
                    </button>
                    <button
                      type="button"
                      onClick={() => doAction(() => sellResourceForCoins(sim, 'herb'))}
                      className="px-2 py-1 rounded bg-slate-800 border border-slate-600 hover:border-amber-400 text-emerald-200 font-bold cursor-pointer">
                      Sell 1 Herb (+18G)
                    </button>
                  </div>
                </div>

                {/* Blacksmith Quick Upgrade Card */}
                <div className="rounded-lg bg-slate-900 border border-orange-400/60 p-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-orange-300">BLACKSMITH UPGRADE: {activeWeaponDef.name} (LV.{activeWeaponLv}/10)</div>
                    <div className="text-[10px] text-slate-300">
                      +14% DMG per level · Cost: {activeUpgradeCost.coins}G · {activeUpgradeCost.scrap} Scrap{activeUpgradeCost.shards > 0 ? ` · ${activeUpgradeCost.shards} Shard` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={activeWeaponLv >= 10}
                    onClick={() => doAction(() => upgradeWeaponLevel(sim, p.activeWeapon))}
                    className="px-3 py-2 rounded bg-orange-400 hover:bg-orange-300 disabled:opacity-40 text-slate-950 font-extrabold text-xs flex items-center gap-1 cursor-pointer">
                    <Zap size={13} /> {activeWeaponLv >= 10 ? 'MAX LV' : 'TEMPER +1'}
                  </button>
                </div>

                {merchant.weaponStock.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {merchant.weaponStock.map((wid) => {
                      const w = RPG_WEAPONS[wid];
                      const owned = Boolean(p.weapons[wid]?.unlocked);
                      return (
                        <div key={wid} className="rounded border border-slate-700 bg-slate-950 p-2 flex items-center justify-between gap-2 text-[10px]">
                          <div className="flex items-center gap-2 min-w-0">
                            <WeaponIcon weaponId={wid} size={28} />
                            <div className="min-w-0">
                              <div className="font-bold truncate" style={{color: RPG_RARITY_COLORS[w.rarity]}}>{w.name}</div>
                              <div className="text-slate-400 truncate">DMG {w.damage} · {w.element.toUpperCase()}</div>
                            </div>
                          </div>
                          {owned ? (
                            <span className="px-2 py-1 rounded bg-slate-800 text-emerald-300 font-bold">OWNED</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => doAction(() => buyWeaponFromShop(sim, wid))}
                              className={`px-2.5 py-1 rounded font-bold cursor-pointer ${
                                p.coins >= w.price ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-500'
                              }`}>
                              {w.price}G
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {merchant.equipmentStock.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {merchant.equipmentStock.map((eid) => {
                      const it = getEquipmentById(eid);
                      if (!it) return null;
                      const owned = p.ownedEquipmentIds.includes(eid);
                      return (
                        <div key={eid} className="rounded border border-slate-700 bg-slate-950 p-2 flex items-center justify-between gap-2 text-[10px]">
                          <div className="min-w-0">
                            <div className="font-bold" style={{color: it.color}}>{it.name}</div>
                            <div className="text-slate-400 truncate">{it.description}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => doAction(() => buyEquipmentFromShop(sim, eid))}
                            className={`px-2.5 py-1 rounded font-bold cursor-pointer shrink-0 ${
                              owned ? 'bg-cyan-400 text-slate-950' : p.coins >= it.price ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-500'
                            }`}>
                            {owned ? 'EQUIP' : `${it.price}G`}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {merchant.consumableStock.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {merchant.consumableStock.map((cid) => {
                      const c = CONSUMABLES.find((x) => x.id === cid);
                      if (!c) return null;
                      return (
                        <button
                          key={cid}
                          type="button"
                          onClick={() => doAction(() => buyConsumableFromShop(sim, cid))}
                          className="rounded border border-slate-700 bg-slate-900 hover:border-amber-400 p-2 text-left text-[10px] cursor-pointer">
                          <div className="font-bold" style={{color: c.color}}>{c.name}</div>
                          <div className="text-amber-300 mt-0.5">{c.price}G{c.shardCost ? ` · ${c.shardCost} Shard` : ''} (Own {p.consumables[cid] ?? 0})</div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* QUESTS TAB (9 Categories) */}
            {tab === 'quests' && (
              <div className="space-y-2">
                <div className="flex items-center gap-1 overflow-x-auto pb-1 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => setQuestCat('all')}
                    className={`px-2 py-1 rounded border text-[10px] font-bold cursor-pointer ${
                      questCat === 'all' ? 'bg-cyan-500/30 border-cyan-300 text-white' : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}>
                    ALL
                  </button>
                  {(['main', 'side', 'daily', 'exploration', 'rescue', 'gather', 'hunt', 'boss', 'defense'] as QuestCategory[]).map((qc) => (
                    <button
                      key={qc}
                      type="button"
                      onClick={() => setQuestCat(qc)}
                      className={`px-2 py-1 rounded border text-[10px] font-bold uppercase cursor-pointer ${
                        questCat === qc ? 'bg-cyan-500/30 border-cyan-300 text-white' : 'bg-slate-900 border-slate-700 text-slate-400'
                      }`}>
                      {qc}
                    </button>
                  ))}
                </div>
                <div className="space-y-2">
                  {filteredQuests.map((q) => {
                    const prog = Math.min(q.targetCount, getQuestProgress(sim, q));
                    const claimed = p.claimedQuestIds.includes(q.id);
                    const done = prog >= q.targetCount;
                    return (
                      <div key={q.id} className={`rounded-lg border p-2.5 flex items-center justify-between gap-2 text-xs ${
                        claimed ? 'bg-emerald-950/30 border-emerald-500/50 opacity-75' : done ? 'bg-amber-950/40 border-amber-400' : 'bg-slate-900 border-slate-700'
                      }`}>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded border" style={{borderColor: QUEST_CATEGORY_COLORS[q.category], color: QUEST_CATEGORY_COLORS[q.category]}}>
                              {q.category}
                            </span>
                            <span className="font-bold text-white">{q.title}</span>
                            <span className="text-[9px] text-slate-400">[{q.difficulty}]</span>
                          </div>
                          <div className="text-[10px] text-slate-300 mt-0.5">{q.description}</div>
                          <div className="flex items-center gap-2 mt-1">
                            <div className="flex-1 h-1.5 bg-slate-950 rounded overflow-hidden">
                              <div className="h-full bg-cyan-400" style={{width: `${(prog / q.targetCount) * 100}%`}} />
                            </div>
                            <span className="text-[10px] text-cyan-300 font-bold tabular-nums">{prog}/{q.targetCount}</span>
                          </div>
                          <div className="text-[9px] text-amber-300 mt-0.5">
                            Reward: {q.rewards.coins}G · {q.rewards.xp} XP · {q.rewards.scrap} Scrap · {q.rewards.shards} Shards
                          </div>
                        </div>
                        <div className="shrink-0">
                          {claimed ? (
                            <span className="px-2 py-1 rounded bg-emerald-950 border border-emerald-500 text-emerald-300 text-[10px] font-bold">CLAIMED</span>
                          ) : done ? (
                            <button
                              type="button"
                              onClick={() => doAction(() => claimQuestReward(sim, q.id, onScoreChange))}
                              className="px-3 py-1.5 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 text-[10px] font-extrabold cursor-pointer">
                              CLAIM
                            </button>
                          ) : (
                            <span className="text-[10px] text-slate-500 font-bold">ACTIVE</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ALLIES TAB */}
            {tab === 'allies' && (
              <div className="space-y-2">
                <div className="rounded-lg bg-slate-950 border border-slate-800 p-2.5 flex items-center justify-between text-xs">
                  <span className="text-slate-300">Active Combat Companion (1 max for smooth mobile FPS)</span>
                  {p.activeCompanionId && (
                    <button
                      type="button"
                      onClick={() => doAction(() => dismissCompanionAlly(sim))}
                      className="px-2.5 py-1 rounded bg-rose-950 border border-rose-500 text-rose-200 text-[10px] font-bold cursor-pointer">
                      DISMISS
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {STORY_COMPANIONS.map((c) => {
                    const unlocked = p.unlockedCompanionIds.includes(c.id);
                    const active = p.activeCompanionId === c.id;
                    return (
                      <div key={c.id} className={`rounded-lg border p-3 flex items-center justify-between gap-2 ${
                        active ? 'bg-emerald-950/40 border-emerald-400' : 'bg-slate-900 border-slate-700'
                      }`}>
                        <div>
                          <div className="font-bold text-sm" style={{color: c.accentColor}}>{c.name}</div>
                          <div className="text-[10px] text-slate-300 uppercase">{c.role} · {c.element} · DMG {c.damage}</div>
                          <div className="text-[10px] text-emerald-300 mt-0.5">{c.perkLabel}</div>
                        </div>
                        {active ? (
                          <span className="px-2.5 py-1.5 rounded bg-emerald-500/25 border border-emerald-400 text-emerald-200 text-[10px] font-bold flex items-center gap-1">
                            <Shield size={12} /> ACTIVE
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => doAction(() => recruitCompanionAlly(sim, c.id))}
                            className={`px-3 py-1.5 rounded text-[10px] font-extrabold cursor-pointer ${
                              unlocked || p.coins >= c.unlockCostCoins ? 'bg-cyan-400 text-slate-950' : 'bg-slate-800 text-slate-500'
                            }`}>
                            {unlocked ? 'DEPLOY' : `RECRUIT ${c.unlockCostCoins}G`}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* CRAFT & BASE TAB */}
            {tab === 'craft' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {CRAFT_RECIPES.map((r) => (
                    <div key={r.id} className="rounded-lg border border-slate-700 bg-slate-900 p-3 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <div className="font-bold" style={{color: r.accent}}>{r.name}</div>
                        <div className="text-[10px] text-slate-300">{r.desc}</div>
                        <div className="text-[10px] text-amber-300 mt-0.5">
                          {r.scrapCost} Scrap{r.herbsCost > 0 ? ` · ${r.herbsCost} Herbs` : ''}{r.coresCost > 0 ? ` · ${r.coresCost} Core` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => doAction(() => craftItem(sim, r.id))}
                        className="px-3 py-1.5 rounded bg-amber-400 text-slate-950 font-bold text-[10px] cursor-pointer">
                        CRAFT
                      </button>
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {SAFE_HOUSE_UPGRADES.map((u) => {
                    const built = p.safeHouseUpgrades[u.key];
                    return (
                      <div key={u.key} className={`rounded-lg border p-3 flex items-center justify-between gap-2 text-xs ${
                        built ? 'bg-emerald-950/35 border-emerald-400' : 'bg-slate-900 border-slate-700'
                      }`}>
                        <div>
                          <div className="font-bold" style={{color: u.accent}}>{u.name}</div>
                          <div className="text-[10px] text-slate-300">{u.desc}</div>
                          {!built && <div className="text-[10px] text-amber-300 mt-0.5">{u.scrapCost} Scrap{u.coresCost > 0 ? ` · ${u.coresCost} Core` : ''}</div>}
                        </div>
                        {built ? (
                          <span className="text-[10px] font-bold text-emerald-300">ONLINE</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => doAction(() => buySafeHouseUpgrade(sim, u.key))}
                            className="px-3 py-1.5 rounded bg-cyan-400 text-slate-950 font-bold text-[10px] cursor-pointer">
                            BUILD
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </MenuOverlay>
  );
}
