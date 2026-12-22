// tslint:disable
/* eslint-disable */
import {STORAGE_KEYS} from '../constants';
import {STARTER_UNLOCKED_IDS} from './characterDatabase';
import {CONSUMABLES, ConsumableId, RPG_WEAPON_ORDER, RPG_WEAPONS} from './rpgItems';
import {AnimeNpcId, SaveData, WeaponId, WeatherKind, WorldSim} from './types';

export const SAVE_VERSION = 4;

const VALID_WEATHERS: WeatherKind[] = ['clear', 'fog', 'rain', 'crimson'];
const VALID_NPCS: AnimeNpcId[] = ['hana', 'ren', 'mira', 'leo', 'victor'];

function finiteOr(value: unknown, fallback: number, min?: number, max?: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  if (min !== undefined && n < min) return min;
  if (max !== undefined && n > max) return max;
  return n;
}

export function defaultConsumables(): Record<ConsumableId, number> {
  const out = {} as Record<ConsumableId, number>;
  for (const c of CONSUMABLES) out[c.id] = 0;
  out.crimson_potion = 2;
  out.aether_tonic = 1;
  out.summon_orb = 1;
  out.scroll_fire_nova = 1;
  out.scroll_chain_lightning = 1;
  return out;
}

export function defaultWeaponsInventory(): Record<WeaponId, {unlocked: boolean; mag: number; reserve: number; stashed: boolean}> {
  const out = {} as Record<WeaponId, {unlocked: boolean; mag: number; reserve: number; stashed: boolean}>;
  for (const id of RPG_WEAPON_ORDER) {
    const def = RPG_WEAPONS[id];
    out[id] = {
      unlocked: id === 'pistol' || id === 'kurogane_katana',
      mag: def.magSize,
      reserve: id === 'pistol' ? 60 : def.isMelee ? 0 : def.magSize * 2,
      stashed: false,
    };
  }
  return out;
}

export function buildSaveData(sim: WorldSim): SaveData {
  const p = sim.player;
  const weaponCopy = {} as SaveData['player']['weapons'];
  for (const id of RPG_WEAPON_ORDER) {
    const s = p.weapons[id];
    if (s) weaponCopy[id] = {...s};
  }
  return {
    version: SAVE_VERSION,
    savedAt: Date.now(),
    score: sim.score,
    kills: sim.kills,
    timeSurvived: sim.timeSurvived,
    dayTime: sim.dayTime,
    weather: sim.weather,
    player: {
      wx: p.wx,
      wy: p.wy,
      hp: p.hp,
      maxHp: p.maxHp,
      armor: p.armor,
      maxArmor: p.maxArmor,
      stamina: p.stamina,
      maxStamina: p.maxStamina,
      activeWeapon: p.activeWeapon,
      weapons: weaponCopy,
      medkits: p.medkits,
      scrap: p.scrap,
      bioHerbs: p.bioHerbs,
      bioCores: p.bioCores,
      pulseCharges: p.pulseCharges,
      xp: p.xp,
      level: p.level,
      xpToNext: p.xpToNext,
      upgrades: {...p.upgrades},
      docsCollected: [...p.docsCollected],
      talkedNpcIds: [...p.talkedNpcIds],
      npcChoices: {...p.npcChoices},
      completedQuestIds: [...p.completedQuestIds],
      storyStage: p.storyStage,
      bossWeaknessBonus: p.bossWeaknessBonus,
      medbayDiscount: p.medbayDiscount,
      ammoDiscount: p.ammoDiscount,
      safeHouseUpgrades: {...p.safeHouseUpgrades},
      selectedSurvivorId: p.selectedSurvivorId,
      unlockedCharacterIds: [...p.unlockedCharacterIds],
      discoveredCharacterIds: [...p.discoveredCharacterIds],
      characterProgress: Object.fromEntries(
        Object.entries(p.characterProgress).map(([k, v]) => [k, {...v}]),
      ),
      coins: p.coins,
      shards: p.shards,
      weaponLevels: {...p.weaponLevels},
      ownedEquipmentIds: [...p.ownedEquipmentIds],
      equippedArmorId: p.equippedArmorId,
      equippedRingId: p.equippedRingId,
      equippedArtifactId: p.equippedArtifactId,
      equippedCrystalId: p.equippedCrystalId,
      consumables: {...p.consumables},
      activeCompanionId: p.activeCompanionId,
      unlockedCompanionIds: [...p.unlockedCompanionIds],
      discoveredMonsterIds: [...p.discoveredMonsterIds],
      monsterKills: {...p.monsterKills},
      categoryKills: {...p.categoryKills},
      bossesKilled: p.bossesKilled,
      claimedQuestIds: [...p.claimedQuestIds],
      weaponUpgradesDone: p.weaponUpgradesDone,
      totalShardsCollected: p.totalShardsCollected,
    },
    districts: sim.districts.map((d) => ({
      id: d.id,
      status: d.status,
      infection: d.infection,
      kills: d.kills,
      safeHouseClaimed: d.safeHouseClaimed,
      survivorsRescued: d.survivorsRescued,
      bunkerLooted: d.bunkerLooted,
      docCollected: d.docCollected,
      bossSpawned: d.bossSpawned,
      bossDefeated: d.bossDefeated,
    })),
    rescuedSurvivorIds: sim.map.survivors.filter((s) => s.rescued).map((s) => s.id),
    lootedBunkerIds: sim.map.bunkers.filter((b) => b.looted).map((b) => b.id),
  };
}

export function saveGameToStorage(sim: WorldSim): boolean {
  try {
    const data = buildSaveData(sim);
    window.localStorage.setItem(STORAGE_KEYS.saveData, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function loadSaveFromStorage(): SaveData | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.saveData);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (
      !parsed ||
      (parsed.version !== 1 && parsed.version !== 2 && parsed.version !== 3 && parsed.version !== SAVE_VERSION) ||
      !parsed.player ||
      typeof parsed.player !== 'object' ||
      !Array.isArray(parsed.districts)
    ) {
      return null;
    }

    const p = parsed.player;
    const rawWeapons = (p.weapons ?? {}) as Partial<SaveData['player']['weapons']>;
    const weapons = defaultWeaponsInventory();
    for (const id of RPG_WEAPON_ORDER) {
      const s = rawWeapons[id];
      const def = RPG_WEAPONS[id];
      if (s && typeof s === 'object') {
        weapons[id] = {
          unlocked: typeof s.unlocked === 'boolean' ? s.unlocked : weapons[id].unlocked,
          mag: finiteOr(s.mag, def.magSize, 0, Math.max(def.magSize, 0)),
          reserve: finiteOr(s.reserve, weapons[id].reserve, 0, 9999),
          stashed: typeof s.stashed === 'boolean' ? s.stashed : false,
        };
      }
    }
    const activeWeapon: WeaponId =
      RPG_WEAPON_ORDER.includes(p.activeWeapon) && weapons[p.activeWeapon].unlocked
        ? p.activeWeapon
        : 'pistol';
    const weather: WeatherKind =
      parsed.weather && VALID_WEATHERS.includes(parsed.weather) ? parsed.weather : 'rain';

    const maxHp = finiteOr(p.maxHp, 100, 10, 2000);
    const maxArmor = finiteOr(p.maxArmor, 100, 20, 800);
    const maxStamina = finiteOr(p.maxStamina, 100, 10, 1000);

    const cons = defaultConsumables();
    if (p.consumables && typeof p.consumables === 'object') {
      for (const c of CONSUMABLES) {
        const val = (p.consumables as Record<string, unknown>)[c.id];
        if (typeof val === 'number' && Number.isFinite(val)) {
          cons[c.id] = Math.max(0, Math.min(99, Math.floor(val)));
        }
      }
    }

    return {
      version: SAVE_VERSION,
      savedAt: finiteOr(parsed.savedAt, Date.now(), 0),
      score: finiteOr(parsed.score, 0, 0),
      kills: finiteOr(parsed.kills, 0, 0),
      timeSurvived: finiteOr(parsed.timeSurvived, 0, 0),
      dayTime: finiteOr(parsed.dayTime, 0.62, 0, 1),
      weather,
      player: {
        wx: finiteOr(p.wx, 47.5, 1, 126.5),
        wy: finiteOr(p.wy, 15.5, 1, 126.5),
        hp: finiteOr(p.hp, maxHp, 1, maxHp),
        maxHp,
        armor: finiteOr(p.armor, 40, 0, maxArmor),
        maxArmor,
        stamina: finiteOr(p.stamina, maxStamina, 0, maxStamina),
        maxStamina,
        activeWeapon,
        weapons,
        medkits: finiteOr(p.medkits, 2, 0, 99),
        scrap: finiteOr(p.scrap, 24, 0, 99999),
        bioHerbs: finiteOr(p.bioHerbs, 2, 0, 999),
        bioCores: finiteOr(p.bioCores, 0, 0, 999),
        pulseCharges: finiteOr(p.pulseCharges, 1, 0, 99),
        xp: finiteOr(p.xp, 0, 0),
        level: finiteOr(p.level, 1, 1, 999),
        xpToNext: finiteOr(p.xpToNext, 100, 10),
        upgrades: {
          vitality: finiteOr(p.upgrades?.vitality, 0, 0, 50),
          ammoCap: finiteOr(p.upgrades?.ammoCap, 0, 0, 50),
          firepower: finiteOr(p.upgrades?.firepower, 0, 0, 50),
        },
        docsCollected: Array.isArray(p.docsCollected)
          ? p.docsCollected.filter((id): id is string => typeof id === 'string')
          : [],
        talkedNpcIds: Array.isArray(p.talkedNpcIds)
          ? p.talkedNpcIds.filter((id): id is AnimeNpcId => VALID_NPCS.includes(id as AnimeNpcId))
          : [],
        npcChoices:
          p.npcChoices && typeof p.npcChoices === 'object' ? {...p.npcChoices} : {},
        completedQuestIds: Array.isArray(p.completedQuestIds)
          ? p.completedQuestIds.filter((id): id is string => typeof id === 'string')
          : [],
        storyStage: finiteOr(p.storyStage, 0, 0, 5),
        bossWeaknessBonus: Boolean(p.bossWeaknessBonus),
        medbayDiscount: Boolean(p.medbayDiscount),
        ammoDiscount: Boolean(p.ammoDiscount),
        safeHouseUpgrades: {
          lights: Boolean(p.safeHouseUpgrades?.lights),
          medbay: Boolean(p.safeHouseUpgrades?.medbay),
          workshop: Boolean(p.safeHouseUpgrades?.workshop),
          turret: Boolean(p.safeHouseUpgrades?.turret),
        },
        selectedSurvivorId:
          typeof p.selectedSurvivorId === 'string' && p.selectedSurvivorId.startsWith('SUR-')
            ? p.selectedSurvivorId
            : 'SUR-0001',
        unlockedCharacterIds: Array.isArray(p.unlockedCharacterIds)
          ? Array.from(
              new Set([
                ...STARTER_UNLOCKED_IDS,
                ...p.unlockedCharacterIds.filter((id): id is string => typeof id === 'string'),
              ]),
            )
          : [...STARTER_UNLOCKED_IDS],
        discoveredCharacterIds: Array.isArray(p.discoveredCharacterIds)
          ? Array.from(
              new Set(p.discoveredCharacterIds.filter((id): id is string => typeof id === 'string')),
            )
          : [],
        characterProgress: (() => {
          const out: Record<string, {level: number; xp: number; kills: number}> = {};
          if (p.characterProgress && typeof p.characterProgress === 'object') {
            for (const [k, v] of Object.entries(p.characterProgress)) {
              if (!v || typeof v !== 'object') continue;
              out[k] = {
                level: finiteOr((v as {level?: unknown}).level, 1, 1, 10),
                xp: finiteOr((v as {xp?: unknown}).xp, 0, 0, 1000000),
                kills: finiteOr((v as {kills?: unknown}).kills, 0, 0, 1000000),
              };
            }
          }
          return out;
        })(),
        coins: finiteOr(p.coins, 260, 0, 999999),
        shards: finiteOr(p.shards, 3, 0, 99999),
        weaponLevels: p.weaponLevels && typeof p.weaponLevels === 'object' ? {...p.weaponLevels} : {pistol: 1, kurogane_katana: 1},
        ownedEquipmentIds: Array.isArray(p.ownedEquipmentIds)
          ? Array.from(new Set(['arm_tactical', ...p.ownedEquipmentIds.filter((id): id is string => typeof id === 'string')]))
          : ['arm_tactical'],
        equippedArmorId: typeof p.equippedArmorId === 'string' ? p.equippedArmorId : 'arm_tactical',
        equippedRingId: typeof p.equippedRingId === 'string' ? p.equippedRingId : null,
        equippedArtifactId: typeof p.equippedArtifactId === 'string' ? p.equippedArtifactId : null,
        equippedCrystalId: typeof p.equippedCrystalId === 'string' ? p.equippedCrystalId : null,
        consumables: cons,
        activeCompanionId:
          p.activeCompanionId === null
            ? null
            : typeof p.activeCompanionId === 'string'
              ? p.activeCompanionId
              : 'ally_hana',
        unlockedCompanionIds: Array.isArray(p.unlockedCompanionIds)
          ? Array.from(new Set(['ally_hana', ...p.unlockedCompanionIds.filter((id): id is string => typeof id === 'string')]))
          : ['ally_hana'],
        discoveredMonsterIds: Array.isArray(p.discoveredMonsterIds)
          ? Array.from(new Set(p.discoveredMonsterIds.filter((id): id is string => typeof id === 'string')))
          : [],
        monsterKills: p.monsterKills && typeof p.monsterKills === 'object' ? {...p.monsterKills} : {},
        categoryKills: p.categoryKills && typeof p.categoryKills === 'object' ? {...p.categoryKills} : {},
        bossesKilled: finiteOr(p.bossesKilled, 0, 0, 99999),
        claimedQuestIds: Array.isArray(p.claimedQuestIds)
          ? p.claimedQuestIds.filter((id): id is string => typeof id === 'string')
          : [],
        weaponUpgradesDone: finiteOr(p.weaponUpgradesDone, 0, 0, 9999),
        totalShardsCollected: finiteOr(p.totalShardsCollected, 0, 0, 99999),
      },
      districts: parsed.districts.filter(
        (d): d is SaveData['districts'][number] =>
          Boolean(d) && typeof d === 'object' && typeof d.id === 'number' && Number.isFinite(d.id),
      ),
      rescuedSurvivorIds: Array.isArray(parsed.rescuedSurvivorIds)
        ? parsed.rescuedSurvivorIds.filter((id): id is string => typeof id === 'string')
        : [],
      lootedBunkerIds: Array.isArray(parsed.lootedBunkerIds)
        ? parsed.lootedBunkerIds.filter((id): id is string => typeof id === 'string')
        : [],
    };
  } catch {
    return null;
  }
}

export function hasSavedRun(): boolean {
  return loadSaveFromStorage() !== null;
}

export function clearSavedRun(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEYS.saveData);
  } catch {
    // Ignore storage privacy errors.
  }
}

export function readStoredBestScore(): number {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.bestScore);
    if (!raw) return 0;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

export function writeStoredBestScore(score: number): void {
  try {
    if (score > readStoredBestScore()) {
      window.localStorage.setItem(STORAGE_KEYS.bestScore, String(Math.floor(score)));
    }
  } catch {
    // Ignore.
  }
}

export function readStoredBestTime(): number {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.bestTime);
    if (!raw) return 0;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

export function writeStoredBestTime(t: number): void {
  try {
    if (t > readStoredBestTime()) {
      window.localStorage.setItem(STORAGE_KEYS.bestTime, String(Math.floor(t)));
    }
  } catch {
    // Ignore.
  }
}

export interface AudioPreferences {
  musicEnabled: boolean;
  musicVolume: number; // 0..1
  sfxEnabled: boolean;
  sfxVolume: number; // 0..1
}

export const DEFAULT_AUDIO_PREFS: AudioPreferences = {
  musicEnabled: true,
  musicVolume: 0.72,
  sfxEnabled: true,
  sfxVolume: 0.65,
};

function clampUnit(value: unknown, fallback: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return Math.max(0, Math.min(1, n));
}

export function readAudioPreferences(): AudioPreferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.audioPrefs);
    if (!raw) return {...DEFAULT_AUDIO_PREFS};
    const parsed = JSON.parse(raw) as Partial<AudioPreferences>;
    if (!parsed || typeof parsed !== 'object') return {...DEFAULT_AUDIO_PREFS};
    return {
      musicEnabled:
        typeof parsed.musicEnabled === 'boolean'
          ? parsed.musicEnabled
          : DEFAULT_AUDIO_PREFS.musicEnabled,
      musicVolume: clampUnit(parsed.musicVolume, DEFAULT_AUDIO_PREFS.musicVolume),
      sfxEnabled:
        typeof parsed.sfxEnabled === 'boolean'
          ? parsed.sfxEnabled
          : DEFAULT_AUDIO_PREFS.sfxEnabled,
      sfxVolume: clampUnit(parsed.sfxVolume, DEFAULT_AUDIO_PREFS.sfxVolume),
    };
  } catch {
    return {...DEFAULT_AUDIO_PREFS};
  }
}

export function writeAudioPreferences(prefs: AudioPreferences): void {
  try {
    const safe: AudioPreferences = {
      musicEnabled: Boolean(prefs.musicEnabled),
      musicVolume: clampUnit(prefs.musicVolume, DEFAULT_AUDIO_PREFS.musicVolume),
      sfxEnabled: Boolean(prefs.sfxEnabled),
      sfxVolume: clampUnit(prefs.sfxVolume, DEFAULT_AUDIO_PREFS.sfxVolume),
    };
    window.localStorage.setItem(STORAGE_KEYS.audioPrefs, JSON.stringify(safe));
  } catch {
    // Ignore storage privacy errors.
  }
}

export function readCameraZoom(fallback = 0.82): number {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.cameraZoom);
    if (!raw) return fallback;
    const n = Number(raw);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(0.55, Math.min(1.45, n));
  } catch {
    return fallback;
  }
}

export function writeCameraZoom(zoom: number): void {
  try {
    const clamped = Math.max(0.55, Math.min(1.45, Number.isFinite(zoom) ? zoom : 0.82));
    window.localStorage.setItem(STORAGE_KEYS.cameraZoom, clamped.toFixed(2));
  } catch {
    // Ignore storage privacy errors.
  }
}
