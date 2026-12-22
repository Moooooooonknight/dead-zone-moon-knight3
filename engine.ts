// tslint:disable
/* eslint-disable */
import {getConfig, THEME} from '../constants';
import {approach, shapeStick, TouchState} from '../TouchControls';
import {gameAudio, InputSnapshot} from '../utils/helper';
import {nocturneAudio} from './audio';
import {
  getCharacterById,
  getCharacterPerkBonuses,
  getCharacterUpgradeCost,
  getDefaultSurvivor,
  pickEnemyBlueprint,
  STARTER_UNLOCKED_IDS,
} from './characterDatabase';
import {
  buildForgottenCity,
  findNearestWalkableTile,
  getDistrictIdAt,
  isTileWalkable,
} from './cityMap';
import {
  getViewportZoom,
  isoToWorld,
  resolveCircleAABBInPlace,
  screenInputToWorldDir,
  worldToIso,
  worldVecToScreenAngle,
} from './iso';
import {SpatialGrid} from './perfCache';
import {perfMonitor} from './perfMonitor';
import {
  ANIME_NPCS,
  CRAFT_RECIPES,
  CraftRecipeId,
  SAFE_HOUSE_UPGRADES,
  SafeHouseUpgradeKey,
  STORY_STAGES,
} from './npcStory';
import {
  getCompanionById,
  MERCHANT_NPCS,
  MerchantId,
} from './merchantsAndAllies';
import {
  ELEMENT_COLORS,
  getMonsterById,
  MonsterBlueprint,
  MonsterElement,
  pickBossMonster,
  pickMonsterForDistrict,
} from './monsterDatabase';
import {QUEST_DEFS} from './quests';
import {
  computeElementalMultiplier,
  computeEquipmentTotals,
  ConsumableId,
  getConsumableById,
  getEquipmentById,
  getWeaponLevelMultiplier,
  getWeaponUpgradeCost,
  RPG_WEAPONS,
} from './rpgItems';
import {
  defaultConsumables,
  defaultWeaponsInventory,
  readCameraZoom,
  saveGameToStorage,
  writeCameraZoom,
} from './save';
import {
  Afterimage,
  AnimeNpcId,
  Bullet,
  CityMapData,
  Dir8,
  DistrictState,
  FloatingText,
  HudSnapshot,
  InteractPrompt,
  Particle,
  Prop,
  RibbonNode,
  SaveData,
  ShellCasing,
  ShockwaveRing,
  SlashArc,
  SoundRipple,
  TurretUnit,
  WeaponId,
  WeatherKind,
  WorldSim,
  WorshipArchetype,
  WorshipMonster,
  WorshipMonsterPalette,
  WorshipPose,
  Zombie,
  ZombieKind,
} from './types';
import {CLASSIFIED_DOCS, WEAPON_ORDER, WEAPONS} from './weapons';

export interface UpdateControls {
  input: InputSnapshot;
  touch: TouchState;
  shiftHeld: boolean;
  reloadPressedEdge: boolean;
  interactPressedEdge: boolean;
  healPressedEdge: boolean;
  dodgePressedEdge: boolean;
  meleePressedEdge: boolean;
  pulsePressedEdge: boolean;
  switchWeaponId: WeaponId | null;
  cycleWeaponEdge: boolean;
  fireKeyHeld: boolean;
  assistOn: boolean;
  canvasW: number;
  canvasH: number;
}

export interface UpdateCallbacks {
  onScoreChange: (score: number) => void;
  onGameOver: () => void;
  onVictory: () => void;
  onOpenStash: () => void;
  onDialogueChange?: (open: boolean) => void;
  onOpenMerchant?: (merchantId: MerchantId) => void;
}

function getDir8FromAngle(angle: number): Dir8 {
  const octant = Math.round(angle / (Math.PI / 4));
  const map: Record<number, Dir8> = {
    0: 'e',
    1: 'se',
    2: 's',
    3: 'sw',
    4: 'w',
    [-4]: 'w',
    [-3]: 'nw',
    [-2]: 'n',
    [-1]: 'ne',
  };
  return map[octant] ?? 's';
}

function normalizeAngle(a: number): number {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

function lerpAngle(current: number, target: number, t: number): number {
  return current + normalizeAngle(target - current) * t;
}

// ============================================================================
// ZERO-ALLOCATION SPATIAL HASH GRID & OBJECT POOLS (Eliminates O(N^2) & GC!)
// ============================================================================
const zombieGrid = new SpatialGrid<Zombie>(128, 128, 4);
const bulletPool: Bullet[] = [];
const particlePool: Particle[] = [];
const textPool: FloatingText[] = [];
const shellPool: ShellCasing[] = [];
const ripplePool: SoundRipple[] = [];
const afterimagePool: Afterimage[] = [];
const slashArcPool: SlashArc[] = [];
const shockwavePool: ShockwaveRing[] = [];

const MAX_BULLETS = 120;
const MAX_PARTICLES = 220;
const MAX_FLOATING_TEXTS = 64;
const MAX_SHELLS = 36;
const MAX_RIPPLES = 14;
const MAX_AFTERIMAGES = 18;
const MAX_SLASH_ARCS = 12;
const MAX_SHOCKWAVES = 16;

// Pre-allocated reusable SpatialGrid query buffers (ZERO GC & ZERO closure churn!)
const sepQueryBuf: Zombie[] = [];
const bulletQueryBuf: Zombie[] = [];
const aoeQueryBuf: Zombie[] = [];
const targetQueryBuf: Zombie[] = [];
const chainQueryBuf: Zombie[] = [];
const rippleQueryBuf: Zombie[] = [];
const splashQueryBuf: Zombie[] = [];
let aiFrameCounter = 0;

/** Squared world-tile distance equivalent to ~260 iso screen pixels (4.84 tiles) */
const CLOSE_AI_DIST_SQ = 23.4;

function rebuildZombieGrid(sim: WorldSim): void {
  zombieGrid.clear();
  const pool = sim.zombiePool;
  for (let i = 0; i < pool.length; i++) {
    const z = pool[i];
    if (z.active) zombieGrid.insert(z.wx, z.wy, z);
  }
}

function forEachNearbyProp(
  map: CityMapData,
  wx: number,
  wy: number,
  radius: number,
  fn: (pr: Prop) => void,
): void {
  const minCx = Math.max(0, Math.floor((wx - radius) / map.chunkSize));
  const maxCx = Math.min(map.chunkCols - 1, Math.floor((wx + radius) / map.chunkSize));
  const minCy = Math.max(0, Math.floor((wy - radius) / map.chunkSize));
  const maxCy = Math.min(map.chunkRows - 1, Math.floor((wy + radius) / map.chunkSize));
  const chunks = map.propChunks;
  for (let cy = minCy; cy <= maxCy; cy++) {
    const row = chunks[cy];
    if (!row) continue;
    for (let cx = minCx; cx <= maxCx; cx++) {
      const list = row[cx];
      if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        fn(list[i]);
      }
    }
  }
}

/** O(1) swap-remove helper returning pooled object cleanly */
function swapRelease<T>(arr: T[], index: number, pool: T[], maxPool: number): void {
  const lastIdx = arr.length - 1;
  const item = arr[index];
  if (index !== lastIdx) arr[index] = arr[lastIdx];
  arr.pop();
  if (pool.length < maxPool) pool.push(item);
}

function pushShockwave(
  sim: WorldSim,
  wx: number,
  wy: number,
  radius: number,
  maxRadius: number,
  color: string,
  life: number,
): void {
  if (sim.shockwaves.length >= MAX_SHOCKWAVES) {
    swapRelease(sim.shockwaves, 0, shockwavePool, MAX_SHOCKWAVES);
  }
  const sw = shockwavePool.pop() ?? {wx: 0, wy: 0, radius: 0, maxRadius: 0, color: '', life: 0, maxLife: 0};
  sw.wx = wx;
  sw.wy = wy;
  sw.radius = radius;
  sw.maxRadius = maxRadius;
  sw.color = color;
  sw.life = life;
  sw.maxLife = life;
  sim.shockwaves.push(sw);
}

function pushSlashArc(sim: WorldSim, wx: number, wy: number, angle: number, life: number): void {
  if (sim.slashArcs.length >= MAX_SLASH_ARCS) {
    swapRelease(sim.slashArcs, 0, slashArcPool, MAX_SLASH_ARCS);
  }
  const sa = slashArcPool.pop() ?? {wx: 0, wy: 0, angle: 0, life: 0, maxLife: 0};
  sa.wx = wx;
  sa.wy = wy;
  sa.angle = angle;
  sa.life = life;
  sa.maxLife = life;
  sim.slashArcs.push(sa);
}

function pushAfterimage(sim: WorldSim, wx: number, wy: number, aimScreenAngle: number, life: number): void {
  if (sim.afterimages.length >= MAX_AFTERIMAGES) {
    swapRelease(sim.afterimages, 0, afterimagePool, MAX_AFTERIMAGES);
  }
  const ai = afterimagePool.pop() ?? {wx: 0, wy: 0, aimScreenAngle: 0, life: 0, maxLife: 0};
  ai.wx = wx;
  ai.wy = wy;
  ai.aimScreenAngle = aimScreenAngle;
  ai.life = life;
  ai.maxLife = life;
  sim.afterimages.push(ai);
}

export function resetEnginePerfState(): void {
  zombieGrid.clear();
  bulletPool.length = 0;
  particlePool.length = 0;
  textPool.length = 0;
  shellPool.length = 0;
  ripplePool.length = 0;
  afterimagePool.length = 0;
  slashArcPool.length = 0;
  shockwavePool.length = 0;
  sepQueryBuf.length = 0;
  bulletQueryBuf.length = 0;
  aoeQueryBuf.length = 0;
  targetQueryBuf.length = 0;
  chainQueryBuf.length = 0;
  rippleQueryBuf.length = 0;
  splashQueryBuf.length = 0;
  aiFrameCounter = 0;
}

function makeRibbon(count: number): RibbonNode[] {
  const arr: RibbonNode[] = [];
  for (let i = 0; i < count; i++) arr.push({x: -i * 5, y: i * 1.5});
  return arr;
}

function createPooledZombie(): Zombie {
  return {
    active: false,
    id: 0,
    kind: 'walker',
    districtId: 0,
    wx: 0,
    wy: 0,
    vx: 0,
    vy: 0,
    homeWx: 0,
    homeWy: 0,
    patrolWx: 0,
    patrolWy: 0,
    investigateWx: 0,
    investigateWy: 0,
    investigateTimer: 0,
    aiState: 'patrol',
    radius: 0.34,
    hp: 45,
    maxHp: 45,
    speed: 1.5,
    damage: 12,
    points: 100,
    xpValue: 18,
    facingScreenAngle: 0,
    walkAnim: 0,
    hitFlashTimer: 0,
    attackCooldown: 0,
    attackLungeTimer: 0,
    slamTelegraphTimer: 0,
    slamCooldown: 0,
    leapTelegraphTimer: 0,
    leapCooldown: 0,
    strafeSign: 1,
    phase: 0,
    isBoss: false,
    rageMode: false,
  };
}

function resolveWorldCollisions(
  entity: {wx: number; wy: number; radius: number},
  map: CityMapData,
): void {
  const r = entity.radius;
  const minCx = Math.max(0, Math.floor((entity.wx - r - 0.5) / map.chunkSize));
  const maxCx = Math.min(map.chunkCols - 1, Math.floor((entity.wx + r + 0.5) / map.chunkSize));
  const minCy = Math.max(0, Math.floor((entity.wy - r - 0.5) / map.chunkSize));
  const maxCy = Math.min(map.chunkRows - 1, Math.floor((entity.wy + r + 0.5) / map.chunkSize));

  for (let cy = minCy; cy <= maxCy; cy++) {
    for (let cx = minCx; cx <= maxCx; cx++) {
      const bList = map.buildingChunks[cy]?.[cx];
      if (bList) {
        for (let i = 0; i < bList.length; i++) {
          const b = bList[i];
          resolveCircleAABBInPlace(entity, r, b.wx, b.wy, b.w, b.h);
        }
      }
      const pList = map.propChunks[cy]?.[cx];
      if (pList) {
        for (let i = 0; i < pList.length; i++) {
          const pr = pList[i];
          if (!pr.solid || pr.destroyed) continue;
          if (Math.abs(pr.wx - entity.wx) > 2.4 || Math.abs(pr.wy - entity.wy) > 2.4) continue;
          resolveCircleAABBInPlace(
            entity,
            r,
            pr.wx - pr.colW * 0.5,
            pr.wy - pr.colH * 0.5,
            pr.colW,
            pr.colH,
          );
        }
      }
    }
  }

  entity.wx = Math.max(0.8 + r, Math.min(map.cols - 0.8 - r, entity.wx));
  entity.wy = Math.max(0.8 + r, Math.min(map.rows - 0.8 - r, entity.wy));
}

function findHitProp(wx: number, wy: number, map: CityMapData): Prop | null {
  const cx = Math.max(0, Math.min(map.chunkCols - 1, Math.floor(wx / map.chunkSize)));
  const cy = Math.max(0, Math.min(map.chunkRows - 1, Math.floor(wy / map.chunkSize)));
  const pList = map.propChunks[cy]?.[cx];
  if (!pList) return null;
  for (let i = 0; i < pList.length; i++) {
    const pr = pList[i];
    if (!pr.blocksBullets || pr.destroyed) continue;
    if (Math.abs(pr.wx - wx) > 1.8 || Math.abs(pr.wy - wy) > 1.8) continue;
    if (
      wx >= pr.wx - pr.colW * 0.5 &&
      wx <= pr.wx + pr.colW * 0.5 &&
      wy >= pr.wy - pr.colH * 0.5 &&
      wy <= pr.wy + pr.colH * 0.5
    ) {
      return pr;
    }
  }
  return null;
}

function pointBlockedByBuilding(wx: number, wy: number, map: CityMapData): boolean {
  const cx = Math.max(0, Math.min(map.chunkCols - 1, Math.floor(wx / map.chunkSize)));
  const cy = Math.max(0, Math.min(map.chunkRows - 1, Math.floor(wy / map.chunkSize)));
  const bList = map.buildingChunks[cy]?.[cx];
  if (!bList) return false;
  for (let i = 0; i < bList.length; i++) {
    const b = bList[i];
    if (wx >= b.wx && wx <= b.wx + b.w && wy >= b.wy && wy <= b.wy + b.h) {
      return true;
    }
  }
  return false;
}

export function adjustCameraZoom(sim: WorldSim, delta: number): number {
  const minZ = getConfig('minCameraZoom');
  const maxZ = getConfig('maxCameraZoom');
  const next = Math.max(minZ, Math.min(maxZ, Number((sim.targetCameraZoom + delta).toFixed(2))));
  sim.targetCameraZoom = next;
  writeCameraZoom(next);
  return next;
}

export function resetCameraZoom(sim: WorldSim): number {
  const def = getConfig('defaultCameraZoom');
  sim.targetCameraZoom = def;
  writeCameraZoom(def);
  return def;
}

function pointBlockedByBulletObstacle(wx: number, wy: number, map: CityMapData): boolean {
  return pointBlockedByBuilding(wx, wy, map) || findHitProp(wx, wy, map) !== null;
}

function getActivePlayerPerkBonuses(sim: WorldSim) {
  const bp = getCharacterById(sim.player.selectedSurvivorId) ?? getDefaultSurvivor();
  const lvl = sim.player.characterProgress[bp.id]?.level ?? 1;
  return getCharacterPerkBonuses(bp, lvl);
}

function getActiveEquipTotals(sim: WorldSim) {
  const p = sim.player;
  return computeEquipmentTotals({
    armorId: p.equippedArmorId,
    ringId: p.equippedRingId,
    artifactId: p.equippedArtifactId,
    crystalId: p.equippedCrystalId,
  });
}

function getActiveAttackElement(sim: WorldSim): MonsterElement {
  const eq = getActiveEquipTotals(sim);
  if (eq.infuseElement) return eq.infuseElement;
  return RPG_WEAPONS[sim.player.activeWeapon]?.element ?? 'physical';
}

function recomputePlayerBaseCaps(sim: WorldSim, healDiff = false): void {
  const p = sim.player;
  const perks = getActivePlayerPerkBonuses(sim);
  const eq = getActiveEquipTotals(sim);
  const baseHp = getConfig('playerMaxHealth') + (p.level - 1) * 10 + p.upgrades.vitality * 20;
  const newMaxHp = Math.round((baseHp + perks.maxHpAdd + eq.bonusHp) * perks.maxHpMult);
  const newMaxArmor = Math.round((100 + eq.bonusArmor) * perks.armorMult);
  const newMaxStamina = Math.round(
    (getConfig('maxStamina') + (p.level - 1) * 6 + p.upgrades.vitality * 12) * perks.staminaMult,
  );
  const hpGain = Math.max(0, newMaxHp - p.maxHp);
  p.maxHp = Math.max(40, newMaxHp);
  p.hp = healDiff ? Math.min(p.maxHp, p.hp + hpGain) : Math.min(p.maxHp, p.hp);
  p.maxArmor = Math.max(50, newMaxArmor);
  p.armor = Math.min(p.maxArmor, p.armor);
  p.maxStamina = Math.max(60, newMaxStamina);
  p.stamina = Math.min(p.maxStamina, p.stamina);
}

export function equipSurvivorBlueprint(sim: WorldSim, id: string): boolean {
  const bp = getCharacterById(id);
  if (!bp || bp.category !== 'survivor') return false;
  if (!sim.player.unlockedCharacterIds.includes(id)) {
    gameAudio.playErrorBuzz();
    return false;
  }
  sim.player.selectedSurvivorId = id;
  recomputePlayerBaseCaps(sim, true);
  spawnText(sim, sim.player.wx, sim.player.wy, 54, bp.callsign, bp.accentColor);
  showBanner(sim, `DEPLOYED: ${bp.name.toUpperCase()} (${bp.id})`, bp.accentColor, 2.8);
  gameAudio.playConfirmSelect();
  saveGameToStorage(sim);
  return true;
}

export function unlockSurvivorBlueprint(sim: WorldSim, id: string): boolean {
  const bp = getCharacterById(id);
  if (!bp || bp.category !== 'survivor') return false;
  if (sim.player.unlockedCharacterIds.includes(id)) return false;
  if (sim.player.scrap < bp.unlockCost) {
    gameAudio.playErrorBuzz();
    return false;
  }
  sim.player.scrap -= bp.unlockCost;
  sim.player.unlockedCharacterIds.push(id);
  if (!sim.player.characterProgress[id]) {
    sim.player.characterProgress[id] = {level: 1, xp: 0, kills: 0};
  }
  gameAudio.playPowerupChime();
  showBanner(sim, `UNLOCKED: ${bp.name.toUpperCase()}!`, bp.accentColor, 3.0);
  saveGameToStorage(sim);
  return true;
}

export function upgradeCharacterLevel(sim: WorldSim, id: string): boolean {
  const bp = getCharacterById(id);
  if (!bp || bp.category !== 'survivor') return false;
  if (!sim.player.unlockedCharacterIds.includes(id)) return false;
  const cur = sim.player.characterProgress[id] ?? {level: 1, xp: 0, kills: 0};
  if (cur.level >= 10) return false;
  const cost = getCharacterUpgradeCost(cur.level, bp.rarity);
  if (sim.player.scrap < cost) {
    gameAudio.playErrorBuzz();
    return false;
  }
  sim.player.scrap -= cost;
  cur.level += 1;
  sim.player.characterProgress[id] = cur;
  if (sim.player.selectedSurvivorId === id) {
    recomputePlayerBaseCaps(sim, true);
  }
  gameAudio.playLevelUpStinger();
  showBanner(sim, `${bp.name.toUpperCase()} -> LV.${cur.level}!`, THEME.ammoGold, 2.8);
  saveGameToStorage(sim);
  return true;
}

export function spawnTestEnemyBlueprint(sim: WorldSim, id: string): boolean {
  const bp = getCharacterById(id);
  if (!bp || bp.category === 'survivor') return false;
  const kind: ZombieKind =
    bp.category === 'boss'
      ? 'boss'
      : bp.category === 'mutant'
        ? bp.roleHint === 'hunter'
          ? 'hunter'
          : 'mutant'
        : bp.roleHint === 'runner' || bp.roleHint === 'armored' || bp.roleHint === 'hunter'
          ? bp.roleHint
          : 'walker';
  const sx = Math.max(2, Math.min(sim.map.cols - 2, sim.player.wx + sim.player.aimWx * 4.5));
  const sy = Math.max(2, Math.min(sim.map.rows - 2, sim.player.wy + sim.player.aimWy * 4.5));
  const z = activateZombieFromPool(sim, kind, sx, sy, sim.activeDistrictId, id);
  if (!z) return false;
  z.aiState = 'chase';
  if (!sim.player.discoveredCharacterIds.includes(id)) {
    sim.player.discoveredCharacterIds.push(id);
  }
  showBanner(sim, `HUNT SPAWNED: ${bp.name.toUpperCase()} (${bp.id})`, bp.accentColor, 3.2);
  nocturneAudio.playZombieGroan(bp.category === 'boss' || kind === 'hunter');
  saveGameToStorage(sim);
  return true;
}

export function spawnTestMonsterBlueprint(sim: WorldSim, monsterId: string): boolean {
  const m = getMonsterById(monsterId);
  if (!m) return false;
  const sx = Math.max(2, Math.min(sim.map.cols - 2, sim.player.wx + sim.player.aimWx * 4.8));
  const sy = Math.max(2, Math.min(sim.map.rows - 2, sim.player.wy + sim.player.aimWy * 4.8));
  const z = activateMonsterFromPool(sim, m, sx, sy, sim.activeDistrictId);
  if (!z) return false;
  z.aiState = 'chase';
  if (!sim.player.discoveredMonsterIds.includes(m.id)) {
    sim.player.discoveredMonsterIds.push(m.id);
  }
  showBanner(sim, `MONSTER HUNT: ${m.name.toUpperCase()} (${m.id})`, ELEMENT_COLORS[m.element], 3.4);
  nocturneAudio.playZombieGroan(m.isBoss);
  saveGameToStorage(sim);
  return true;
}

function activateMonsterFromPool(
  sim: WorldSim,
  m: MonsterBlueprint,
  wx: number,
  wy: number,
  districtId: number,
): Zombie | null {
  let slot: Zombie | null = null;
  for (let i = 0; i < sim.zombiePool.length; i++) {
    if (!sim.zombiePool[i].active) {
      slot = sim.zombiePool[i];
      break;
    }
  }
  if (!slot) return null;

  slot.active = true;
  slot.id = sim.nextId++;
  slot.kind = 'monster';
  slot.blueprintId = undefined;
  slot.monsterId = m.id;
  slot.element = m.element;
  slot.slowTimer = 0;
  slot.poisonTimer = 0;
  slot.poisonDps = 0;
  slot.explosiveTimer = 0;
  slot.regenTimer = 2.5;
  slot.districtId = districtId;
  slot.wx = wx;
  slot.wy = wy;
  slot.vx = 0;
  slot.vy = 0;
  slot.homeWx = wx;
  slot.homeWy = wy;
  slot.patrolWx = wx + (Math.random() - 0.5) * 4;
  slot.patrolWy = wy + (Math.random() - 0.5) * 4;
  slot.investigateWx = wx;
  slot.investigateWy = wy;
  slot.investigateTimer = 0;
  slot.aiState = 'patrol';
  slot.radius = m.isBoss ? 0.72 : 0.36;
  slot.hp = m.hp;
  slot.maxHp = m.hp;
  slot.speed = m.speed;
  slot.damage = m.damage;
  slot.points = m.points;
  slot.xpValue = m.xpValue;
  slot.facingScreenAngle = Math.random() * Math.PI * 2;
  slot.walkAnim = Math.random() * Math.PI * 2;
  slot.hitFlashTimer = 0;
  slot.attackCooldown = 0;
  slot.attackLungeTimer = 0;
  slot.slamTelegraphTimer = 0;
  slot.slamCooldown = 4.0;
  slot.leapTelegraphTimer = 0;
  slot.leapCooldown = 3.6;
  slot.strafeSign = Math.random() < 0.5 ? -1 : 1;
  slot.phase = Math.random() * Math.PI * 2;
  slot.isBoss = m.isBoss;
  slot.rageMode = false;
  slot.name = m.name.toUpperCase();
  resolveWorldCollisions(slot, sim.map);
  return slot;
}

function activateZombieFromPool(
  sim: WorldSim,
  kind: ZombieKind,
  wx: number,
  wy: number,
  districtId: number,
  overrideBlueprintId?: string,
): Zombie | null {
  let slot: Zombie | null = null;
  for (let i = 0; i < sim.zombiePool.length; i++) {
    if (!sim.zombiePool[i].active) {
      slot = sim.zombiePool[i];
      break;
    }
  }
  if (!slot) return null;

  const isBoss = kind === 'boss';
  const bp =
    (overrideBlueprintId ? getCharacterById(overrideBlueprintId) : undefined) ??
    pickEnemyBlueprint(
      kind === 'monster' ? 'mutant' : kind,
      districtId,
      sim.nextId + Math.floor(Math.random() * 1500),
    );

  const maxHp = bp
    ? bp.baseHp
    : isBoss
      ? 860
      : kind === 'armored'
        ? 145
        : kind === 'mutant'
          ? 115
          : kind === 'hunter'
            ? 88
            : kind === 'runner'
              ? 38
              : 54;
  const speed = bp
    ? bp.baseSpeed
    : isBoss
      ? 1.82
      : kind === 'hunter'
        ? 3.15
        : kind === 'runner'
          ? 2.8
          : kind === 'mutant'
            ? 2.38
            : kind === 'armored'
              ? 1.48
              : 1.52;
  const damage = bp
    ? bp.baseDamage
    : isBoss
      ? 30
      : kind === 'hunter'
        ? 18
        : kind === 'mutant'
          ? 20
          : kind === 'armored'
            ? 18
            : kind === 'runner'
              ? 11
              : 13;

  slot.active = true;
  slot.id = sim.nextId++;
  slot.kind = kind;
  slot.blueprintId = bp?.id;
  slot.monsterId = undefined;
  slot.element = 'physical';
  slot.slowTimer = 0;
  slot.poisonTimer = 0;
  slot.poisonDps = 0;
  slot.explosiveTimer = 0;
  slot.regenTimer = 0;
  slot.districtId = districtId;
  slot.wx = wx;
  slot.wy = wy;
  slot.vx = 0;
  slot.vy = 0;
  slot.homeWx = wx;
  slot.homeWy = wy;
  slot.patrolWx = wx + (Math.random() - 0.5) * 4;
  slot.patrolWy = wy + (Math.random() - 0.5) * 4;
  slot.investigateWx = wx;
  slot.investigateWy = wy;
  slot.investigateTimer = 0;
  slot.aiState = 'patrol';
  slot.radius = isBoss ? 0.68 : kind === 'armored' ? 0.42 : kind === 'hunter' ? 0.36 : 0.34;
  slot.hp = maxHp;
  slot.maxHp = maxHp;
  slot.speed = speed * (0.94 + Math.random() * 0.12);
  slot.damage = damage;
  slot.points = isBoss
    ? 3000
    : kind === 'hunter'
      ? 420
      : kind === 'mutant'
        ? 320
        : kind === 'armored'
          ? 280
          : kind === 'runner'
            ? 150
            : 100;
  slot.xpValue = isBoss
    ? 340
    : kind === 'hunter'
      ? 55
      : kind === 'mutant'
        ? 42
        : kind === 'armored'
          ? 38
          : kind === 'runner'
            ? 24
            : 18;
  slot.facingScreenAngle = Math.random() * Math.PI * 2;
  slot.walkAnim = Math.random() * Math.PI * 2;
  slot.hitFlashTimer = 0;
  slot.attackCooldown = 0;
  slot.attackLungeTimer = 0;
  slot.slamTelegraphTimer = 0;
  slot.slamCooldown = 4.2;
  slot.leapTelegraphTimer = 0;
  slot.leapCooldown = 3.2;
  slot.strafeSign = Math.random() < 0.5 ? -1 : 1;
  slot.phase = Math.random() * Math.PI * 2;
  slot.isBoss = isBoss;
  slot.rageMode = false;
  slot.name = isBoss ? (bp?.name ?? 'Apex Bio-Colossus').toUpperCase() : bp?.name;

  resolveWorldCollisions(slot, sim.map);
  return slot;
}

export function syncTurrets(sim: WorldSim): void {
  if (!sim.player.safeHouseUpgrades.turret) {
    sim.turrets.length = 0;
    return;
  }
  for (let i = 0; i < sim.map.safeHouses.length; i++) {
    const sh = sim.map.safeHouses[i];
    if (!sh.claimed) continue;
    let exists = false;
    for (let j = 0; j < sim.turrets.length; j++) {
      if (sim.turrets[j].districtId === sh.districtId) {
        exists = true;
        break;
      }
    }
    if (!exists) {
      const unit: TurretUnit = {
        districtId: sh.districtId,
        wx: sh.doorWx - 0.85,
        wy: sh.doorWy + 0.55,
        angle: 0,
        cooldown: 0.4,
        beamTimer: 0,
        targetWx: sh.doorWx,
        targetWy: sh.doorWy,
      };
      sim.turrets.push(unit);
    }
  }
}

export function createWorldSim(
  initialScore = 0,
  canvasW = 1280,
  canvasH = 720,
  withLaunchGap = true,
  save?: SaveData | null,
): WorldSim {
  resetEnginePerfState();
  const {map, districts, initialPickups} = buildForgottenCity();
  const poolSize = getConfig('maxZombiePool');
  const zombiePool: Zombie[] = [];
  for (let i = 0; i < poolSize; i++) zombiePool.push(createPooledZombie());

  // Safe save migration: validate loaded coordinates against expanded 128x128 city!
  let spawnWx = save?.player.wx ?? map.playerSpawn.wx;
  let spawnWy = save?.player.wy ?? map.playerSpawn.wy;
  if (save) {
    // Remap legacy 80x60 saves smoothly onto the expanded 128x128 grid (~32/20 scale)
    if (save.districts.length <= 12 && spawnWx <= 80 && spawnWy <= 60) {
      spawnWx = spawnWx * (32 / 20);
      spawnWy = spawnWy * (32 / 20);
    }
    if (!isTileWalkable(spawnWx, spawnWy, map, getConfig('playerRadiusTiles'))) {
      const safe = findNearestWalkableTile(spawnWx, spawnWy, map);
      spawnWx = safe.wx;
      spawnWy = safe.wy;
    }
  }
  const initialZoom = readCameraZoom(getConfig('defaultCameraZoom'));
  const startIso = worldToIso(spawnWx, spawnWy);

  const sim: WorldSim = {
    map,
    districts,
    worshipMonsters: [],
    player: {
      wx: spawnWx,
      wy: spawnWy,
      vx: 0,
      vy: 0,
      radius: getConfig('playerRadiusTiles'),
      aimWx: 0.707,
      aimWy: -0.707,
      aimScreenAngle: 0,
      facingDir: 'e',
      hp: save?.player.hp ?? getConfig('playerMaxHealth'),
      maxHp: save?.player.maxHp ?? getConfig('playerMaxHealth'),
      armor: save?.player.armor ?? 40,
      maxArmor: save?.player.maxArmor ?? 100,
      stamina: save?.player.stamina ?? getConfig('maxStamina'),
      maxStamina: save?.player.maxStamina ?? getConfig('maxStamina'),
      staminaRegenTimer: 0,
      sprinting: false,
      sprintToggleTouch: false,
      activeWeapon: save?.player.activeWeapon ?? 'pistol',
      weapons: save?.player.weapons ?? defaultWeaponsInventory(),
      medkits: save?.player.medkits ?? 2,
      scrap: save?.player.scrap ?? 24,
      bioHerbs: save?.player.bioHerbs ?? 2,
      bioCores: save?.player.bioCores ?? 0,
      pulseCharges: save?.player.pulseCharges ?? 1,
      xp: save?.player.xp ?? 0,
      level: save?.player.level ?? 1,
      xpToNext: save?.player.xpToNext ?? 100,
      upgrades: save?.player.upgrades ?? {vitality: 0, ammoCap: 0, firepower: 0},
      docsCollected: save?.player.docsCollected ?? [],
      reloadTimer: 0,
      reloadDuration: 1.0,
      fireTimer: 0,
      muzzleFlashTimer: 0,
      recoilOffset: 0,
      invulnTimer: 0,
      hurtFlashTimer: 0,
      flashlightFlicker: 0,
      walkAnim: 0,
      actualSpeed: 0,
      actualSpeedRatio: 0,
      footstepTimer: 0,
      soundEmitCooldown: 0,
      dodgeTimer: 0,
      dodgeCooldown: 0,
      dodgeDirWx: 1,
      dodgeDirWy: 0,
      meleeTimer: 0,
      meleeCooldown: 0,
      meleeAngle: 0,
      scarfChain: makeRibbon(6),
      hairChain: makeRibbon(4),
      talkedNpcIds: save?.player.talkedNpcIds ?? [],
      npcChoices: save?.player.npcChoices ?? {},
      completedQuestIds: save?.player.completedQuestIds ?? [],
      storyStage: save?.player.storyStage ?? 0,
      bossWeaknessBonus: save?.player.bossWeaknessBonus ?? false,
      medbayDiscount: save?.player.medbayDiscount ?? false,
      ammoDiscount: save?.player.ammoDiscount ?? false,
      safeHouseUpgrades: save?.player.safeHouseUpgrades ?? {
        lights: false,
        medbay: false,
        workshop: false,
        turret: false,
      },
      selectedSurvivorId:
        save?.player.selectedSurvivorId && getCharacterById(save.player.selectedSurvivorId)
          ? save.player.selectedSurvivorId
          : 'SUR-0001',
      unlockedCharacterIds: save?.player.unlockedCharacterIds
        ? Array.from(new Set([...STARTER_UNLOCKED_IDS, ...save.player.unlockedCharacterIds]))
        : [...STARTER_UNLOCKED_IDS],
      discoveredCharacterIds: save?.player.discoveredCharacterIds
        ? [...save.player.discoveredCharacterIds]
        : [],
      characterProgress: save?.player.characterProgress
        ? Object.fromEntries(
            Object.entries(save.player.characterProgress).map(([k, v]) => [k, {...v}]),
          )
        : {'SUR-0001': {level: 1, xp: 0, kills: 0}},
      coins: save?.player.coins ?? 260,
      shards: save?.player.shards ?? 3,
      weaponLevels: save?.player.weaponLevels ? {...save.player.weaponLevels} : {pistol: 1, kurogane_katana: 1},
      ownedEquipmentIds: save?.player.ownedEquipmentIds ? [...save.player.ownedEquipmentIds] : ['arm_tactical'],
      equippedArmorId: save?.player.equippedArmorId ?? 'arm_tactical',
      equippedRingId: save?.player.equippedRingId ?? null,
      equippedArtifactId: save?.player.equippedArtifactId ?? null,
      equippedCrystalId: save?.player.equippedCrystalId ?? null,
      consumables: save?.player.consumables ? {...defaultConsumables(), ...save.player.consumables} : defaultConsumables(),
      activeCompanionId:
        save && save.player.activeCompanionId === null
          ? null
          : (save?.player.activeCompanionId ?? 'ally_hana'),
      unlockedCompanionIds: save?.player.unlockedCompanionIds ? [...save.player.unlockedCompanionIds] : ['ally_hana'],
      discoveredMonsterIds: save?.player.discoveredMonsterIds ? [...save.player.discoveredMonsterIds] : [],
      monsterKills: save?.player.monsterKills ? {...save.player.monsterKills} : {},
      categoryKills: save?.player.categoryKills ? {...save.player.categoryKills} : {},
      bossesKilled: save?.player.bossesKilled ?? 0,
      claimedQuestIds: save?.player.claimedQuestIds ? [...save.player.claimedQuestIds] : [],
      weaponUpgradesDone: save?.player.weaponUpgradesDone ?? 0,
      totalShardsCollected: save?.player.totalShardsCollected ?? 0,
      skillCooldowns: {z: 0, x: 0, b: 0},
    },
    zombiePool,
    bullets: [],
    pickups: initialPickups,
    soundRipples: [],
    particles: [],
    shells: [],
    decals: [],
    floatingTexts: [],
    afterimages: [],
    slashArcs: [],
    shockwaves: [],
    turrets: [],
    companion: (() => {
      const compId =
        save && save.player.activeCompanionId === null
          ? null
          : (save?.player.activeCompanionId ?? 'ally_hana');
      return compId
        ? {
            id: compId,
            wx: spawnWx - 1.1,
            wy: spawnWy + 0.6,
            cooldown: 0.6,
            healTimer: 6,
            beamTimer: 0,
            targetWx: 0,
            targetWy: 0,
            walkAnim: 0,
            facingLeft: false,
          }
        : null;
    })(),
    spiritOrbs: [],
    perfMode: 'high',
    cameraZoom: initialZoom,
    targetCameraZoom: initialZoom,
    camIsoX: startIso.sx,
    camIsoY: startIso.sy,
    shakeTime: 0,
    shakeMagnitude: 0,
    hitMarkerTimer: 0,
    hitStopTimer: 0,
    workshopRefillTimer: 22,
    timeSurvived: save?.timeSurvived ?? 0,
    dayTime: save?.dayTime ?? 0.62,
    weather: save?.weather ?? 'rain',
    weatherTimer: 55,
    weatherTarget: save?.weather ?? 'rain',
    weatherBlend: 0,
    spawnTimer: 1.2,
    raidCheckTimer: 55,
    autoSaveTimer: 15,
    kills: save?.kills ?? 0,
    score: save?.score ?? initialScore,
    nextId: 500,
    globalTime: 0,
    launchTimer: withLaunchGap ? getConfig('launchReadySeconds') : 0,
    bannerText: '',
    bannerColor: THEME.hazardAmber,
    bannerTimer: 0,
    nearZombieDanger: 0,
    emptyMagCooldown: 0,
    lastHudSync: 0,
    activeDistrictId: getDistrictIdAt(spawnWx, spawnWy),
    activePrompt: null,
    activeDialogue: null,
    activeBoss: null,
    openStashRequest: false,
    needsSave: false,
  };

  void canvasW;
  void canvasH;

  if (save) {
    save.districts.forEach((sd) => {
      const target = sim.districts[sd.id];
      if (!target) return;
      target.status = sd.status;
      target.infection = sd.infection;
      target.kills = sd.kills;
      target.safeHouseClaimed = sd.safeHouseClaimed;
      target.survivorsRescued = sd.survivorsRescued;
      target.bunkerLooted = sd.bunkerLooted;
      target.docCollected = sd.docCollected;
      target.bossSpawned = sd.bossSpawned;
      target.bossDefeated = sd.bossDefeated;
      const sh = sim.map.safeHouses.find((s) => s.districtId === sd.id);
      if (sh) sh.claimed = sd.safeHouseClaimed;
    });
    const rescuedSet = new Set(save.rescuedSurvivorIds ?? []);
    sim.map.survivors.forEach((sv) => {
      if (rescuedSet.has(sv.id)) {
        sv.rescued = true;
        sv.wx = sv.homeWx;
        sv.wy = sv.homeWy;
      }
    });
    const lootedSet = new Set(save.lootedBunkerIds ?? []);
    sim.map.bunkers.forEach((bk) => {
      if (lootedSet.has(bk.id)) {
        bk.looted = true;
        bk.discovered = true;
      }
    });
  }

  syncTurrets(sim);
  if (!save) {
    recomputePlayerBaseCaps(sim, true);
    sim.player.hp = sim.player.maxHp;
    sim.player.stamina = sim.player.maxStamina;
  }

  // Seed visible zombies + non-human monsters right around the starting intersection!
  const seedOffsets = [
    {dx: 4.8, dy: 0.6, kind: 'walker' as ZombieKind},
    {dx: -4.4, dy: -0.2, kind: 'walker' as ZombieKind},
    {dx: -0.9, dy: -4.6, kind: 'runner' as ZombieKind},
    {dx: 5.4, dy: -3.2, kind: 'hunter' as ZombieKind},
  ];
  for (const s of seedOffsets) {
    const wx = sim.player.wx + s.dx;
    const wy = sim.player.wy + s.dy;
    activateZombieFromPool(sim, s.kind, wx, wy, getDistrictIdAt(wx, wy));
  }
  const starterMonsters = [
    {dx: 4.2, dy: 3.4},
    {dx: -3.8, dy: 3.2},
    {dx: 6.2, dy: 1.5},
  ];
  starterMonsters.forEach((off, idx) => {
    const wx = sim.player.wx + off.dx;
    const wy = sim.player.wy + off.dy;
    const dist = getDistrictIdAt(wx, wy);
    const m = pickMonsterForDistrict(dist, 700 + idx * 137);
    activateMonsterFromPool(sim, m, wx, wy, dist);
  });

  // Deterministically initialize strictly 8 unique non-human monsters worshipping the Central Plaza monument
  initWorshipMonsters(sim);

  return sim;
}

interface WorshipMonsterSpec {
  id: string;
  name: string;
  species: string;
  pose: WorshipPose;
  archetype: WorshipArchetype;
  /** Exact isometric pixel offset relative to primary Central Plaza monument anchor */
  isoOffX: number;
  isoOffY: number;
  animPhase: number;
  heightScale: number;
  bodyPalette: WorshipMonsterPalette;
  accentGlow: string;
  hornStyle: string;
  limbStyle: string;
  headStyle: string;
  surfaceTexture: string;
}

/**
 * Strictly 8 unique non-human worship entities arranged in a symmetric semicircle
 * around the primary Central Plaza `monument_statue` so the front upper pedestal
 * and "Nightwarden ❨" inscription remain 100% unobstructed from the gameplay camera.
 * Pose distribution: 3 kneeling, 2 bowing, 1 prone face-down, 2 standing arms raised.
 */
const WORSHIP_MONSTER_SPECS: ReadonlyArray<WorshipMonsterSpec> = [
  {
    id: 'WRM-01',
    name: 'Hollow Antler-Fiend',
    species: 'Cervine Ossuary Wraith',
    pose: 'kneeling',
    archetype: 'antler_fiend',
    isoOffX: -128,
    isoOffY: 40,
    animPhase: 0.15,
    heightScale: 1.06,
    bodyPalette: {primary: '#3f4966', secondary: '#647494', shadow: '#1c2233', highlight: '#cbd5e1'},
    accentGlow: '#93c5fd',
    hornStyle: 'branching_bone_antlers',
    limbStyle: 'gaunt_clasped_claws',
    headStyle: 'elongated_hollow_skull',
    surfaceTexture: 'rib_ridged_carapace',
  },
  {
    id: 'WRM-02',
    name: 'Chitin Reliquary Beetle',
    species: 'Scarabeid Relic Carapace',
    pose: 'kneeling',
    archetype: 'reliquary_beetle',
    isoOffX: -26,
    isoOffY: 76,
    animPhase: 1.08,
    heightScale: 1.0,
    bodyPalette: {primary: '#7c2432', secondary: '#b4693a', shadow: '#2d1118', highlight: '#fbbf24'},
    accentGlow: '#f59e0b',
    hornStyle: 'curved_mandibles',
    limbStyle: 'folded_praying_forelegs',
    headStyle: 'plated_beetle_crest',
    surfaceTexture: 'segmented_bronze_chitin',
  },
  {
    id: 'WRM-03',
    name: 'Pale Abyssal Acolyte-Stalker',
    species: 'Pelagic Blindstalker',
    pose: 'kneeling',
    archetype: 'abyssal_stalker',
    isoOffX: 78,
    isoOffY: 66,
    animPhase: 2.02,
    heightScale: 1.02,
    bodyPalette: {primary: '#34747e', secondary: '#67b3b8', shadow: '#132f38', highlight: '#cffafe'},
    accentGlow: '#22d3ee',
    hornStyle: 'split_fin_crown',
    limbStyle: 'folded_bony_knees',
    headStyle: 'eyeless_split_fin_skull',
    surfaceTexture: 'pale_membrane_tendrils',
  },
  {
    id: 'WRM-04',
    name: 'Obsidian Horned Gargoyle',
    species: 'Basalt Sentinel Gargoyle',
    pose: 'bowing',
    archetype: 'obsidian_gargoyle',
    isoOffX: -78,
    isoOffY: 66,
    animPhase: 2.95,
    heightScale: 1.05,
    bodyPalette: {primary: '#36324d', secondary: '#5e527d', shadow: '#161424', highlight: '#c4b5fd'},
    accentGlow: '#a78bfa',
    hornStyle: 'swept_stone_violet_horns',
    limbStyle: 'braced_stone_knuckles',
    headStyle: 'snarled_basalt_visage',
    surfaceTexture: 'chiseled_basalt_wings',
  },
  {
    id: 'WRM-05',
    name: 'Spore-Crown Myceloid',
    species: 'Luminous Fungal Horror',
    pose: 'bowing',
    archetype: 'spore_myceloid',
    isoOffX: 128,
    isoOffY: 40,
    animPhase: 3.84,
    heightScale: 1.03,
    bodyPalette: {primary: '#1f6a5e', secondary: '#6d3996', shadow: '#0f2d2b', highlight: '#6ee7b7'},
    accentGlow: '#34d399',
    hornStyle: 'wide_cap_hood',
    limbStyle: 'curved_root_limbs',
    headStyle: 'bulbous_gill_cap',
    surfaceTexture: 'bioluminescent_mycelium',
  },
  {
    id: 'WRM-06',
    name: 'Slithering Bone-Serpent Hound',
    species: 'Ember-Spine Ossuary Hound',
    pose: 'prone',
    archetype: 'serpent_hound',
    isoOffX: 26,
    isoOffY: 76,
    animPhase: 4.72,
    heightScale: 1.0,
    bodyPalette: {primary: '#4a454d', secondary: '#7a6f75', shadow: '#1e1a20', highlight: '#fcd34d'},
    accentGlow: '#f59e0b',
    hornStyle: 'swept_ember_ridges',
    limbStyle: 'prostrate_crouched_paws',
    headStyle: 'elongated_serpent_snout',
    surfaceTexture: 'ash_ribbed_vents',
  },
  {
    id: 'WRM-07',
    name: 'Void-Touched Twin-Horned Sentinel',
    species: 'Abyssal Crescent Stalker',
    pose: 'standing_arms_raised',
    archetype: 'twin_horn_sentinel',
    isoOffX: -158,
    isoOffY: -10,
    animPhase: 5.45,
    heightScale: 1.12,
    bodyPalette: {primary: '#2d2352', secondary: '#4c3a85', shadow: '#120d26', highlight: '#a5f3fc'},
    accentGlow: '#22d3ee',
    hornStyle: 'twin_crescent_horns',
    limbStyle: 'raised_clawed_arms',
    headStyle: 'bowed_void_mask',
    surfaceTexture: 'void_fissure_carapace',
  },
  {
    id: 'WRM-08',
    name: 'Runic Crystalline Behemoth-Kin',
    species: 'Obsidian Prism Entity',
    pose: 'standing_arms_raised',
    archetype: 'crystalline_behemoth',
    isoOffX: 158,
    isoOffY: -10,
    animPhase: 6.1,
    heightScale: 1.1,
    bodyPalette: {primary: '#27314a', secondary: '#6f7c9e', shadow: '#111626', highlight: '#e2e8f0'},
    accentGlow: '#c084fc',
    hornStyle: 'floating_crown_shards',
    limbStyle: 'asymmetric_raised_stone_arms',
    headStyle: 'faceted_runic_monolith',
    surfaceTexture: 'obsidian_silver_crystals',
  },
];

/**
 * Clears and deterministically registers strictly 8 unique worshipping monsters
 * around the primary visible Central Plaza `monument_statue`. Guarantees zero
 * duplicates across New Game, Restart, Continue (save load), and HMR remounts.
 */
export function initWorshipMonsters(sim: WorldSim): void {
  sim.worshipMonsters.length = 0;

  // Locate primary Central Plaza monument near spawn (`rs_monument`); fallback to first monument_statue
  let monument: Prop | undefined;
  for (let i = 0; i < sim.map.props.length; i++) {
    const pr = sim.map.props[i];
    if (pr.id === 'rs_monument') {
      monument = pr;
      break;
    }
    if (!monument && pr.kind === 'monument_statue') {
      monument = pr;
    }
  }
  const mx = monument?.wx ?? 47.8;
  const my = monument?.wy ?? 13.1;
  const mIso = worldToIso(mx, my);

  for (let i = 0; i < WORSHIP_MONSTER_SPECS.length; i++) {
    const spec = WORSHIP_MONSTER_SPECS[i];
    const worldPt = isoToWorld(mIso.sx + spec.isoOffX, mIso.sy + spec.isoOffY);
    const dwx = mx - worldPt.wx;
    const dwy = my - worldPt.wy;
    const facingAngle = Math.atan2(dwy, dwx);
    const facingScreenAngle = worldVecToScreenAngle(dwx, dwy);
    const facingLeft = Math.cos(facingScreenAngle) < 0;

    const entity: WorshipMonster = {
      id: spec.id,
      name: spec.name,
      species: spec.species,
      pose: spec.pose,
      archetype: spec.archetype,
      wx: worldPt.wx,
      wy: worldPt.wy,
      anchorX: worldPt.wx,
      anchorY: worldPt.wy,
      facingAngle,
      facingScreenAngle,
      facingLeft,
      animPhase: spec.animPhase,
      animState: 'worship',
      heightScale: spec.heightScale,
      bodyPalette: {...spec.bodyPalette},
      accentGlow: spec.accentGlow,
      hornStyle: spec.hornStyle,
      limbStyle: spec.limbStyle,
      headStyle: spec.headStyle,
      surfaceTexture: spec.surfaceTexture,
    };
    sim.worshipMonsters.push(entity);
  }
}

/**
 * Locks every worship entity to its immutable monument semicircle anchor and
 * strictly `'worship'` state (zero wandering, zero aggro, zero pushback).
 */
function enforceWorshipAnchors(sim: WorldSim): void {
  const list = sim.worshipMonsters;
  for (let i = 0; i < list.length; i++) {
    const wm = list[i];
    wm.wx = wm.anchorX;
    wm.wy = wm.anchorY;
    wm.animState = 'worship';
  }
}

function addShake(sim: WorldSim, mag: number, dur: number): void {
  if (mag >= sim.shakeMagnitude || sim.shakeTime <= 0) {
    sim.shakeMagnitude = mag;
    sim.shakeTime = Math.max(sim.shakeTime, dur);
  }
}

function showBanner(sim: WorldSim, text: string, color: string, dur = 3.2): void {
  sim.bannerText = text;
  sim.bannerColor = color;
  sim.bannerTimer = dur;
}

function spawnParticles(
  sim: WorldSim,
  wx: number,
  wy: number,
  wz: number,
  count: number,
  color: string,
  minSize: number,
  maxSize: number,
  speed: number,
  life: number,
): void {
  while (sim.particles.length + count > MAX_PARTICLES && sim.particles.length > 0) {
    swapRelease(sim.particles, 0, particlePool, MAX_PARTICLES);
  }
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const sp = speed * (0.4 + Math.random() * 0.85);
    const ttl = life * (0.6 + Math.random() * 0.55);
    const pt =
      particlePool.pop() ??
      {wx: 0, wy: 0, wz: 0, vx: 0, vy: 0, vz: 0, size: 2, color: '#fff', alpha: 1, life: 0, maxLife: 1, drag: 4};
    pt.wx = wx;
    pt.wy = wy;
    pt.wz = wz;
    pt.vx = Math.cos(ang) * sp;
    pt.vy = Math.sin(ang) * sp;
    pt.vz = 20 + Math.random() * 50;
    pt.size = minSize + Math.random() * (maxSize - minSize);
    pt.color = color;
    pt.alpha = 1;
    pt.life = ttl;
    pt.maxLife = ttl;
    pt.drag = 4;
    sim.particles.push(pt);
  }
}

function spawnText(
  sim: WorldSim,
  wx: number,
  wy: number,
  wz: number,
  text: string,
  color: string,
): void {
  if (sim.floatingTexts.length >= MAX_FLOATING_TEXTS) {
    swapRelease(sim.floatingTexts, 0, textPool, MAX_FLOATING_TEXTS);
  }
  const ft = textPool.pop() ?? {wx: 0, wy: 0, wz: 0, text: '', color: '', life: 0, maxLife: 1};
  ft.wx = wx;
  ft.wy = wy;
  ft.wz = wz;
  ft.text = text;
  ft.color = color;
  ft.life = 1.0;
  ft.maxLife = 1.0;
  sim.floatingTexts.push(ft);
}

function emitSoundRipple(
  sim: WorldSim,
  wx: number,
  wy: number,
  maxRadius: number,
  color: string,
): void {
  if (sim.soundRipples.length < MAX_RIPPLES) {
    const rp = ripplePool.pop() ?? {wx: 0, wy: 0, radius: 0, maxRadius: 0, alpha: 0, color: ''};
    rp.wx = wx;
    rp.wy = wy;
    rp.radius = 0.4;
    rp.maxRadius = maxRadius;
    rp.alpha = 0.65;
    rp.color = color;
    sim.soundRipples.push(rp);
  }
  const rSq = maxRadius * maxRadius;
  const n = zombieGrid.queryNearby(wx, wy, maxRadius, rippleQueryBuf);
  for (let i = 0; i < n; i++) {
    const z = rippleQueryBuf[i];
    if (!z.active) continue;
    const dx = z.wx - wx;
    const dy = z.wy - wy;
    if (dx * dx + dy * dy <= rSq && z.aiState !== 'chase' && z.aiState !== 'attack') {
      z.aiState = 'investigate';
      z.investigateWx = wx;
      z.investigateWy = wy;
      z.investigateTimer = 6.5;
    }
  }
}

function updateRibbons(sim: WorldSim, dt: number, actualVx?: number, actualVy?: number): void {
  const p = sim.player;
  const rvx = actualVx ?? p.vx;
  const rvy = actualVy ?? p.vy;
  const speedRatio = Math.min(1.6, Math.hypot(rvx, rvy) / Math.max(0.1, getConfig('playerWalkSpeed') / 54));
  const isoVx = (rvx - rvy) * 42;
  const isoVy = (rvx + rvy) * 21;
  const windBase = 0.65 + speedRatio * 0.65;
  const windX = (-14 + Math.sin(sim.globalTime * (2.2 + speedRatio * 2.0)) * 12) * windBase + (sim.weather === 'rain' ? -12 : 0);
  const windY = Math.cos(sim.globalTime * (1.8 + speedRatio * 1.4)) * 4.5 * windBase;
  const facingBackX = -Math.cos(p.aimScreenAngle) * (10 + speedRatio * 12);
  const facingBackY = -Math.sin(p.aimScreenAngle) * (4 + speedRatio * 4);

  const solveChain = (chain: RibbonNode[], segLen: number, pullScale: number) => {
    if (!chain.length) return;
    chain[0].x = 0;
    chain[0].y = 0;
    for (let i = 1; i < chain.length; i++) {
      const prev = chain[i - 1];
      const cur = chain[i];
      cur.x += (windX - isoVx * pullScale + facingBackX * 0.45) * dt;
      cur.y += (windY - isoVy * pullScale + facingBackY * 0.35 + 8) * dt;
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      const d = Math.hypot(dx, dy) || 0.001;
      cur.x = prev.x + (dx / d) * segLen;
      cur.y = prev.y + (dy / d) * segLen;
    }
  };
  solveChain(p.scarfChain, 5.4, 0.24);
  solveChain(p.hairChain, 3.8, 0.16);
}

function triggerReload(sim: WorldSim): boolean {
  const p = sim.player;
  const rpgDef = RPG_WEAPONS[p.activeWeapon];
  if (rpgDef.isMelee || rpgDef.magSize === 0) return false;
  const def = WEAPONS[p.activeWeapon];
  const slot = p.weapons[p.activeWeapon];
  if (p.reloadTimer > 0 || slot.mag >= def.magSize) return false;
  if (slot.reserve <= 0) {
    if (sim.emptyMagCooldown <= 0) {
      gameAudio.playErrorBuzz();
      spawnText(sim, p.wx, p.wy, 48, 'NO AMMO', THEME.hazardRed);
      sim.emptyMagCooldown = 0.65;
    }
    return false;
  }
  const perks = getActivePlayerPerkBonuses(sim);
  p.reloadDuration = Math.max(0.35, def.reloadDuration * perks.reloadMult);
  p.reloadTimer = p.reloadDuration;
  gameAudio.playHoverMicroTone();
  return true;
}

export function switchPlayerWeapon(sim: WorldSim, id: WeaponId): boolean {
  const p = sim.player;
  const slot = p.weapons[id];
  if (!slot.unlocked || slot.stashed || p.activeWeapon === id) return false;
  p.activeWeapon = id;
  p.reloadTimer = 0;
  p.fireTimer = 0.14;
  gameAudio.playCrispClick();
  spawnText(sim, p.wx, p.wy, 52, WEAPONS[id].shortName, WEAPONS[id].color);
  return true;
}

export function consumeMedkit(sim: WorldSim): boolean {
  const p = sim.player;
  if (p.medkits <= 0 || p.hp >= p.maxHp) return false;
  p.medkits -= 1;
  const heal = getConfig('medkitHealAmount') + p.upgrades.vitality * 8;
  const gained = Math.min(heal, p.maxHp - p.hp);
  p.hp += gained;
  spawnParticles(sim, p.wx, p.wy, 18, 10, THEME.medkitMint, 2, 5, 1.4, 0.4);
  spawnText(sim, p.wx, p.wy, 52, `+${Math.round(gained)} HP`, THEME.medkitMint);
  gameAudio.playPotionGulp();
  return true;
}

function awardXp(sim: WorldSim, amount: number): void {
  const p = sim.player;
  p.xp += amount;
  while (p.xp >= p.xpToNext) {
    p.xp -= p.xpToNext;
    p.level += 1;
    p.xpToNext = Math.round(p.xpToNext * 1.32);
    p.maxHp += 10;
    p.hp = p.maxHp;
    p.maxStamina += 6;
    p.stamina = p.maxStamina;
    spawnText(sim, p.wx, p.wy, 62, `LEVEL ${p.level}!`, THEME.ammoGold);
    showBanner(sim, `LEVEL UP! LVL ${p.level} · +10 MAX HP`, THEME.ammoGold, 3.0);
    gameAudio.playLevelUpStinger();
  }
}

function applyDamageToPlayer(sim: WorldSim, rawDamage: number, cbs: UpdateCallbacks, atkElement: MonsterElement = 'physical'): boolean {
  const p = sim.player;
  if (p.invulnTimer > 0) return false;
  const eq = getActiveEquipTotals(sim);
  let scaled = rawDamage * (1 - eq.bonusDefensePct);
  if (eq.resistElements.includes(atkElement)) {
    scaled *= 0.65;
  }
  const dmg = Math.max(1, Math.round(scaled));
  let rem = dmg;
  if (p.armor > 0) {
    const absorbed = Math.min(p.armor, Math.ceil(dmg * 0.65));
    p.armor = Math.max(0, p.armor - absorbed);
    rem = Math.max(1, dmg - absorbed);
    spawnParticles(sim, p.wx, p.wy, 22, 5, THEME.bioCyan, 2, 4, 2.0, 0.25);
  }
  p.hp = Math.max(0, p.hp - rem);
  p.invulnTimer = getConfig('playerInvulnSeconds');
  p.hurtFlashTimer = 0.28;
  p.flashlightFlicker = 0.35;
  spawnParticles(sim, p.wx, p.wy, 16, 7, THEME.hazardRed, 2, 4, 2.0, 0.28);
  gameAudio.playMeleePunch();
  if (p.hp <= 0) {
    cbs.onGameOver();
    return true;
  }
  return false;
}

function damageDestructibleProp(
  sim: WorldSim,
  pr: Prop,
  dmg: number,
  cbs: UpdateCallbacks,
): void {
  if (pr.destroyed || pr.hp === undefined) return;
  pr.hp -= dmg;
  if (pr.kind === 'crate') {
    spawnParticles(sim, pr.wx, pr.wy, 14, 5, '#b45309', 2, 4, 1.8, 0.25);
  } else if (pr.kind === 'fuel_drum') {
    spawnParticles(sim, pr.wx, pr.wy, 16, 4, '#fb923c', 2, 4, 1.8, 0.22);
  }
  if (pr.hp > 0) return;

  pr.destroyed = true;
  pr.solid = false;
  pr.blocksBullets = false;

  if (pr.kind === 'crate') {
    nocturneAudio.playCrateSmash();
    spawnParticles(sim, pr.wx, pr.wy, 16, 12, '#d97706', 3, 6, 2.6, 0.45);
    const r = Math.random();
    const kind = r < 0.34 ? 'scrap' : r < 0.62 ? 'ammo' : r < 0.84 ? 'herb' : 'medkit';
    sim.pickups.push({
      id: sim.nextId++,
      kind,
      districtId: pr.districtId,
      wx: pr.wx,
      wy: pr.wy,
      amount: kind === 'scrap' ? 16 : kind === 'ammo' ? 22 : kind === 'herb' ? 2 : 1,
      phase: Math.random() * Math.PI * 2,
    });
    spawnText(sim, pr.wx, pr.wy, 28, 'SMASH!', THEME.ammoGold);
  } else if (pr.kind === 'fuel_drum') {
    triggerExplosion(sim, pr.wx, pr.wy, 3.35, 165, '#f97316', cbs);
  }
}

function triggerExplosion(
  sim: WorldSim,
  wx: number,
  wy: number,
  radius: number,
  damage: number,
  color: string,
  cbs: UpdateCallbacks,
): void {
  nocturneAudio.playBarrelExplosion();
  addShake(sim, 12, 0.36);
  sim.hitStopTimer = 0.035;
  pushShockwave(sim, wx, wy, 0.25, radius, color, 0.42);
  spawnParticles(sim, wx, wy, 18, 28, '#f97316', 3, 8, 4.8, 0.6);
  spawnParticles(sim, wx, wy, 26, 18, '#fef08a', 2, 5, 3.8, 0.42);
  sim.decals.push({wx, wy, radius: 0.85, color: 'rgba(15, 15, 22, 0.62)', alpha: 0.62});
  if (sim.decals.length > 52) sim.decals.shift();

  // O(1) spatial AoE damage zombies (reusable buffer, zero closure alloc!)
  const aoeCount = zombieGrid.queryNearby(wx, wy, radius + 1.0, aoeQueryBuf);
  for (let i = 0; i < aoeCount; i++) {
    const z = aoeQueryBuf[i];
    if (!z.active) continue;
    const d = Math.hypot(z.wx - wx, z.wy - wy);
    if (d <= radius + z.radius) {
      const falloff = Math.max(0.45, 1 - d / (radius + 0.8));
      const dealt = Math.round(damage * falloff);
      z.hp -= dealt;
      z.hitFlashTimer = 0.14;
      spawnText(sim, z.wx, z.wy, 40, `-${dealt}`, '#fb923c');
      const ang = Math.atan2(z.wy - wy, z.wx - wx);
      z.wx += Math.cos(ang) * (z.isBoss ? 0.25 : 0.75);
      z.wy += Math.sin(ang) * (z.isBoss ? 0.25 : 0.75);
      resolveWorldCollisions(z, sim.map);
      if (z.hp <= 0) handleZombieDefeat(sim, z, cbs);
    }
  }

  // O(1) spatial chain react nearby fuel drums!
  forEachNearbyProp(sim.map, wx, wy, radius, (o) => {
    if (o.destroyed || o.kind !== 'fuel_drum') return;
    if (Math.hypot(o.wx - wx, o.wy - wy) <= radius * 0.9) {
      o.hp = 1;
      damageDestructibleProp(sim, o, 10, cbs);
    }
  });
}

export function triggerDodgeRoll(sim: WorldSim): boolean {
  const p = sim.player;
  if (p.dodgeCooldown > 0 || p.dodgeTimer > 0 || p.stamina < 18) return false;
  p.stamina = Math.max(0, p.stamina - 18);
  p.staminaRegenTimer = getConfig('staminaRegenDelay');
  const mvLen = Math.hypot(p.vx, p.vy);
  if (mvLen > 0.3) {
    p.dodgeDirWx = p.vx / mvLen;
    p.dodgeDirWy = p.vy / mvLen;
  } else {
    p.dodgeDirWx = p.aimWx;
    p.dodgeDirWy = p.aimWy;
  }
  p.dodgeTimer = 0.24;
  p.dodgeCooldown = 0.62;
  p.invulnTimer = Math.max(p.invulnTimer, 0.3);
  nocturneAudio.playDodgeWhoosh();
  spawnParticles(sim, p.wx, p.wy, 12, 6, THEME.bioCyan, 2, 4, 2.0, 0.26);
  return true;
}

export function triggerMeleeSlash(sim: WorldSim, cbs: UpdateCallbacks): boolean {
  const p = sim.player;
  if (p.meleeCooldown > 0) return false;
  p.meleeTimer = 0.2;
  p.meleeCooldown = 0.42;
  p.meleeAngle = p.aimScreenAngle;
  pushSlashArc(sim, p.wx, p.wy, p.aimScreenAngle, 0.2);
  nocturneAudio.playKnifeSlash();
  addShake(sim, 2.6, 0.08);

  const slashRange = 2.05;
  const perks = getActivePlayerPerkBonuses(sim);
  const dmgBase = Math.round(44 * (1 + p.upgrades.firepower * 0.14) * perks.damageMult);
  let hitAny = false;

  const slashCount = zombieGrid.queryNearby(p.wx, p.wy, slashRange + 0.9, aoeQueryBuf);
  for (let i = 0; i < slashCount; i++) {
    const z = aoeQueryBuf[i];
    if (!z.active) continue;
    const dx = z.wx - p.wx;
    const dy = z.wy - p.wy;
    const dist = Math.hypot(dx, dy);
    if (dist > slashRange + z.radius) continue;
    const angTo = worldVecToScreenAngle(dx, dy);
    if (Math.abs(normalizeAngle(angTo - p.aimScreenAngle)) > 1.25 && dist > 0.9) continue;

    const dealt = z.isBoss && p.bossWeaknessBonus ? Math.round(dmgBase * 1.2) : dmgBase;
    z.hp -= dealt;
    z.hitFlashTimer = 0.13;
    z.aiState = 'chase';
    hitAny = true;
    const dl = dist || 1;
    z.wx += (dx / dl) * (z.isBoss ? 0.18 : 0.68);
    z.wy += (dy / dl) * (z.isBoss ? 0.18 : 0.68);
    resolveWorldCollisions(z, sim.map);
    spawnParticles(sim, z.wx, z.wy, 20, 6, THEME.bioCyan, 2, 4, 2.2, 0.24);
    spawnText(sim, z.wx, z.wy, 42, `-${dealt}`, THEME.bioCyan);
    if (z.hp <= 0) handleZombieDefeat(sim, z, cbs);
  }

  forEachNearbyProp(sim.map, p.wx, p.wy, slashRange + 0.5, (pr) => {
    if (pr.destroyed || (pr.kind !== 'crate' && pr.kind !== 'fuel_drum')) return;
    if (Math.hypot(pr.wx - p.wx, pr.wy - p.wy) <= slashRange + 0.35) {
      damageDestructibleProp(sim, pr, 40, cbs);
      hitAny = true;
    }
  });

  if (hitAny) {
    sim.hitStopTimer = 0.03;
    sim.hitMarkerTimer = 0.14;
    addShake(sim, 4.5, 0.12);
  }
  return true;
}

export function triggerPulseCharge(sim: WorldSim, cbs: UpdateCallbacks): boolean {
  const p = sim.player;
  if (p.pulseCharges <= 0) {
    gameAudio.playErrorBuzz();
    spawnText(sim, p.wx, p.wy, 48, 'NO PULSE', THEME.hazardRed);
    return false;
  }
  p.pulseCharges -= 1;
  const tx = p.wx + p.aimWx * 1.6;
  const ty = p.wy + p.aimWy * 1.6;
  triggerExplosion(sim, tx, ty, 3.8, 195, '#c084fc', cbs);
  spawnText(sim, tx, ty, 52, 'EMP PULSE!', '#22d3ee');
  return true;
}

function applyElementalHitToEnemy(
  sim: WorldSim,
  z: Zombie,
  rawDmg: number,
  atkElement: MonsterElement,
  cbs: UpdateCallbacks,
  opts?: {knockback?: number; dirX?: number; dirY?: number; slowSec?: number; poisonDps?: number; chainCount?: number},
): void {
  const mBp = z.monsterId ? getMonsterById(z.monsterId) : undefined;
  const targetElem = z.element ?? mBp?.element ?? 'physical';
  const elInfo = computeElementalMultiplier(atkElement, targetElem, mBp?.weakness, mBp?.resistance);
  const eq = getActiveEquipTotals(sim);
  const isCrit = Math.random() < (0.06 + eq.bonusCritPct);

  let dealt = rawDmg * elInfo.mult * (isCrit ? 1.65 : 1);
  if (z.isBoss && sim.player.bossWeaknessBonus) dealt *= 1.2;
  const isArmored = z.kind === 'armored' && atkElement === 'physical';
  if (isArmored) dealt *= 0.72;
  const finalDmg = Math.max(4, Math.round(dealt));

  z.hp -= finalDmg;
  z.hitFlashTimer = 0.11;
  z.aiState = 'chase';
  sim.hitMarkerTimer = 0.12;

  if (opts?.slowSec && opts.slowSec > 0) {
    z.slowTimer = Math.max(z.slowTimer ?? 0, opts.slowSec);
  }
  if (opts?.poisonDps && opts.poisonDps > 0) {
    z.poisonTimer = 4.0;
    z.poisonDps = Math.max(z.poisonDps ?? 0, opts.poisonDps);
  }
  if (opts?.knockback && opts.dirX !== undefined && opts.dirY !== undefined) {
    const kb = z.isBoss ? opts.knockback * 0.18 : z.kind === 'armored' ? opts.knockback * 0.45 : opts.knockback;
    z.wx += opts.dirX * kb;
    z.wy += opts.dirY * kb;
    resolveWorldCollisions(z, sim.map);
  }

  const txtColor =
    elInfo.label === 'WEAK'
      ? '#fde047'
      : isCrit
        ? '#fb7185'
        : atkElement !== 'physical'
          ? ELEMENT_COLORS[atkElement]
          : '#f8fafc';
  const label =
    elInfo.label === 'WEAK'
      ? `-${finalDmg}!`
      : isCrit
        ? `${finalDmg}*`
        : `-${finalDmg}`;
  spawnText(sim, z.wx, z.wy, 40, label, txtColor);

  if (z.isBoss && !z.rageMode && z.hp < z.maxHp * 0.5 && z.hp > 0) {
    z.rageMode = true;
    z.speed *= 1.28;
    showBanner(sim, `${z.name ?? 'BOSS'} ENRAGED! PHASE 2`, THEME.hazardRed, 3.2);
    nocturneAudio.playZombieGroan(true);
  }

  // O(1) spatial Chain Lightning jump effect (reusable buffer!)
  if (opts?.chainCount && opts.chainCount > 0) {
    let jumps = opts.chainCount;
    const cCount = zombieGrid.queryNearby(z.wx, z.wy, 4.1, chainQueryBuf);
    for (let i = 0; i < cCount && jumps > 0; i++) {
      const o = chainQueryBuf[i];
      if (!o.active || o.id === z.id) continue;
      const cdx = o.wx - z.wx;
      const cdy = o.wy - z.wy;
      if (cdx * cdx + cdy * cdy <= 16.0) {
        jumps -= 1;
        const jDmg = Math.round(finalDmg * 0.58);
        o.hp -= jDmg;
        o.hitFlashTimer = 0.12;
        pushShockwave(sim, o.wx, o.wy, 0.15, 0.9, '#fde047', 0.22);
        spawnText(sim, o.wx, o.wy, 36, `-${jDmg}`, '#fde047');
        if (o.hp <= 0) handleZombieDefeat(sim, o, cbs);
      }
    }
  }

  if (z.hp <= 0) {
    handleZombieDefeat(sim, z, cbs);
  }
}

function fireActiveWeapon(sim: WorldSim, cbs: UpdateCallbacks): void {
  const p = sim.player;
  const rpgDef = RPG_WEAPONS[p.activeWeapon];
  const def = WEAPONS[p.activeWeapon];
  const slot = p.weapons[p.activeWeapon];
  if (p.reloadTimer > 0 || p.fireTimer > 0 || p.dodgeTimer > 0) return;

  const wLv = p.weaponLevels[p.activeWeapon] ?? 1;
  const lvMult = getWeaponLevelMultiplier(wLv);
  const perks = getActivePlayerPerkBonuses(sim);
  const eq = getActiveEquipTotals(sim);
  const dmgBoost = (1 + p.upgrades.firepower * 0.14 + eq.bonusDmgPct) * perks.damageMult * lvMult;
  const atkElement = getActiveAttackElement(sim);

  // Melee weapons (Sword, Axe, Spear, Venom Blade, Void Greatsword)
  if (rpgDef.isMelee) {
    p.fireTimer = rpgDef.fireCooldown;
    p.meleeTimer = 0.22;
    p.meleeAngle = p.aimScreenAngle;
    pushSlashArc(sim, p.wx, p.wy, p.aimScreenAngle, 0.22);
    gameAudio.playSwordClash();
    addShake(sim, rpgDef.category === 'axe' ? 5.2 : 3.2, 0.09);

    const range = rpgDef.rangeTiles;
    const baseDmg = Math.round(rpgDef.damage * dmgBoost);
    const mCount = zombieGrid.queryNearby(p.wx, p.wy, range + 0.9, aoeQueryBuf);
    for (let i = 0; i < mCount; i++) {
      const z = aoeQueryBuf[i];
      if (!z.active) continue;
      const dx = z.wx - p.wx;
      const dy = z.wy - p.wy;
      const dist = Math.hypot(dx, dy);
      if (dist > range + z.radius) continue;
      const angTo = worldVecToScreenAngle(dx, dy);
      if (Math.abs(normalizeAngle(angTo - p.aimScreenAngle)) > 1.35 && dist > 1.0) continue;
      const dl = dist || 1;
      applyElementalHitToEnemy(sim, z, baseDmg, atkElement, cbs, {
        knockback: rpgDef.knockback,
        dirX: dx / dl,
        dirY: dy / dl,
        slowSec: rpgDef.slowSeconds,
        poisonDps: rpgDef.poisonDps,
        chainCount: rpgDef.chainCount,
      });
    }
    forEachNearbyProp(sim.map, p.wx, p.wy, range + 0.5, (pr) => {
      if (pr.destroyed || (pr.kind !== 'crate' && pr.kind !== 'fuel_drum')) return;
      if (Math.hypot(pr.wx - p.wx, pr.wy - p.wy) <= range + 0.4) {
        damageDestructibleProp(sim, pr, baseDmg, cbs);
      }
    });
    if (rpgDef.splashRadius) {
      pushShockwave(
        sim,
        p.wx + p.aimWx * 1.4,
        p.wy + p.aimWy * 1.4,
        0.25,
        rpgDef.splashRadius,
        ELEMENT_COLORS[atkElement],
        0.28,
      );
    }
    return;
  }

  // Ammo check (magic staves with magSize=0 fire freely!)
  if (rpgDef.magSize > 0) {
    if (slot.mag <= 0) {
      if (slot.reserve > 0) {
        triggerReload(sim);
      } else if (sim.emptyMagCooldown <= 0) {
        gameAudio.playErrorBuzz();
        spawnText(sim, p.wx, p.wy, 48, 'EMPTY', THEME.hazardRed);
        sim.emptyMagCooldown = 0.5;
      }
      return;
    }
    slot.mag -= 1;
  }

  p.fireTimer = def.fireCooldown;
  p.muzzleFlashTimer = 0.07;
  p.recoilOffset = rpgDef.category === 'shotgun' || rpgDef.category === 'sniper' ? 8 : 5;

  const baseAng = Math.atan2(p.aimWy, p.aimWx);
  const bulletColor = atkElement !== 'physical' ? ELEMENT_COLORS[atkElement] : def.color;

  for (let k = 0; k < def.pellets; k++) {
    if (sim.bullets.length >= MAX_BULLETS) {
      swapRelease(sim.bullets, 0, bulletPool, MAX_BULLETS);
    }
    const spread = (Math.random() - 0.5) * def.spreadRad;
    const ang = baseAng + spread;
    const b: Bullet = bulletPool.pop() ?? {
      wx: 0, wy: 0, prevWx: 0, prevWy: 0, vx: 0, vy: 0, damage: 0, knockback: 0,
      traveled: 0, maxRange: 0, piercing: false, hitIds: [] as number[], color: '', width: 2,
    };
    b.wx = p.wx + Math.cos(baseAng) * 0.42;
    b.wy = p.wy + Math.sin(baseAng) * 0.42;
    b.prevWx = p.wx + Math.cos(baseAng) * 0.18;
    b.prevWy = p.wy + Math.sin(baseAng) * 0.18;
    b.vx = Math.cos(ang) * def.speedTiles;
    b.vy = Math.sin(ang) * def.speedTiles;
    b.damage = Math.round(def.damage * dmgBoost);
    b.knockback = def.knockback;
    b.traveled = 0;
    b.maxRange = def.rangeTiles;
    b.piercing = def.piercing;
    b.hitIds.length = 0;
    b.color = bulletColor;
    b.width = def.tracerWidth;
    b.element = atkElement;
    b.splashRadius = rpgDef.splashRadius;
    b.chainCount = rpgDef.chainCount;
    b.slowSeconds = rpgDef.slowSeconds;
    b.poisonDps = rpgDef.poisonDps;
    b.gravityPull = rpgDef.gravityPull;
    sim.bullets.push(b);
  }

  if (rpgDef.soundType !== 'bio' && rpgDef.soundType !== 'magic' && rpgDef.soundType !== 'bow') {
    if (sim.shells.length >= MAX_SHELLS) {
      swapRelease(sim.shells, 0, shellPool, MAX_SHELLS);
    }
    const ejAng = baseAng + Math.PI * 0.55;
    const sh = shellPool.pop() ?? {wx: 0, wy: 0, vx: 0, vy: 0, angle: 0, vAngle: 0, life: 0, maxLife: 2};
    sh.wx = p.wx;
    sh.wy = p.wy;
    sh.vx = Math.cos(ejAng) * (1.2 + Math.random() * 0.6);
    sh.vy = Math.sin(ejAng) * (1.2 + Math.random() * 0.6);
    sh.angle = Math.random() * Math.PI * 2;
    sh.vAngle = (Math.random() - 0.5) * 14;
    sh.life = 2.0;
    sh.maxLife = 2.0;
    sim.shells.push(sh);
  }

  if (rpgDef.category !== 'bow') {
    emitSoundRipple(
      sim,
      p.wx,
      p.wy,
      rpgDef.category === 'shotgun' ? 9.5 : rpgDef.category === 'magic' ? 6.5 : 7.5,
      bulletColor + '66',
    );
  }

  addShake(sim, rpgDef.category === 'shotgun' ? 5.8 : rpgDef.category === 'heavy' ? 3.5 : 2.6, 0.08);
  if (rpgDef.soundType === 'bio' || rpgDef.soundType === 'magic') {
    gameAudio.playArcadeLaser();
  } else if (rpgDef.soundType === 'shotgun' || rpgDef.soundType === 'heavy') {
    gameAudio.playChiptuneExplosion();
  } else if (rpgDef.soundType === 'bow') {
    gameAudio.playHoverMicroTone();
  } else {
    gameAudio.playGunshotBlast();
  }
  void cbs;
}

function getNearbyPrompt(sim: WorldSim): InteractPrompt | null {
  const p = sim.player;
  const maxR = getConfig('interactRadiusTiles');
  void MERCHANT_NPCS;

  // 1. Specialized Merchants & Blacksmith
  for (let i = 0; i < MERCHANT_NPCS.length; i++) {
    const m = MERCHANT_NPCS[i];
    if (Math.hypot(m.wx - p.wx, m.wy - p.wy) <= maxR + 0.35) {
      return {
        kind: 'merchant',
        merchantId: m.id,
        id: `merch_${m.id}`,
        districtId: m.districtId,
        label: `Shop: ${m.name}`,
        sublabel: `${m.role} · Buy / Upgrade / Sell`,
        canActivate: true,
      };
    }
  }

  // 2. Anime Story NPCs
  for (let i = 0; i < ANIME_NPCS.length; i++) {
    const npc = ANIME_NPCS[i];
    if (Math.hypot(npc.wx - p.wx, npc.wy - p.wy) <= maxR + 0.35) {
      const done = p.talkedNpcIds.includes(npc.id);
      return {
        kind: 'npc',
        npcId: npc.id,
        id: `npc_${npc.id}`,
        districtId: npc.districtId,
        label: `Talk to ${npc.name}`,
        sublabel: done ? npc.role : `${npc.role} · Quest Ready [!]`,
        canActivate: true,
      };
    }
  }

  // 2. Rescuable survivors
  for (let i = 0; i < sim.map.survivors.length; i++) {
    const sv = sim.map.survivors[i];
    if (sv.rescued) continue;
    if (Math.hypot(sv.wx - p.wx, sv.wy - p.wy) <= maxR) {
      return {
        kind: 'survivor',
        id: sv.id,
        districtId: sv.districtId,
        label: `Rescue ${sv.name}`,
        sublabel: '+XP · +Scrap · Safe House Pop',
        canActivate: true,
      };
    }
  }

  // 3. Hidden Bunkers
  for (let i = 0; i < sim.map.bunkers.length; i++) {
    const bk = sim.map.bunkers[i];
    if (bk.looted) continue;
    if (Math.hypot(bk.wx - p.wx, bk.wy - p.wy) <= maxR + 0.25) {
      bk.discovered = true;
      return {
        kind: 'bunker',
        id: bk.id,
        districtId: bk.districtId,
        label: `Open ${bk.name}`,
        sublabel: 'Rare Weapon · Intel · Supplies',
        canActivate: true,
      };
    }
  }

  // 4. Safe Houses
  for (let i = 0; i < sim.map.safeHouses.length; i++) {
    const sh = sim.map.safeHouses[i];
    if (Math.hypot(sh.doorWx - p.wx, sh.doorWy - p.wy) <= maxR + 0.4) {
      const dist = sim.districts[sh.districtId];
      if (!dist) continue;
      if (!sh.claimed) {
        const ready = dist.infection <= 45 || dist.status === 'liberated' || sh.districtId === 1;
        return {
          kind: 'safehouse',
          id: `sh_${sh.districtId}`,
          districtId: sh.districtId,
          label: ready ? `Claim ${sh.name}` : `${sh.name} (${Math.round(dist.infection)}%)`,
          sublabel: ready ? 'Heal · Save · Stash & Upgrades' : 'Clear zombies to ≤45% infection',
          canActivate: ready,
        };
      }
      return {
        kind: 'safehouse',
        id: `sh_${sh.districtId}`,
        districtId: sh.districtId,
        label: `Enter ${sh.name}`,
        sublabel: 'Heal · Save · Stash & Upgrades',
        canActivate: true,
      };
    }
  }

  return null;
}

export function applyDialogueChoice(
  sim: WorldSim,
  npcId: AnimeNpcId,
  choiceIndex: 0 | 1,
  onScoreChange: (score: number) => void,
): void {
  const npc = ANIME_NPCS.find((n) => n.id === npcId);
  if (!npc) return;
  const choice = npc.choices[choiceIndex];
  const p = sim.player;
  const alreadyTalked = p.talkedNpcIds.includes(npc.id);

  if (!alreadyTalked) {
    p.talkedNpcIds.push(npc.id);
    p.npcChoices[npc.id] = choice.id;
    const rw = choice.reward;
    if (rw.ammo) {
      const slot = p.weapons[p.activeWeapon];
      const cap = WEAPONS[p.activeWeapon].maxReserve + p.upgrades.ammoCap * 24;
      slot.reserve = Math.min(cap, slot.reserve + rw.ammo);
    }
    if (rw.medkits) p.medkits += rw.medkits;
    if (rw.scrap) p.scrap += rw.scrap;
    if (rw.armor) p.armor = Math.min(p.maxArmor, p.armor + rw.armor);
    if (rw.bioHerbs) p.bioHerbs += rw.bioHerbs;
    if (rw.bioCores) p.bioCores += rw.bioCores;
    if (rw.pulseCharges) p.pulseCharges += rw.pulseCharges;
    if (rw.xp) awardXp(sim, rw.xp);
    if (rw.score) {
      sim.score += rw.score;
      onScoreChange(sim.score);
    }
    if (rw.unlockWeapon) {
      const def = WEAPONS[rw.unlockWeapon];
      p.weapons[rw.unlockWeapon].unlocked = true;
      p.weapons[rw.unlockWeapon].mag = def.magSize;
      p.weapons[rw.unlockWeapon].reserve = Math.max(p.weapons[rw.unlockWeapon].reserve, def.magSize * 2);
      p.activeWeapon = rw.unlockWeapon;
    }
    if (rw.docId && !p.docsCollected.includes(rw.docId)) {
      p.docsCollected.push(rw.docId);
    }
    if (rw.bossWeaknessBonus) p.bossWeaknessBonus = true;
    if (rw.medbayDiscount) p.medbayDiscount = true;
    if (rw.ammoDiscount) p.ammoDiscount = true;
    if (rw.completeQuestId && !p.completedQuestIds.includes(rw.completeQuestId)) {
      p.completedQuestIds.push(rw.completeQuestId);
    }
    if (rw.storyStageAdvanceTo !== undefined && rw.storyStageAdvanceTo > p.storyStage) {
      p.storyStage = rw.storyStageAdvanceTo;
    }
    showBanner(sim, rw.banner, npc.accentColor, 4.0);
    nocturneAudio.playDialogueChime();
    gameAudio.playPowerupChime();
    saveGameToStorage(sim);
  }

  sim.activeDialogue = {
    npcId,
    stage: 'replied',
    replyText: choice.replyLine,
    rewardBanner: alreadyTalked ? undefined : choice.reward.banner,
  };
}

export function craftItem(sim: WorldSim, recipeId: CraftRecipeId): boolean {
  const recipe = CRAFT_RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return false;
  const p = sim.player;
  const scrapCost =
    recipeId === 'ammo' && (p.ammoDiscount || p.safeHouseUpgrades.workshop)
      ? Math.max(8, Math.round(recipe.scrapCost * 0.65))
      : recipeId === 'medkit' && p.medbayDiscount
        ? Math.max(6, Math.round(recipe.scrapCost * 0.65))
        : recipe.scrapCost;
  if (p.scrap < scrapCost || p.bioHerbs < recipe.herbsCost || p.bioCores < recipe.coresCost) {
    gameAudio.playErrorBuzz();
    return false;
  }
  p.scrap -= scrapCost;
  p.bioHerbs -= recipe.herbsCost;
  p.bioCores -= recipe.coresCost;

  if (recipeId === 'ammo') {
    const slot = p.weapons[p.activeWeapon];
    const cap = WEAPONS[p.activeWeapon].maxReserve + p.upgrades.ammoCap * 24;
    slot.reserve = Math.min(cap, slot.reserve + 28);
    spawnText(sim, p.wx, p.wy, 48, '+28 AMMO', THEME.ammoGold);
  } else if (recipeId === 'medkit') {
    p.medkits += 1;
    spawnText(sim, p.wx, p.wy, 48, '+1 MEDKIT', THEME.medkitMint);
  } else if (recipeId === 'armor') {
    p.armor = Math.min(p.maxArmor, p.armor + 50);
    spawnText(sim, p.wx, p.wy, 48, '+50 ARMOR', THEME.bioCyan);
  } else if (recipeId === 'pulse') {
    p.pulseCharges += 1;
    spawnText(sim, p.wx, p.wy, 48, '+1 PULSE', '#c084fc');
  }
  gameAudio.playConfirmSelect();
  saveGameToStorage(sim);
  return true;
}

export function buySafeHouseUpgrade(sim: WorldSim, key: SafeHouseUpgradeKey): boolean {
  const def = SAFE_HOUSE_UPGRADES.find((u) => u.key === key);
  if (!def) return false;
  const p = sim.player;
  if (p.safeHouseUpgrades[key]) return false;
  if (p.scrap < def.scrapCost || p.bioCores < def.coresCost) {
    gameAudio.playErrorBuzz();
    return false;
  }
  p.scrap -= def.scrapCost;
  p.bioCores -= def.coresCost;
  p.safeHouseUpgrades[key] = true;
  if (key === 'turret') {
    syncTurrets(sim);
  }
  showBanner(sim, `BUILT: ${def.name.toUpperCase()}!`, def.accent, 3.6);
  gameAudio.playLevelUpStinger();
  saveGameToStorage(sim);
  return true;
}

function handleInteract(
  sim: WorldSim,
  prompt: InteractPrompt,
  cbs: UpdateCallbacks,
): void {
  const p = sim.player;
  if (!prompt.canActivate) {
    gameAudio.playErrorBuzz();
    showBanner(sim, 'CLEAR DISTRICT TO ≤45% INFECTION FIRST', THEME.hazardRed, 2.4);
    return;
  }

  if (prompt.kind === 'merchant' && prompt.merchantId) {
    gameAudio.playConfirmSelect();
    cbs.onOpenMerchant?.(prompt.merchantId);
    return;
  }

  if (prompt.kind === 'npc' && prompt.npcId) {
    sim.activeDialogue = {npcId: prompt.npcId, stage: 'intro'};
    nocturneAudio.playDialogueChime();
    cbs.onDialogueChange?.(true);
    return;
  }

  if (prompt.kind === 'survivor') {
    const sv = sim.map.survivors.find((s) => s.id === prompt.id);
    if (!sv || sv.rescued) return;
    sv.rescued = true;
    sv.wx = sv.homeWx;
    sv.wy = sv.homeWy;
    const dist = sim.districts[sv.districtId];
    if (dist) dist.survivorsRescued += 1;
    p.scrap += 30;
    sim.score += 350;
    cbs.onScoreChange(sim.score);
    awardXp(sim, 65);
    spawnParticles(sim, p.wx, p.wy, 22, 12, THEME.extractGreen, 2, 5, 2.2, 0.5);
    showBanner(sim, `RESCUED ${sv.name.toUpperCase()}! +350 PTS`, THEME.extractGreen, 3.0);
    gameAudio.playConfirmSelect();
    saveGameToStorage(sim);
    return;
  }

  if (prompt.kind === 'bunker') {
    const bk = sim.map.bunkers.find((b) => b.id === prompt.id);
    if (!bk || bk.looted) return;
    bk.looted = true;
    bk.discovered = true;
    const dist = sim.districts[bk.districtId];
    if (dist) dist.bunkerLooted = true;
    p.medkits += 1;
    p.scrap += 55;
    p.bioCores += 1;
    sim.score += 500;
    cbs.onScoreChange(sim.score);
    awardXp(sim, 90);

    let msg = `LOOTED ${bk.name.toUpperCase()}`;
    if (bk.rewardWeapon) {
      const slot = p.weapons[bk.rewardWeapon];
      const wDef = WEAPONS[bk.rewardWeapon];
      if (!slot.unlocked) {
        slot.unlocked = true;
        slot.mag = wDef.magSize;
        slot.reserve = wDef.magSize * 2;
        p.activeWeapon = bk.rewardWeapon;
        msg += ` · ${wDef.shortName}!`;
      } else {
        slot.reserve = Math.min(wDef.maxReserve + p.upgrades.ammoCap * 24, slot.reserve + wDef.magSize * 2);
      }
    }
    if (bk.docId && !p.docsCollected.includes(bk.docId)) {
      p.docsCollected.push(bk.docId);
      if (dist) dist.docCollected = true;
      const doc = CLASSIFIED_DOCS.find((d) => d.id === bk.docId);
      if (doc) msg += ` · INTEL: ${doc.code}`;
    }

    spawnParticles(sim, bk.wx, bk.wy, 20, 14, THEME.ammoGold, 3, 6, 2.5, 0.55);
    showBanner(sim, msg, THEME.ammoGold, 4.0);
    gameAudio.playPowerupChime();
    saveGameToStorage(sim);
    return;
  }

  if (prompt.kind === 'safehouse') {
    const sh = sim.map.safeHouses.find((s) => s.districtId === prompt.districtId);
    if (!sh) return;
    const dist = sim.districts[sh.districtId];
    const newlyClaimed = !sh.claimed;
    sh.claimed = true;
    if (dist) dist.safeHouseClaimed = true;
    p.hp = p.maxHp;
    p.stamina = p.maxStamina;
    syncTurrets(sim);
    if (newlyClaimed) {
      sim.score += 400;
      cbs.onScoreChange(sim.score);
      awardXp(sim, 80);
      showBanner(sim, `SAFE HOUSE CLAIMED: ${sh.name.toUpperCase()}`, THEME.extractGreen, 3.2);
      gameAudio.playVictoryFanfare();
    } else {
      spawnText(sim, p.wx, p.wy, 54, 'HEALED & SAVED', THEME.extractGreen);
      gameAudio.playConfirmSelect();
    }
    saveGameToStorage(sim);
    cbs.onOpenStash();
  }
}

function handleZombieDefeat(
  sim: WorldSim,
  z: Zombie,
  cbs: UpdateCallbacks,
): void {
  z.active = false;
  sim.kills += 1;
  sim.score += z.points;
  cbs.onScoreChange(sim.score);
  awardXp(sim, z.xpValue);

  // Codex auto-discovery & real kill tracking (1,500 Roster + 8,000 Monster Bestiary!)
  if (z.blueprintId) {
    if (!sim.player.discoveredCharacterIds.includes(z.blueprintId)) {
      sim.player.discoveredCharacterIds.push(z.blueprintId);
    }
    const ep = sim.player.characterProgress[z.blueprintId] ?? {level: 1, xp: 0, kills: 0};
    ep.kills += 1;
    sim.player.characterProgress[z.blueprintId] = ep;
  }
  if (z.monsterId) {
    const mBp = getMonsterById(z.monsterId);
    if (!sim.player.discoveredMonsterIds.includes(z.monsterId)) {
      sim.player.discoveredMonsterIds.push(z.monsterId);
    }
    sim.player.monsterKills[z.monsterId] = (sim.player.monsterKills[z.monsterId] ?? 0) + 1;
    if (mBp) {
      sim.player.categoryKills[mBp.category] = (sim.player.categoryKills[mBp.category] ?? 0) + 1;
      sim.player.coins += mBp.coinDrop;
      spawnText(sim, z.wx, z.wy, 54, `+${mBp.coinDrop}G`, THEME.ammoGold);
    }
  } else {
    sim.player.coins += z.isBoss ? 150 : 8;
  }
  if (z.isBoss) {
    sim.player.bossesKilled += 1;
  }
  const activeId = sim.player.selectedSurvivorId;
  const sp = sim.player.characterProgress[activeId] ?? {level: 1, xp: 0, kills: 0};
  sp.kills += 1;
  sp.xp += z.xpValue;
  sim.player.characterProgress[activeId] = sp;

  const dist = sim.districts[z.districtId];
  if (dist) {
    dist.kills += 1;
    if (z.isBoss) {
      dist.bossDefeated = true;
      dist.infection = 0;
      dist.status = 'liberated';
      sim.score += 2500;
      sim.player.bioCores += 4;
      sim.player.scrap += 120;
      cbs.onScoreChange(sim.score);
      if (!sim.player.weapons.bio_pulse.unlocked) {
        sim.pickups.push({
          id: sim.nextId++,
          kind: 'weapon',
          districtId: z.districtId,
          wx: z.wx,
          wy: z.wy,
          amount: 1,
          phase: 0,
          weaponId: 'bio_pulse',
          label: 'X-9 BIO-PULSE',
        });
      }
      showBanner(sim, 'APEX BIO-COLOSSUS DEFEATED! BIO-LAB LIBERATED', THEME.bioCyan, 5.0);
      gameAudio.playVictoryFanfare();
      saveGameToStorage(sim);
    } else if (dist.status !== 'liberated') {
      const pct = Math.max(0, Math.round(100 * (1 - dist.kills / dist.killsTarget)));
      dist.infection = Math.min(dist.infection, pct);
      if (dist.infection <= 0 || dist.kills >= dist.killsTarget) {
        dist.infection = 0;
        dist.status = 'liberated';
        sim.score += 800;
        cbs.onScoreChange(sim.score);
        awardXp(sim, 120);
        sim.player.scrap += 45;
        showBanner(sim, `${dist.name.toUpperCase()} LIBERATED! +800 PTS`, THEME.extractGreen, 4.2);
        gameAudio.playLevelUpStinger();
        saveGameToStorage(sim);
      }
    }
  }

  // Dramatic anime-horror splatter / ash-ember burst
  const burstCol =
    z.kind === 'hunter'
      ? '#22d3ee'
      : z.kind === 'mutant' || z.isBoss
        ? '#a855f7'
        : '#e11d48';
  spawnParticles(sim, z.wx, z.wy, 18, z.isBoss ? 26 : 11, burstCol, 2, 5.5, 2.8, 0.5);
  spawnParticles(sim, z.wx, z.wy, 22, 6, '#f8fafc', 1.5, 3, 2.1, 0.35);
  sim.decals.push({
    wx: z.wx,
    wy: z.wy,
    radius: z.isBoss ? 0.9 : 0.45,
    color:
      z.kind === 'hunter'
        ? 'rgba(14,116,144,0.48)'
        : z.kind === 'mutant' || z.isBoss
          ? 'rgba(107,33,168,0.52)'
          : 'rgba(127,29,29,0.52)',
    alpha: 0.52,
  });
  if (sim.decals.length > 52) sim.decals.shift();

  spawnText(sim, z.wx, z.wy, 40, `+${z.points}`, THEME.ammoGold);
  if (z.isBoss) {
    addShake(sim, 12, 0.4);
    nocturneAudio.playBarrelExplosion();
  } else {
    gameAudio.playMeleePunch();
  }

  // Loot drops (Coins, Elemental Shards, Bio-Cores, Supplies)
  if (z.isBoss || z.kind === 'hunter' || z.kind === 'monster') {
    if (z.isBoss || Math.random() < 0.38) {
      sim.pickups.push({
        id: sim.nextId++,
        kind: 'shard',
        districtId: z.districtId,
        wx: z.wx + (Math.random() - 0.5) * 0.4,
        wy: z.wy + (Math.random() - 0.5) * 0.4,
        amount: z.isBoss ? 4 : 1,
        phase: Math.random() * Math.PI * 2,
      });
    }
    if (z.isBoss || z.kind === 'hunter') {
      sim.pickups.push({
        id: sim.nextId++,
        kind: 'core',
        districtId: z.districtId,
        wx: z.wx,
        wy: z.wy,
        amount: z.isBoss ? 3 : 1,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }
  if (Math.random() < getConfig('dropChance')) {
    const r = Math.random();
    const kind =
      r < 0.22 ? 'coin' : r < 0.38 ? 'medkit' : r < 0.62 ? 'ammo' : r < 0.78 ? 'scrap' : r < 0.9 ? 'herb' : 'armor';
    sim.pickups.push({
      id: sim.nextId++,
      kind,
      districtId: z.districtId,
      wx: z.wx,
      wy: z.wy,
      amount: kind === 'coin' ? 22 : kind === 'ammo' ? 20 : kind === 'scrap' ? 14 : kind === 'armor' ? 25 : 1,
      phase: Math.random() * Math.PI * 2,
    });
  }
}

export function updateTitleDemo(
  sim: WorldSim,
  dt: number,
  canvasW: number,
  canvasH: number,
): void {
  void canvasW;
  void canvasH;
  sim.globalTime += dt;
  const p = sim.player;
  p.aimScreenAngle = -0.35 + Math.sin(sim.globalTime * 0.55) * 0.85;
  p.walkAnim += dt * 1.9;
  sim.dayTime = 0.62 + Math.sin(sim.globalTime * 0.08) * 0.03;

  updateRibbons(sim, dt);
  enforceWorshipAnchors(sim);

  for (let i = 0; i < sim.zombiePool.length; i++) {
    const z = sim.zombiePool[i];
    if (!z.active) continue;
    z.walkAnim += dt * 2.1;
    z.facingScreenAngle = worldVecToScreenAngle(p.wx - z.wx, p.wy - z.wy);
  }

  sim.cameraZoom = approach(sim.cameraZoom, sim.targetCameraZoom, 10, dt);
  const target = worldToIso(
    p.wx - 0.5 + Math.cos(sim.globalTime * 0.22) * 0.75,
    p.wy - 0.4 + Math.sin(sim.globalTime * 0.18) * 0.55,
  );
  sim.camIsoX = approach(sim.camIsoX, target.sx, 2.2, dt);
  sim.camIsoY = approach(sim.camIsoY, target.sy - 40, 2.2, dt);

  updateParticlesAndRipples(sim, dt);
}

function updateParticlesAndRipples(sim: WorldSim, dt: number): void {
  // O(visible) spatial chunk lookup for nearby fire barrels / campfires!
  forEachNearbyProp(sim.map, sim.player.wx, sim.player.wy, 13, (pr) => {
    if (pr.destroyed) return;
    if (pr.kind !== 'fire_barrel' && pr.kind !== 'campfire') return;
    if (Math.hypot(pr.wx - sim.player.wx, pr.wy - sim.player.wy) > 13) return;
    if (Math.random() < dt * 5.2 && sim.particles.length < MAX_PARTICLES) {
      const pt =
        particlePool.pop() ??
        {wx: 0, wy: 0, wz: 0, vx: 0, vy: 0, vz: 0, size: 2.5, color: '#fb923c', alpha: 0.9, life: 0.7, maxLife: 0.7, drag: 1.5};
      pt.wx = pr.wx + (Math.random() - 0.5) * 0.25;
      pt.wy = pr.wy + (Math.random() - 0.5) * 0.25;
      pt.wz = pr.kind === 'fire_barrel' ? 20 : 8;
      pt.vx = (Math.random() - 0.5) * 0.35;
      pt.vy = (Math.random() - 0.5) * 0.35;
      pt.vz = 26 + Math.random() * 30;
      pt.size = 2.5;
      pt.color = Math.random() < 0.4 ? '#fb923c' : Math.random() < 0.7 ? '#fde047' : '#64748b';
      pt.alpha = 0.9;
      pt.life = 0.7;
      pt.maxLife = 0.7;
      pt.drag = 1.5;
      sim.particles.push(pt);
    }
  });

  // O(1) swap-remove + pool recycling (ZERO heap churn!)
  const pArr = sim.particles;
  for (let i = pArr.length - 1; i >= 0; i--) {
    const pt = pArr[i];
    pt.wx += pt.vx * dt;
    pt.wy += pt.vy * dt;
    pt.wz += pt.vz * dt;
    const damp = Math.exp(-pt.drag * dt);
    pt.vx *= damp;
    pt.vy *= damp;
    pt.vz *= damp;
    pt.life -= dt;
    pt.alpha = Math.max(0, pt.life / Math.max(0.01, pt.maxLife));
    if (pt.life <= 0) swapRelease(pArr, i, particlePool, MAX_PARTICLES);
  }

  const rArr = sim.soundRipples;
  for (let i = rArr.length - 1; i >= 0; i--) {
    const r = rArr[i];
    r.radius += dt * 11;
    r.alpha = Math.max(0, 0.58 * (1 - r.radius / r.maxRadius));
    if (r.radius >= r.maxRadius) swapRelease(rArr, i, ripplePool, MAX_RIPPLES);
  }

  const aiArr = sim.afterimages;
  for (let i = aiArr.length - 1; i >= 0; i--) {
    aiArr[i].life -= dt;
    if (aiArr[i].life <= 0) swapRelease(aiArr, i, afterimagePool, MAX_AFTERIMAGES);
  }

  const saArr = sim.slashArcs;
  for (let i = saArr.length - 1; i >= 0; i--) {
    saArr[i].life -= dt;
    if (saArr[i].life <= 0) swapRelease(saArr, i, slashArcPool, MAX_SLASH_ARCS);
  }

  const swArr = sim.shockwaves;
  for (let i = swArr.length - 1; i >= 0; i--) {
    const sw = swArr[i];
    sw.life -= dt;
    sw.radius = sw.maxRadius * (1 - sw.life / sw.maxLife);
    if (sw.life <= 0) swapRelease(swArr, i, shockwavePool, MAX_SHOCKWAVES);
  }
}

export function updateWorldSim(
  sim: WorldSim,
  dt: number,
  ctrl: UpdateControls,
  cbs: UpdateCallbacks,
): void {
  const perfOn = perfMonitor.enabled;
  const updateT0 = perfOn ? performance.now() : 0;
  sim.globalTime += dt;
  aiFrameCounter = (aiFrameCounter + 1) & 0x3fffffff;
  const aiParity = aiFrameCounter & 1;

  if (sim.hitStopTimer > 0) {
    sim.hitStopTimer = Math.max(0, sim.hitStopTimer - dt);
    if (perfOn) perfMonitor.recordUpdateMs(performance.now() - updateT0);
    return;
  }

  const p = sim.player;
  const {input, touch, shiftHeld, assistOn, canvasW, canvasH} = ctrl;
  sim.cameraZoom = approach(sim.cameraZoom, sim.targetCameraZoom, 10, dt);
  const zoom = getViewportZoom(canvasW, canvasH, sim.cameraZoom);

  // Rebuild O(1) spatial hash grid once per tick for all active zombies/monsters!
  rebuildZombieGrid(sim);
  // Ensure the 8 worshipping monsters stay strictly anchored & locked to 'worship'
  enforceWorshipAnchors(sim);

  // Sync dynamic rain & combat audio intensity
  const rainAmt = sim.weather === 'rain' ? 1.0 : sim.weather === 'fog' ? 0.25 : 0.08;
  nocturneAudio.setAtmosphere(rainAmt, 0.35 + sim.nearZombieDanger * 0.65);

  if (sim.shakeTime > 0) sim.shakeTime = Math.max(0, sim.shakeTime - dt);
  if (sim.hitMarkerTimer > 0) sim.hitMarkerTimer = Math.max(0, sim.hitMarkerTimer - dt);
  if (sim.emptyMagCooldown > 0) sim.emptyMagCooldown = Math.max(0, sim.emptyMagCooldown - dt);
  if (sim.bannerTimer > 0) {
    sim.bannerTimer = Math.max(0, sim.bannerTimer - dt);
    if (sim.bannerTimer === 0) sim.bannerText = '';
  }

  // Touch taps
  let touchReload = false;
  if ((touch.taps.reload ?? 0) > 0) {
    touch.taps.reload = 0;
    touchReload = true;
  }
  let touchInteract = false;
  if ((touch.taps.interact ?? 0) > 0) {
    touch.taps.interact = 0;
    touchInteract = true;
  }
  let touchDodge = false;
  if ((touch.taps.dodge ?? 0) > 0) {
    touch.taps.dodge = 0;
    touchDodge = true;
  }
  let touchMelee = false;
  if ((touch.taps.melee ?? 0) > 0) {
    touch.taps.melee = 0;
    touchMelee = true;
  }

  if (ctrl.switchWeaponId) {
    switchPlayerWeapon(sim, ctrl.switchWeaponId);
  } else if (ctrl.cycleWeaponEdge) {
    const unlocked = WEAPON_ORDER.filter((id) => p.weapons[id].unlocked && !p.weapons[id].stashed);
    if (unlocked.length > 1) {
      const idx = unlocked.indexOf(p.activeWeapon);
      switchPlayerWeapon(sim, unlocked[(idx + 1) % unlocked.length]);
    }
  }

  if (ctrl.healPressedEdge) consumeMedkit(sim);
  if (ctrl.pulsePressedEdge) triggerPulseCharge(sim, cbs);

  // Convert screen-relative input into isometric world movement
  let ix = (input.actions.right ? 1 : 0) - (input.actions.left ? 1 : 0);
  let iy = (input.actions.down ? 1 : 0) - (input.actions.up ? 1 : 0);
  let stickMag = 0;
  if (touch.stickActive) {
    const s = shapeStick(
      touch.stickX,
      touch.stickY,
      getConfig('touchDeadZone'),
      getConfig('touchSteerExpo'),
    );
    ix = s.x;
    iy = s.y;
    stickMag = Math.hypot(ix, iy);
  }
  const wMove = screenInputToWorldDir(ix, iy);
  const hasMove = wMove.mag > 0.04;
  const wantsFire = ctrl.fireKeyHeld || input.pointer.down || Boolean(touch.held.shoot);

  if (sim.launchTimer > 0) {
    sim.launchTimer = Math.max(0, sim.launchTimer - dt);
    if (sim.launchTimer < 0.7 && (hasMove || wantsFire)) sim.launchTimer = 0;
    updateRibbons(sim, dt);
    updateParticlesAndRipples(sim, dt);
    return;
  }

  sim.timeSurvived += dt;
  sim.dayTime = (sim.dayTime + dt / getConfig('dayCycleSeconds')) % 1;
  sim.weatherTimer -= dt;
  if (sim.weatherTimer <= 0) {
    const order: WeatherKind[] = ['clear', 'fog', 'rain', 'crimson'];
    sim.weather = order[(order.indexOf(sim.weather) + 1) % order.length];
    sim.weatherTimer = getConfig('weatherCycleSeconds');
  }

  sim.autoSaveTimer -= dt;
  if (sim.autoSaveTimer <= 0) {
    sim.autoSaveTimer = 15;
    saveGameToStorage(sim);
  }

  // Cooldowns
  if (p.fireTimer > 0) p.fireTimer = Math.max(0, p.fireTimer - dt);
  if (p.muzzleFlashTimer > 0) p.muzzleFlashTimer = Math.max(0, p.muzzleFlashTimer - dt);
  if (p.recoilOffset > 0) p.recoilOffset = Math.max(0, p.recoilOffset - dt * 40);
  if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  if (p.hurtFlashTimer > 0) p.hurtFlashTimer = Math.max(0, p.hurtFlashTimer - dt);
  if (p.flashlightFlicker > 0) p.flashlightFlicker = Math.max(0, p.flashlightFlicker - dt);
  if (p.soundEmitCooldown > 0) p.soundEmitCooldown = Math.max(0, p.soundEmitCooldown - dt);
  if (p.dodgeCooldown > 0) p.dodgeCooldown = Math.max(0, p.dodgeCooldown - dt);
  if (p.meleeTimer > 0) p.meleeTimer = Math.max(0, p.meleeTimer - dt);
  if (p.meleeCooldown > 0) p.meleeCooldown = Math.max(0, p.meleeCooldown - dt);
  p.skillCooldowns.z = Math.max(0, p.skillCooldowns.z - dt);
  p.skillCooldowns.x = Math.max(0, p.skillCooldowns.x - dt);
  p.skillCooldowns.b = Math.max(0, p.skillCooldowns.b - dt);

  // Active Companion Ally AI (follows player, fires elemental bolts, Medic heals!)
  if (sim.companion && p.activeCompanionId) {
    const tpl = getCompanionById(p.activeCompanionId);
    const co = sim.companion;
    if (tpl) {
      const targetX = p.wx - p.aimWx * 1.3 - 0.5;
      const targetY = p.wy - p.aimWy * 1.3 + 0.5;
      const cdx = targetX - co.wx;
      const cdy = targetY - co.wy;
      const cdist = Math.hypot(cdx, cdy);
      if (cdist > 0.65) {
        co.wx += (cdx / cdist) * Math.min(cdist, 4.4 * dt);
        co.wy += (cdy / cdist) * Math.min(cdist, 4.4 * dt);
        co.walkAnim += dt * 8;
        co.facingLeft = (cdx - cdy) < 0;
      }
      if (cdist > 10) {
        co.wx = p.wx - 1;
        co.wy = p.wy + 0.6;
      }
      if (co.beamTimer > 0) co.beamTimer = Math.max(0, co.beamTimer - dt);
      co.cooldown -= dt;
      if (co.cooldown <= 0) {
        let tgt: Zombie | null = null;
        let bestDSq = tpl.rangeTiles * tpl.rangeTiles;
        const tCount = zombieGrid.queryNearby(co.wx, co.wy, tpl.rangeTiles, targetQueryBuf);
        for (let ti = 0; ti < tCount; ti++) {
          const z = targetQueryBuf[ti];
          if (!z.active) continue;
          const dzx = z.wx - co.wx;
          const dzy = z.wy - co.wy;
          const dSq = dzx * dzx + dzy * dzy;
          if (dSq < bestDSq) { bestDSq = dSq; tgt = z; }
        }
        const coTarget = tgt as Zombie | null;
        if (coTarget) {
          co.cooldown = tpl.fireCooldown;
          co.beamTimer = 0.16;
          co.targetWx = coTarget.wx;
          co.targetWy = coTarget.wy;
          co.facingLeft = (coTarget.wx - co.wx - (coTarget.wy - co.wy)) < 0;
          applyElementalHitToEnemy(sim, coTarget, tpl.damage, tpl.element, cbs, {
            slowSec: tpl.element === 'lightning' ? 0.6 : 0,
          });
        }
      }
      if (tpl.role === 'medic') {
        co.healTimer -= dt;
        if (co.healTimer <= 0) {
          co.healTimer = 8;
          if (p.hp < p.maxHp) {
            p.hp = Math.min(p.maxHp, p.hp + 8);
            spawnText(sim, p.wx, p.wy, 54, '+8 ALLY', '#2dd4bf');
          }
        }
      }
    }
  }

  // Summoned Elemental Spirit Orbs (follow player & auto-fire for 25s!)
  for (let i = sim.spiritOrbs.length - 1; i >= 0; i--) {
    const orb = sim.spiritOrbs[i];
    orb.life -= dt;
    if (orb.life <= 0) {
      sim.spiritOrbs.splice(i, 1);
      continue;
    }
    orb.angle += dt * 2.6;
    orb.wx = p.wx + Math.cos(orb.angle) * 1.45;
    orb.wy = p.wy + Math.sin(orb.angle) * 1.45;
    if (orb.beamTimer > 0) orb.beamTimer = Math.max(0, orb.beamTimer - dt);
    orb.cooldown -= dt;
    if (orb.cooldown <= 0) {
      let tgt: Zombie | null = null;
      let bestDSq = 8.2 * 8.2;
      const oCount = zombieGrid.queryNearby(orb.wx, orb.wy, 8.2, targetQueryBuf);
      for (let oi = 0; oi < oCount; oi++) {
        const z = targetQueryBuf[oi];
        if (!z.active) continue;
        const dzx = z.wx - orb.wx;
        const dzy = z.wy - orb.wy;
        const dSq = dzx * dzx + dzy * dzy;
        if (dSq < bestDSq) { bestDSq = dSq; tgt = z; }
      }
      const orbTarget = tgt as Zombie | null;
      if (orbTarget) {
        orb.cooldown = 0.65;
        orb.beamTimer = 0.18;
        orb.targetWx = orbTarget.wx;
        orb.targetWy = orbTarget.wy;
        applyElementalHitToEnemy(sim, orbTarget, 30, orb.element, cbs, {chainCount: 1});
      }
    }
  }

  if (ctrl.reloadPressedEdge || touchReload) triggerReload(sim);
  if (p.reloadTimer > 0) {
    p.reloadTimer = Math.max(0, p.reloadTimer - dt);
    if (p.reloadTimer === 0) {
      const def = WEAPONS[p.activeWeapon];
      const slot = p.weapons[p.activeWeapon];
      const need = Math.max(0, def.magSize - slot.mag);
      const load = Math.min(need, slot.reserve);
      slot.mag += load;
      slot.reserve -= load;
      gameAudio.playCrispClick();
    }
  }

  // Dodge & Melee actions
  if (ctrl.dodgePressedEdge || touchDodge) triggerDodgeRoll(sim);
  if (ctrl.meleePressedEdge || touchMelee) triggerMeleeSlash(sim, cbs);

  // Sprint (auto-sprint on >84% analog stick deflection on touch!)
  const wantsSprint =
    (shiftHeld || (touch.usingTouch && stickMag > 0.84)) &&
    hasMove &&
    p.stamina > 0 &&
    p.dodgeTimer <= 0;
  if (wantsSprint) {
    p.sprinting = true;
    p.stamina = Math.max(0, p.stamina - getConfig('staminaDrainPerSec') * dt);
    p.staminaRegenTimer = getConfig('staminaRegenDelay');
    if (p.stamina <= 0.5) p.sprinting = false;
  } else {
    p.sprinting = false;
    if (p.staminaRegenTimer > 0) {
      p.staminaRegenTimer = Math.max(0, p.staminaRegenTimer - dt);
    } else {
      p.stamina = Math.min(p.maxStamina, p.stamina + getConfig('staminaRegenPerSec') * dt);
    }
  }

  // Player Movement: grounded ~28% slower speed, controlled inertia, counter-steer boost & exact micro-clamp
  const activePerks = getActivePlayerPerkBonuses(sim);
  const baseTilesPerSec = (getConfig('playerWalkSpeed') / 54) * activePerks.speedMult;
  const microStopThreshold = 4 / 54; // < 4 units/s snaps cleanly to 0 for crisp idle transition
  const prevWx = p.wx;
  const prevWy = p.wy;

  if (p.dodgeTimer > 0) {
    p.dodgeTimer = Math.max(0, p.dodgeTimer - dt);
    p.vx = p.dodgeDirWx * baseTilesPerSec * 2.35;
    p.vy = p.dodgeDirWy * baseTilesPerSec * 2.35;
    pushAfterimage(sim, p.wx, p.wy, p.aimScreenAngle, 0.24);
  } else {
    const maxSpd = p.sprinting
      ? baseTilesPerSec * getConfig('playerSprintMultiplier')
      : baseTilesPerSec;
    const tvx = wMove.wx * maxSpd;
    const tvy = wMove.wy * maxSpd;
    let rate = hasMove ? getConfig('steerRate') : getConfig('steerReturnRate');

    // Tighter counter-steer turnaround boost when reversing or cutting sharply
    if (hasMove) {
      const curMag = Math.hypot(p.vx, p.vy);
      if (curMag > 0.2) {
        const dot = (p.vx * wMove.wx + p.vy * wMove.wy) / (curMag * Math.max(0.001, wMove.mag));
        if (dot < 0.25) {
          rate *= getConfig('counterSteerBoost');
        }
      }
    }

    p.vx = approach(p.vx, tvx, rate, dt);
    p.vy = approach(p.vy, tvy, rate, dt);

    if (!hasMove && Math.hypot(p.vx, p.vy) < microStopThreshold) {
      p.vx = 0;
      p.vy = 0;
    }
  }

  p.wx += p.vx * dt;
  p.wy += p.vy * dt;
  resolveWorldCollisions(p, sim.map);

  // Compute ACTUAL resolved speed after collision sliding!
  const actualVx = (p.wx - prevWx) / Math.max(0.0001, dt);
  const actualVy = (p.wy - prevWy) / Math.max(0.0001, dt);
  const actualSpd = Math.hypot(actualVx, actualVy);

  // Damp velocity along blocked collision axes so pressing into a wall never stores fake momentum
  if (p.dodgeTimer <= 0) {
    const plannedSpd = Math.hypot(p.vx, p.vy);
    if (plannedSpd > 0.1 && actualSpd < plannedSpd * 0.85) {
      p.vx = actualVx;
      p.vy = actualVy;
    }
  }

  p.actualSpeed = actualSpd < microStopThreshold ? 0 : actualSpd;
  p.actualSpeedRatio = Math.min(1.85, p.actualSpeed / Math.max(0.05, baseTilesPerSec));

  // Drive hair/scarf ribbon sway strictly from actual resolved ground velocity
  updateRibbons(sim, dt, actualVx, actualVy);

  // Drive walk/run/sprint animation phase strictly from actual resolved speed after collision sliding!
  if (p.actualSpeedRatio > 0.08) {
    p.walkAnim += dt * p.actualSpeedRatio * 8.6;
    p.footstepTimer -= dt;
    if (p.footstepTimer <= 0 && p.dodgeTimer <= 0) {
      p.footstepTimer = p.actualSpeedRatio > 1.25 ? 0.27 : 0.39;
      if (p.sprinting && p.actualSpeedRatio > 1.15) {
        gameAudio.playFootstepStone();
        if (p.soundEmitCooldown <= 0) {
          p.soundEmitCooldown = 0.72;
          emitSoundRipple(sim, p.wx, p.wy, 4.6, 'rgba(148,163,184,0.32)');
        }
      }
    }
  } else {
    p.walkAnim += dt * 1.4;
  }

  // Safe House Passive Upgrades: Med Bay regen + Workshop ammo refill
  let nearClaimedSh = false;
  for (let i = 0; i < sim.map.safeHouses.length; i++) {
    const sh = sim.map.safeHouses[i];
    if (sh.claimed && Math.hypot(sh.doorWx - p.wx, sh.doorWy - p.wy) < 5.0) {
      nearClaimedSh = true;
      break;
    }
  }
  if (nearClaimedSh && p.safeHouseUpgrades.medbay && p.hp < p.maxHp) {
    p.hp = Math.min(p.maxHp, p.hp + 9 * dt);
  }
  if (nearClaimedSh && p.safeHouseUpgrades.workshop) {
    sim.workshopRefillTimer -= dt;
    if (sim.workshopRefillTimer <= 0) {
      sim.workshopRefillTimer = 20;
      const slot = p.weapons[p.activeWeapon];
      const cap = WEAPONS[p.activeWeapon].maxReserve + p.upgrades.ammoCap * 24;
      if (slot.reserve < cap) {
        slot.reserve = Math.min(cap, slot.reserve + 10);
        spawnText(sim, p.wx, p.wy, 46, '+10 WORKSHOP', THEME.bioCyan);
      }
    }
  }

  // Active District transitions & Boss spawn
  const newDistId = getDistrictIdAt(p.wx, p.wy);
  if (newDistId !== sim.activeDistrictId) {
    sim.activeDistrictId = newDistId;
    const dist = sim.districts[newDistId];
    if (dist) {
      showBanner(
        sim,
        `${dist.name.toUpperCase()} · ${dist.status.toUpperCase()}`,
        dist.status === 'liberated'
          ? THEME.extractGreen
          : dist.status === 'raid'
            ? THEME.hazardAmber
            : dist.accentColor,
        2.6,
      );
      if (dist.type === 'lab' && !dist.bossSpawned && !dist.bossDefeated) {
        dist.bossSpawned = true;
        const bossM = pickBossMonster(dist.id, 999);
        activateMonsterFromPool(sim, bossM, sim.map.bossSpawn.wx, sim.map.bossSpawn.wy, dist.id);
        showBanner(sim, `TITAN DETECTED: ${bossM.name.toUpperCase()}`, ELEMENT_COLORS[bossM.element], 4.8);
        addShake(sim, 9, 0.45);
        nocturneAudio.playZombieGroan(true);
      }
    }
  }

  // Aiming (O(1) spatial hash auto-aim with reusable query buffer!)
  if (touch.usingTouch) {
    let best: Zombie | null = null;
    let bestScore = Infinity;
    const aCount = zombieGrid.queryNearby(p.wx, p.wy, 8.8, targetQueryBuf);
    for (let ai = 0; ai < aCount; ai++) {
      const z = targetQueryBuf[ai];
      if (!z.active) continue;
      const dzx = z.wx - p.wx;
      const dzy = z.wy - p.wy;
      const dSq = dzx * dzx + dzy * dzy;
      if (dSq > 77.44) continue;
      const d = Math.sqrt(dSq);
      const sAng = worldVecToScreenAngle(dzx, dzy);
      const diff = Math.abs(normalizeAngle(sAng - p.aimScreenAngle));
      const sc = d + diff * 2.2;
      if (sc < bestScore) {
        bestScore = sc;
        best = z;
      }
    }
    const aimBest = best as Zombie | null;
    if (aimBest && (wantsFire || Math.hypot(aimBest.wx - p.wx, aimBest.wy - p.wy) < 5.5)) {
      const dx = aimBest.wx - p.wx;
      const dy = aimBest.wy - p.wy;
      const dl = Math.hypot(dx, dy) || 1;
      p.aimWx = dx / dl;
      p.aimWy = dy / dl;
      p.aimScreenAngle = lerpAngle(p.aimScreenAngle, worldVecToScreenAngle(dx, dy), 1 - Math.exp(-15 * dt));
    } else if (hasMove) {
      p.aimWx = wMove.wx / wMove.mag;
      p.aimWy = wMove.wy / wMove.mag;
      p.aimScreenAngle = lerpAngle(
        p.aimScreenAngle,
        worldVecToScreenAngle(p.aimWx, p.aimWy),
        1 - Math.exp(-11 * dt),
      );
    }
  } else {
    const isoMouseX = (input.pointer.x - canvasW * 0.5) / zoom + sim.camIsoX;
    const isoMouseY = (input.pointer.y - canvasH * 0.5) / zoom + sim.camIsoY;
    const wm = isoToWorld(isoMouseX, isoMouseY);
    let dx = wm.wx - p.wx;
    let dy = wm.wy - p.wy;
    const dl = Math.hypot(dx, dy);
    if (dl > 0.05) {
      dx /= dl;
      dy /= dl;
      if (assistOn) {
        const cone = (getConfig('aimAssistDegrees') * Math.PI) / 180;
        let bestDiff = cone;
        const aimAng = Math.atan2(dy, dx);
        const asCount = zombieGrid.queryNearby(p.wx, p.wy, 9.5, targetQueryBuf);
        for (let ai = 0; ai < asCount; ai++) {
          const z = targetQueryBuf[ai];
          if (!z.active) continue;
          const dzx = z.wx - p.wx;
          const dzy = z.wy - p.wy;
          if (dzx * dzx + dzy * dzy > 90.25) continue;
          const za = Math.atan2(dzy, dzx);
          const diff = normalizeAngle(za - aimAng);
          if (Math.abs(diff) < Math.abs(bestDiff)) {
            bestDiff = diff;
            dx = Math.cos(za);
            dy = Math.sin(za);
          }
        }
      }
      p.aimWx = dx;
      p.aimWy = dy;
      p.aimScreenAngle = worldVecToScreenAngle(dx, dy);
    }
  }
  p.facingDir = getDir8FromAngle(p.aimScreenAngle);

  if (wantsFire) fireActiveWeapon(sim, cbs);

  sim.activePrompt = getNearbyPrompt(sim);
  if ((ctrl.interactPressedEdge || touchInteract) && sim.activePrompt) {
    handleInteract(sim, sim.activePrompt, cbs);
  }

  // Deployed Safe House Auto-Turrets
  for (let i = 0; i < sim.turrets.length; i++) {
    const tu = sim.turrets[i];
    if (tu.beamTimer > 0) tu.beamTimer = Math.max(0, tu.beamTimer - dt);
    tu.cooldown -= dt;
    let target: Zombie | null = null;
    let bestDSq = 7.4 * 7.4;
    const tuCount = zombieGrid.queryNearby(tu.wx, tu.wy, 7.4, targetQueryBuf);
    for (let ti = 0; ti < tuCount; ti++) {
      const z = targetQueryBuf[ti];
      if (!z.active) continue;
      const dzx = z.wx - tu.wx;
      const dzy = z.wy - tu.wy;
      const dSq = dzx * dzx + dzy * dzy;
      if (dSq < bestDSq) {
        bestDSq = dSq;
        target = z;
      }
    }
    const tuTarget = target as Zombie | null;
    if (tuTarget) {
      tu.angle = worldVecToScreenAngle(tuTarget.wx - tu.wx, tuTarget.wy - tu.wy);
      if (tu.cooldown <= 0) {
        tu.cooldown = 0.52;
        tu.beamTimer = 0.14;
        tu.targetWx = tuTarget.wx;
        tu.targetWy = tuTarget.wy;
        tuTarget.hp -= 20;
        tuTarget.hitFlashTimer = 0.08;
        spawnParticles(sim, tuTarget.wx, tuTarget.wy, 20, 3, THEME.hazardRed, 2, 3, 1.5, 0.2);
        nocturneAudio.playTurretZap();
        if (tuTarget.hp <= 0) handleZombieDefeat(sim, tuTarget, cbs);
      }
    }
  }

  // Update Bullets (checks buildings, destructible crates/drums, and zombies!)
  for (let i = sim.bullets.length - 1; i >= 0; i--) {
    const b = sim.bullets[i];
    b.prevWx = b.wx;
    b.prevWy = b.wy;
    b.wx += b.vx * dt;
    b.wy += b.vy * dt;
    b.traveled += Math.hypot(b.vx * dt, b.vy * dt);

    let remove = b.traveled >= b.maxRange;
    if (!remove && pointBlockedByBuilding(b.wx, b.wy, sim.map)) {
      spawnParticles(sim, b.wx, b.wy, 18, 3, '#cbd5e1', 2, 3, 1.5, 0.2);
      remove = true;
    }
    if (!remove) {
      const hitProp = findHitProp(b.wx, b.wy, sim.map);
      if (hitProp) {
        if (hitProp.kind === 'crate' || hitProp.kind === 'fuel_drum') {
          damageDestructibleProp(sim, hitProp, b.damage, cbs);
        } else {
          spawnParticles(sim, b.wx, b.wy, 18, 3, '#cbd5e1', 2, 3, 1.5, 0.2);
        }
        remove = true;
      }
    }

    if (!remove) {
      const minBX = Math.min(b.prevWx, b.wx) - 0.9;
      const maxBX = Math.max(b.prevWx, b.wx) + 0.9;
      const minBY = Math.min(b.prevWy, b.wy) - 0.9;
      const maxBY = Math.max(b.prevWy, b.wy) + 0.9;
      const segX = b.wx - b.prevWx;
      const segY = b.wy - b.prevWy;
      const lSq = segX * segX + segY * segY;

      const bqCount = zombieGrid.queryInBounds(minBX, minBY, maxBX, maxBY, bulletQueryBuf);
      for (let bi = 0; bi < bqCount; bi++) {
        const z = bulletQueryBuf[bi];
        if (!z.active) continue;
        if (b.hitIds.includes(z.id)) continue;
        const t =
          lSq > 0.00001
            ? Math.max(0, Math.min(1, ((z.wx - b.prevWx) * segX + (z.wy - b.prevWy) * segY) / lSq))
            : 0;
        const cx = b.prevWx + segX * t;
        const cy = b.prevWy + segY * t;
        const hdx = z.wx - cx;
        const hdy = z.wy - cy;
        const hitR = z.radius + 0.16;
        if (hdx * hdx + hdy * hdy <= hitR * hitR) {
          b.hitIds.push(z.id);
          const bLen = Math.hypot(b.vx, b.vy) || 1;
          const atkElem = b.element ?? 'physical';
          applyElementalHitToEnemy(sim, z, b.damage, atkElem, cbs, {
            knockback: b.knockback,
            dirX: b.vx / bLen,
            dirY: b.vy / bLen,
            slowSec: b.slowSeconds,
            poisonDps: b.poisonDps,
            chainCount: b.chainCount,
          });

          if (b.splashRadius && b.splashRadius > 0) {
            pushShockwave(sim, cx, cy, 0.2, b.splashRadius, b.color, 0.34);
            const spRad = b.splashRadius;
            const spCount = zombieGrid.queryNearby(cx, cy, spRad + 0.85, splashQueryBuf);
            for (let si = 0; si < spCount; si++) {
              const o = splashQueryBuf[si];
              if (!o.active || o.id === z.id) continue;
              const od = Math.hypot(o.wx - cx, o.wy - cy);
              if (od <= spRad + o.radius) {
                if (b.gravityPull && od > 0.3) {
                  o.wx += ((cx - o.wx) / od) * 0.65;
                  o.wy += ((cy - o.wy) / od) * 0.65;
                  resolveWorldCollisions(o, sim.map);
                }
                applyElementalHitToEnemy(sim, o, Math.round(b.damage * 0.6), atkElem, cbs);
              }
            }
          }

          spawnParticles(sim, cx, cy, 20, 4, b.color, 2, 4, 1.8, 0.22);
          if (z.hp > 0 && z.kind === 'armored' && atkElem === 'physical') {
            gameAudio.playShieldBlock();
          } else if (z.hp > 0) {
            gameAudio.playMeleePunch();
          }

          if (!b.piercing) {
            remove = true;
            break;
          }
        }
      }
    }
    if (remove) swapRelease(sim.bullets, i, bulletPool, MAX_BULLETS);
  }

  // Active chunk culling & spawning (Nighttime Hunters spawn strongly at dusk/night!)
  const {phase} = formatDayClock(sim.dayTime);
  const isNightLike = phase === 'NIGHT' || phase === 'DUSK';
  const curDist = sim.districts[sim.activeDistrictId];
  let activeCount = 0;
  for (let i = 0; i < sim.zombiePool.length; i++) {
    const z = sim.zombiePool[i];
    if (!z.active) continue;
    if (!z.isBoss) {
      const cdx = z.wx - p.wx;
      const cdy = z.wy - p.wy;
      if (cdx * cdx + cdy * cdy > 784) {
        z.active = false;
        continue;
      }
    }
    activeCount++;
  }

  sim.spawnTimer -= dt;
  const maxActive = curDist?.status === 'liberated' ? 10 : getConfig('activeZombieCap');
  if (sim.spawnTimer <= 0 && activeCount < maxActive && curDist) {
    sim.spawnTimer =
      curDist.status === 'liberated'
        ? 4.6
        : Math.max(0.85, getConfig('baseSpawnInterval') * (assistOn ? 1.18 : 1.0));
    const ang = Math.random() * Math.PI * 2;
    const distTiles = 9 + Math.random() * 5.5;
    const swx = Math.max(2, Math.min(sim.map.cols - 2, p.wx + Math.cos(ang) * distTiles));
    const swy = Math.max(2, Math.min(sim.map.rows - 2, p.wy + Math.sin(ang) * distTiles));
    const dId = getDistrictIdAt(swx, swy);
    const dObj = sim.districts[dId];
    const roll = Math.random();
    if (roll < 0.46) {
      // Spawn habitat-matched non-human monster from the 8,000-species database!
      const mon = pickMonsterForDistrict(dId, sim.nextId + Math.floor(Math.random() * 8000));
      activateMonsterFromPool(sim, mon, swx, swy, dId);
    } else {
      let kind: ZombieKind = 'walker';
      if (isNightLike && roll < 0.68) {
        kind = 'hunter';
      } else if (dObj?.type === 'lab' || dObj?.type === 'forest') {
        if (roll < 0.68) kind = 'mutant';
        else if (roll < 0.84) kind = 'hunter';
        else kind = 'armored';
      } else if (dObj?.type === 'military' || dObj?.type === 'police') {
        if (roll < 0.72) kind = 'armored';
        else kind = 'runner';
      } else if (roll < 0.72) {
        kind = 'runner';
      } else if (roll < 0.86 && sim.timeSurvived > 25) {
        kind = 'armored';
      }
      activateZombieFromPool(sim, kind, swx, swy, dId);
    }
  }

  sim.raidCheckTimer -= dt;
  if (sim.raidCheckTimer <= 0) {
    sim.raidCheckTimer = 65;
    const libs = sim.districts.filter((d) => d.status === 'liberated' && d.type !== 'lab');
    if (libs.length > 0 && !sim.districts.some((d) => d.status === 'raid')) {
      const target = libs[Math.floor(Math.random() * libs.length)];
      target.status = 'raid';
      target.infection = 42;
      target.kills = Math.floor(target.killsTarget * 0.58);
      showBanner(sim, `RAID ALERT: ${target.name.toUpperCase()}!`, THEME.hazardAmber, 4.5);
    }
  }

  // Zombie AI loop (including Nighttime Hunter leap telegraph & Floodlight slow!)
  let closestDanger = 999;
  let engagedBoss: WorldSim['activeBoss'] = null;
  const aiFactor = assistOn ? 0.86 : 1.0;

  for (let i = 0; i < sim.zombiePool.length; i++) {
    const z = sim.zombiePool[i];
    if (!z.active) continue;
    if (z.hitFlashTimer > 0) z.hitFlashTimer = Math.max(0, z.hitFlashTimer - dt);
    if (z.attackCooldown > 0) z.attackCooldown = Math.max(0, z.attackCooldown - dt);
    if (z.attackLungeTimer > 0) z.attackLungeTimer = Math.max(0, z.attackLungeTimer - dt);
    if (z.slowTimer && z.slowTimer > 0) z.slowTimer = Math.max(0, z.slowTimer - dt);

    // Poison DoT tick
    if (z.poisonTimer && z.poisonTimer > 0) {
      z.poisonTimer = Math.max(0, z.poisonTimer - dt);
      z.hp -= (z.poisonDps ?? 10) * dt;
      if (z.hp <= 0) {
        handleZombieDefeat(sim, z, cbs);
        continue;
      }
    }

    const mBp = z.monsterId ? getMonsterById(z.monsterId) : undefined;
    // Regenerating monsters heal softly over time
    if (mBp && mBp.aiBehavior === 'regenerating' && z.hp < z.maxHp) {
      z.regenTimer = (z.regenTimer ?? 2.5) - dt;
      if (z.regenTimer <= 0) {
        z.regenTimer = 3.0;
        const heal = Math.round(z.maxHp * 0.06);
        z.hp = Math.min(z.maxHp, z.hp + heal);
        spawnText(sim, z.wx, z.wy, 36, `+${heal}`, '#4ade80');
      }
    }

    const dx = p.wx - z.wx;
    const dy = p.wy - z.wy;
    const distSq = dx * dx + dy * dy;
    const dist = Math.sqrt(distSq);
    if (dist < closestDanger) closestDanger = dist;

    // Stagger non-urgent background AI (outside ~260px combat range) across alternating frames!
    // Close/combat/boss enemies run FULL 60 Hz simulation, and ALL enemies integrate velocity smoothly every frame.
    const isUrgent = z.isBoss || distSq <= CLOSE_AI_DIST_SQ || z.aiState === 'attack';
    const runAiDecision = isUrgent || (i & 1) === aiParity;

    if (runAiDecision) {
      const decDt = isUrgent ? dt : dt * 2;

      // Explosive monsters telegraph red and burst!
      if (mBp && mBp.aiBehavior === 'explosive') {
        if ((z.explosiveTimer ?? 0) > 0) {
          z.explosiveTimer = (z.explosiveTimer ?? 0) - decDt;
          if (z.explosiveTimer <= 0) {
            triggerExplosion(sim, z.wx, z.wy, 2.5, 0, ELEMENT_COLORS[mBp.element], cbs);
            if (dist < 2.5) applyDamageToPlayer(sim, z.damage + 10, cbs, mBp.element);
            z.active = false;
            continue;
          }
        } else if (dist < 1.9 && z.hp < z.maxHp * 0.9) {
          z.explosiveTimer = 1.05;
        }
      }

      // Eerie ambient groan/screech when closing in
      if (dist < 4.5 && z.aiState === 'chase' && Math.random() < decDt * 0.25) {
        nocturneAudio.playZombieGroan(z.kind === 'hunter' || z.isBoss);
      }

      // Floodlight slow effect near claimed Safe Houses (squared distance check!)
      let lightSlow = 1.0;
      if (p.safeHouseUpgrades.lights) {
        for (let s = 0; s < sim.map.safeHouses.length; s++) {
          const sh = sim.map.safeHouses[s];
          if (!sh.claimed) continue;
          const sdx = sh.doorWx - z.wx;
          const sdy = sh.doorWy - z.wy;
          if (sdx * sdx + sdy * sdy < 31.36) {
            lightSlow = 0.62;
            break;
          }
        }
      }

      if (z.isBoss && dist < 14) {
        const bBp = z.blueprintId ? getCharacterById(z.blueprintId) : undefined;
        engagedBoss = {
          name: z.name ?? 'APEX BIO-COLOSSUS',
          hp: Math.ceil(z.hp),
          maxHp: z.maxHp,
          telegraph: z.slamTelegraphTimer > 0,
          rage: z.rageMode,
          blueprintId: z.blueprintId,
          monsterId: z.monsterId,
          category: mBp?.categoryLabel,
          element: mBp?.element ?? z.element,
          callsign: bBp?.callsign ?? mBp?.id,
          rarity: bBp?.rarity ?? mBp?.rarity,
        };
        z.slamCooldown -= dt;
        if (z.slamTelegraphTimer > 0) {
          z.slamTelegraphTimer -= dt;
          if (z.slamTelegraphTimer <= 0) {
            addShake(sim, 12, 0.35);
            nocturneAudio.playBarrelExplosion();
            pushShockwave(sim, z.wx, z.wy, 0.4, 3.1, z.rageMode ? '#e11d48' : '#a855f7', 0.45);
            spawnParticles(sim, z.wx, z.wy, 10, 22, '#a855f7', 3, 6, 4.2, 0.55);
            if (dist < 3.0 && applyDamageToPlayer(sim, z.rageMode ? 34 : 26, cbs)) {
              if (perfOn) perfMonitor.recordUpdateMs(performance.now() - updateT0);
              return;
            }
          }
        } else if (z.slamCooldown <= 0 && dist < 4.6) {
          z.slamCooldown = z.rageMode ? 3.5 : 5.4;
          z.slamTelegraphTimer = z.rageMode ? 0.68 : 0.9;
        }
      }

      // Nighttime Hunter agile leap attack telegraph
      if (z.kind === 'hunter') {
        z.leapCooldown -= decDt;
        if (z.leapTelegraphTimer > 0) {
          z.leapTelegraphTimer -= decDt;
          if (z.leapTelegraphTimer <= 0) {
            const dl = dist || 1;
            z.wx += (dx / dl) * Math.min(2.2, dist * 0.85);
            z.wy += (dy / dl) * Math.min(2.2, dist * 0.85);
            resolveWorldCollisions(z, sim.map);
            z.attackLungeTimer = 0.28;
            nocturneAudio.playZombieGroan(true);
          }
        } else if (z.leapCooldown <= 0 && dist > 1.8 && dist < 5.0 && z.aiState === 'chase') {
          z.leapCooldown = 4.2;
          z.leapTelegraphTimer = 0.45;
        }
      }

      const sightRange = z.isBoss ? 12.5 : z.kind === 'hunter' ? 10 : z.kind === 'runner' ? 8.2 : 6.6;
      if (dist < z.radius + p.radius + 0.25) {
        z.aiState = 'attack';
      } else if (dist < sightRange) {
        z.aiState = 'chase';
      } else if (z.aiState === 'investigate') {
        z.investigateTimer -= decDt;
        const idx = z.investigateWx - z.wx;
        const idy = z.investigateWy - z.wy;
        if (z.investigateTimer <= 0 || idx * idx + idy * idy < 0.49) {
          z.aiState = 'patrol';
        }
      } else if (z.aiState === 'chase' && dist > sightRange + 3.5) {
        z.aiState = 'patrol';
      }

      let tx = z.patrolWx;
      let ty = z.patrolWy;
      let spdMult = 0.42;
      if (z.leapTelegraphTimer > 0) {
        spdMult = 0.15;
      } else if (z.aiState === 'chase' || z.aiState === 'attack') {
        tx = p.wx;
        ty = p.wy;
        spdMult = z.kind === 'mutant' ? 1 + Math.sin(sim.globalTime * 4 + z.phase) * 0.25 : 1.0;
      } else if (z.aiState === 'investigate') {
        tx = z.investigateWx;
        ty = z.investigateWy;
        spdMult = 0.78;
      } else if ((tx - z.wx) * (tx - z.wx) + (ty - z.wy) * (ty - z.wy) < 0.25) {
        z.patrolWx = z.homeWx + (Math.random() - 0.5) * 4.5;
        z.patrolWy = z.homeWy + (Math.random() - 0.5) * 4.5;
      }

      const tdx = tx - z.wx;
      const tdy = ty - z.wy;
      const td = Math.hypot(tdx, tdy) || 1;
      let dirX = tdx / td;
      let dirY = tdy / td;

      // Skip expensive ray & separation checks for far-off dormant entities (never removed!)
      let sepX = 0;
      let sepY = 0;
      if (distSq < 400) {
        if (pointBlockedByBulletObstacle(z.wx + dirX * 0.55, z.wy + dirY * 0.55, sim.map)) {
          const oldDirX = dirX;
          dirX = -dirY * z.strafeSign;
          dirY = oldDirX * z.strafeSign;
        }

        // O(1) Spatial Hash Grid enemy-vs-enemy separation (ZERO closure alloc!)
        const sCount = zombieGrid.queryNearby(z.wx, z.wy, 0.85, sepQueryBuf);
        for (let si = 0; si < sCount; si++) {
          const o = sepQueryBuf[si];
          if (!o.active || o === z) continue;
          const sx = z.wx - o.wx;
          const sy = z.wy - o.wy;
          const dSq = sx * sx + sy * sy;
          if (dSq > 0.001 && dSq < 0.5184) {
            const sDist = Math.sqrt(dSq);
            const push = ((0.72 - sDist) * 1.4) / sDist;
            sepX += sx * push;
            sepY += sy * push;
          }
        }
      }

      const desiredX = dirX + sepX;
      const desiredY = dirY + sepY;
      const dLen = Math.hypot(desiredX, desiredY) || 1;
      const slowMult = z.slowTimer && z.slowTimer > 0 ? 0.55 : 1.0;
      const moveSpd = z.speed * spdMult * aiFactor * lightSlow * slowMult;
      z.vx = approach(z.vx, (desiredX / dLen) * moveSpd, 7, decDt);
      z.vy = approach(z.vy, (desiredY / dLen) * moveSpd, 7, decDt);
      z.facingScreenAngle = worldVecToScreenAngle(tdx, tdy);
    }

    // Smooth 60 Hz position integration & collision sliding for ALL active enemies!
    z.wx += z.vx * dt;
    z.wy += z.vy * dt;
    resolveWorldCollisions(z, sim.map);
    z.walkAnim += dt * Math.sqrt(z.vx * z.vx + z.vy * z.vy) * 3.2;

    if (dist < z.radius + p.radius + 0.16 && z.attackCooldown <= 0) {
      z.attackLungeTimer = 0.2;
      z.attackCooldown = z.isBoss ? 1.1 : z.kind === 'hunter' ? 0.65 : 0.85;
      addShake(sim, z.isBoss ? 10 : 5.5, 0.2);
      if (applyDamageToPlayer(sim, z.damage, cbs, z.element ?? 'physical')) {
        if (perfOn) perfMonitor.recordUpdateMs(performance.now() - updateT0);
        return;
      }
    }
  }
  sim.activeBoss = engagedBoss;
  sim.nearZombieDanger = closestDanger < 3.4 ? Math.max(0, 1 - closestDanger / 3.4) : 0;

  // Ground Pickups (squared distance check!)
  const pickR = getConfig('pickupRadiusTiles') * (assistOn ? 1.3 : 1.0);
  const pickRSq = pickR * pickR;
  for (let i = sim.pickups.length - 1; i >= 0; i--) {
    const pk = sim.pickups[i];
    const pkdx = pk.wx - p.wx;
    const pkdy = pk.wy - p.wy;
    if (pkdx * pkdx + pkdy * pkdy <= pickRSq) {
      if (pk.kind === 'ammo') {
        const slot = p.weapons[p.activeWeapon];
        const cap = WEAPONS[p.activeWeapon].maxReserve + p.upgrades.ammoCap * 24;
        const gain = Math.min(pk.amount, Math.max(0, cap - slot.reserve));
        if (gain > 0) {
          slot.reserve += gain;
          spawnText(sim, pk.wx, pk.wy, 30, `+${gain} AMMO`, THEME.ammoGold);
          gameAudio.playCoinPickup();
          sim.pickups.splice(i, 1);
        }
      } else if (pk.kind === 'medkit') {
        p.medkits += 1;
        spawnText(sim, pk.wx, pk.wy, 30, '+1 MEDKIT', THEME.medkitMint);
        gameAudio.playPowerupChime();
        sim.pickups.splice(i, 1);
      } else if (pk.kind === 'scrap') {
        p.scrap += pk.amount;
        spawnText(sim, pk.wx, pk.wy, 30, `+${pk.amount} SCRAP`, '#e2e8f0');
        gameAudio.playCoinPickup();
        sim.pickups.splice(i, 1);
      } else if (pk.kind === 'herb') {
        p.bioHerbs += pk.amount;
        spawnText(sim, pk.wx, pk.wy, 30, `+${pk.amount} HERB`, '#4ade80');
        gameAudio.playCoinPickup();
        sim.pickups.splice(i, 1);
      } else if (pk.kind === 'coin') {
        p.coins += pk.amount;
        spawnText(sim, pk.wx, pk.wy, 30, `+${pk.amount} COINS`, '#fbbf24');
        gameAudio.playCoinPickup();
        sim.pickups.splice(i, 1);
      } else if (pk.kind === 'shard') {
        p.shards += pk.amount;
        p.totalShardsCollected += pk.amount;
        spawnText(sim, pk.wx, pk.wy, 32, `+${pk.amount} SHARD`, '#22d3ee');
        gameAudio.playPowerupChime();
        sim.pickups.splice(i, 1);
      } else if (pk.kind === 'core') {
        p.bioCores += pk.amount;
        spawnText(sim, pk.wx, pk.wy, 32, `+${pk.amount} BIO-CORE`, '#c084fc');
        gameAudio.playPowerupChime();
        sim.pickups.splice(i, 1);
      } else if (pk.kind === 'armor') {
        p.armor = Math.min(p.maxArmor, p.armor + pk.amount);
        spawnText(sim, pk.wx, pk.wy, 30, `+${pk.amount} ARMOR`, THEME.bioCyan);
        gameAudio.playPowerupChime();
        sim.pickups.splice(i, 1);
      } else if (pk.kind === 'weapon' && pk.weaponId) {
        const w = pk.weaponId;
        const def = WEAPONS[w];
        p.weapons[w].unlocked = true;
        p.weapons[w].mag = def.magSize;
        p.weapons[w].reserve = Math.max(p.weapons[w].reserve, def.magSize * 2);
        p.activeWeapon = w;
        showBanner(sim, `ACQUIRED ${def.name.toUpperCase()}!`, def.color, 4.0);
        gameAudio.playLevelUpStinger();
        sim.pickups.splice(i, 1);
      }
    }
  }

  const shArr = sim.shells;
  const shDamp = Math.exp(-5 * dt);
  for (let i = shArr.length - 1; i >= 0; i--) {
    const s = shArr[i];
    s.wx += s.vx * dt;
    s.wy += s.vy * dt;
    s.vx *= shDamp;
    s.vy *= shDamp;
    s.angle += s.vAngle * dt;
    s.life -= dt;
    if (s.life <= 0) swapRelease(shArr, i, shellPool, MAX_SHELLS);
  }
  updateParticlesAndRipples(sim, dt);
  const ftArr = sim.floatingTexts;
  for (let i = ftArr.length - 1; i >= 0; i--) {
    const ft = ftArr[i];
    ft.wz += 30 * dt;
    ft.life -= dt;
    if (ft.life <= 0) swapRelease(ftArr, i, textPool, MAX_FLOATING_TEXTS);
  }

  const pIso = worldToIso(p.wx, p.wy);
  const maxSafeLookX = (canvasW * 0.16) / Math.max(0.55, zoom);
  const maxSafeLookY = (canvasH * 0.14) / Math.max(0.55, zoom);
  const rawLook = touch.usingTouch ? 20 : getConfig('cameraLookAheadPx');
  const lookX = Math.max(-maxSafeLookX, Math.min(maxSafeLookX, Math.cos(p.aimScreenAngle) * rawLook));
  const lookY = Math.max(-maxSafeLookY, Math.min(maxSafeLookY, Math.sin(p.aimScreenAngle) * rawLook));
  const tx = pIso.sx + lookX;
  const ty = pIso.sy + lookY - 18;
  sim.camIsoX = approach(sim.camIsoX, tx, getConfig('cameraFollowRate'), dt);
  sim.camIsoY = approach(sim.camIsoY, ty, getConfig('cameraFollowRate'), dt);

  if (sim.districts.every((d) => d.status === 'liberated')) {
    saveGameToStorage(sim);
    cbs.onVictory();
  }

  if (perfOn) {
    perfMonitor.recordUpdateMs(performance.now() - updateT0);
  }
}

export function formatDayClock(dayTime: number): {phase: string; clock: string} {
  const totalMin = Math.floor(((dayTime + 0.25) % 1) * 1440);
  const hr = Math.floor(totalMin / 60);
  const mn = totalMin % 60;
  const clock = `${String(hr).padStart(2, '0')}:${String(mn).padStart(2, '0')}`;
  let phase = 'NIGHT';
  if (hr >= 5 && hr < 8) phase = 'DAWN';
  else if (hr >= 8 && hr < 17) phase = 'DAY';
  else if (hr >= 17 && hr < 20) phase = 'DUSK';
  return {phase, clock};
}

export function consumeRpgItem(sim: WorldSim, id: ConsumableId, cbs?: UpdateCallbacks): boolean {
  const p = sim.player;
  if ((p.consumables[id] ?? 0) <= 0) {
    gameAudio.playErrorBuzz();
    return false;
  }
  const def = getConsumableById(id);
  p.consumables[id] -= 1;

  const dummyCbs: UpdateCallbacks = cbs ?? {
    onScoreChange: () => {},
    onGameOver: () => {},
    onVictory: () => {},
    onOpenStash: () => {},
  };

  rebuildZombieGrid(sim);

  if (id === 'crimson_potion') {
    const gain = Math.min(65, p.maxHp - p.hp);
    p.hp = Math.min(p.maxHp, p.hp + 65);
    spawnText(sim, p.wx, p.wy, 54, `+${Math.round(gain)} HP`, '#fb7185');
    gameAudio.playPotionGulp();
  } else if (id === 'aether_tonic') {
    p.stamina = p.maxStamina;
    p.armor = Math.min(p.maxArmor, p.armor + 35);
    spawnText(sim, p.wx, p.wy, 54, '+STAM & +35 ARM', '#22d3ee');
    gameAudio.playPotionGulp();
  } else if (id === 'summon_orb') {
    sim.spiritOrbs.push({
      wx: p.wx + 1.2,
      wy: p.wy,
      life: 25,
      maxLife: 25,
      cooldown: 0.4,
      element: getActiveAttackElement(sim) === 'physical' ? 'light' : getActiveAttackElement(sim),
      angle: 0,
      beamTimer: 0,
      targetWx: 0,
      targetWy: 0,
    });
    showBanner(sim, 'SUMMONED: ELEMENTAL SPIRIT ORB (25s)', '#c084fc', 3.0);
    gameAudio.playLevelUpStinger();
  } else if (id === 'scroll_fire_nova') {
    pushShockwave(sim, p.wx, p.wy, 0.4, 4.5, '#f97316', 0.48);
    const n = zombieGrid.queryNearby(p.wx, p.wy, 4.6, aoeQueryBuf);
    for (let i = 0; i < n; i++) {
      const z = aoeQueryBuf[i];
      if (z.active && (z.wx - p.wx) ** 2 + (z.wy - p.wy) ** 2 <= 21.16) {
        applyElementalHitToEnemy(sim, z, 110, 'fire', dummyCbs);
      }
    }
    nocturneAudio.playBarrelExplosion();
  } else if (id === 'scroll_frost_pulse') {
    pushShockwave(sim, p.wx, p.wy, 0.4, 5.0, '#38bdf8', 0.5);
    const n = zombieGrid.queryNearby(p.wx, p.wy, 5.2, aoeQueryBuf);
    for (let i = 0; i < n; i++) {
      const z = aoeQueryBuf[i];
      if (z.active && (z.wx - p.wx) ** 2 + (z.wy - p.wy) ** 2 <= 27.04) {
        applyElementalHitToEnemy(sim, z, 55, 'ice', dummyCbs, {slowSec: 4.2});
      }
    }
    gameAudio.playArcadeLaser();
  } else if (id === 'scroll_chain_lightning') {
    let hits = 0;
    const n = zombieGrid.queryNearby(p.wx, p.wy, 7.0, aoeQueryBuf);
    for (let i = 0; i < n && hits < 6; i++) {
      const z = aoeQueryBuf[i];
      if (z.active && (z.wx - p.wx) ** 2 + (z.wy - p.wy) ** 2 <= 49.0) {
        hits += 1;
        applyElementalHitToEnemy(sim, z, 105, 'lightning', dummyCbs, {chainCount: 1});
      }
    }
    gameAudio.playArcadeLaser();
  } else if (id === 'scroll_shadow_step') {
    p.wx = Math.max(1.5, Math.min(sim.map.cols - 1.5, p.wx + p.aimWx * 3.4));
    p.wy = Math.max(1.5, Math.min(sim.map.rows - 1.5, p.wy + p.aimWy * 3.4));
    resolveWorldCollisions(p, sim.map);
    p.invulnTimer = Math.max(p.invulnTimer, 1.5);
    spawnParticles(sim, p.wx, p.wy, 20, 14, '#a855f7', 2, 5, 2.5, 0.45);
    nocturneAudio.playDodgeWhoosh();
  } else if (id === 'scroll_light_ward') {
    p.armor = Math.min(p.maxArmor, p.armor + 80);
    p.hp = Math.min(p.maxHp, p.hp + 40);
    spawnText(sim, p.wx, p.wy, 56, '+80 ARM · +40 HP', '#fef08a');
    gameAudio.playPowerupChime();
  } else if (id === 'scroll_venom_cloud') {
    pushShockwave(sim, p.wx, p.wy, 0.3, 4.6, '#4ade80', 0.55);
    const n = zombieGrid.queryNearby(p.wx, p.wy, 4.8, aoeQueryBuf);
    for (let i = 0; i < n; i++) {
      const z = aoeQueryBuf[i];
      if (z.active && (z.wx - p.wx) ** 2 + (z.wy - p.wy) ** 2 <= 23.04) {
        applyElementalHitToEnemy(sim, z, 40, 'poison', dummyCbs, {poisonDps: 24});
      }
    }
    gameAudio.playShieldBlock();
  }

  void def;
  saveGameToStorage(sim);
  return true;
}

export function triggerActiveSkill(sim: WorldSim, key: 'z' | 'x' | 'b', cbs?: UpdateCallbacks): boolean {
  const p = sim.player;
  if (p.skillCooldowns[key] > 0) return false;
  if (key === 'z') {
    if (p.consumables.crimson_potion > 0 && p.hp < p.maxHp) {
      p.skillCooldowns.z = 1.0;
      return consumeRpgItem(sim, 'crimson_potion', cbs);
    }
    if (p.medkits > 0 && p.hp < p.maxHp) {
      p.skillCooldowns.z = 1.0;
      return consumeMedkit(sim);
    }
    gameAudio.playErrorBuzz();
    return false;
  }
  if (key === 'x') {
    const order: ConsumableId[] = ['scroll_fire_nova', 'scroll_chain_lightning', 'scroll_frost_pulse', 'scroll_venom_cloud', 'scroll_light_ward', 'scroll_shadow_step'];
    const found = order.find((id) => (p.consumables[id] ?? 0) > 0);
    if (found) {
      p.skillCooldowns.x = 1.2;
      return consumeRpgItem(sim, found, cbs);
    }
    // Free elemental shockwave pulse fallback on cooldown!
    rebuildZombieGrid(sim);
    p.skillCooldowns.x = 8.0;
    const elem = getActiveAttackElement(sim);
    const col = ELEMENT_COLORS[elem];
    pushShockwave(sim, p.wx, p.wy, 0.3, 3.4, col, 0.4);
    const fallbackCbs = cbs ?? {onScoreChange: () => {}, onGameOver: () => {}, onVictory: () => {}, onOpenStash: () => {}};
    const n = zombieGrid.queryNearby(p.wx, p.wy, 3.5, aoeQueryBuf);
    for (let i = 0; i < n; i++) {
      const z = aoeQueryBuf[i];
      if (z.active && (z.wx - p.wx) ** 2 + (z.wy - p.wy) ** 2 <= 12.25) {
        applyElementalHitToEnemy(sim, z, 48, elem, fallbackCbs);
      }
    }
    gameAudio.playArcadeLaser();
    return true;
  }
  if (key === 'b') {
    if ((p.consumables.summon_orb ?? 0) > 0) {
      p.skillCooldowns.b = 3.0;
      return consumeRpgItem(sim, 'summon_orb', cbs);
    }
    gameAudio.playErrorBuzz();
    return false;
  }
  return false;
}

export function buyWeaponFromShop(sim: WorldSim, weaponId: WeaponId): boolean {
  const def = RPG_WEAPONS[weaponId];
  const p = sim.player;
  if (!def || p.weapons[weaponId]?.unlocked) return false;
  if (p.coins < def.price) {
    gameAudio.playErrorBuzz();
    return false;
  }
  p.coins -= def.price;
  p.weapons[weaponId] = {unlocked: true, mag: def.magSize, reserve: def.isMelee ? 0 : def.magSize * 2, stashed: false};
  p.weaponLevels[weaponId] = 1;
  p.activeWeapon = weaponId;
  gameAudio.playPowerupChime();
  showBanner(sim, `BOUGHT ${def.name.toUpperCase()}!`, def.color, 3.0);
  saveGameToStorage(sim);
  return true;
}

export function upgradeWeaponLevel(sim: WorldSim, weaponId: WeaponId): boolean {
  const p = sim.player;
  if (!p.weapons[weaponId]?.unlocked) return false;
  const cur = p.weaponLevels[weaponId] ?? 1;
  if (cur >= 10) return false;
  const cost = getWeaponUpgradeCost(cur);
  if (p.coins < cost.coins || p.scrap < cost.scrap || p.shards < cost.shards) {
    gameAudio.playErrorBuzz();
    return false;
  }
  p.coins -= cost.coins;
  p.scrap -= cost.scrap;
  p.shards -= cost.shards;
  p.weaponLevels[weaponId] = cur + 1;
  p.weaponUpgradesDone += 1;
  gameAudio.playLevelUpStinger();
  showBanner(sim, `${RPG_WEAPONS[weaponId].shortName} → LV.${cur + 1}!`, THEME.ammoGold, 2.8);
  saveGameToStorage(sim);
  return true;
}

export function buyEquipmentFromShop(sim: WorldSim, eqId: string): boolean {
  const it = getEquipmentById(eqId);
  const p = sim.player;
  if (!it) return false;
  if (p.ownedEquipmentIds.includes(eqId)) {
    return equipMagicItem(sim, eqId);
  }
  if (p.coins < it.price) {
    gameAudio.playErrorBuzz();
    return false;
  }
  p.coins -= it.price;
  p.ownedEquipmentIds.push(eqId);
  equipMagicItem(sim, eqId);
  gameAudio.playPowerupChime();
  showBanner(sim, `EQUIPPED ${it.name.toUpperCase()}`, it.color, 2.8);
  return true;
}

export function equipMagicItem(sim: WorldSim, eqId: string): boolean {
  const it = getEquipmentById(eqId);
  const p = sim.player;
  if (!it || !p.ownedEquipmentIds.includes(eqId)) return false;
  if (it.slot === 'armor') p.equippedArmorId = eqId;
  else if (it.slot === 'ring') p.equippedRingId = eqId;
  else if (it.slot === 'artifact') p.equippedArtifactId = eqId;
  else if (it.slot === 'crystal') p.equippedCrystalId = eqId;
  recomputePlayerBaseCaps(sim, true);
  gameAudio.playConfirmSelect();
  saveGameToStorage(sim);
  return true;
}

export function buyConsumableFromShop(sim: WorldSim, id: ConsumableId): boolean {
  const def = getConsumableById(id);
  const p = sim.player;
  if (p.coins < def.price || (def.shardCost && p.shards < def.shardCost)) {
    gameAudio.playErrorBuzz();
    return false;
  }
  p.coins -= def.price;
  if (def.shardCost) p.shards -= def.shardCost;
  p.consumables[id] = (p.consumables[id] ?? 0) + 1;
  gameAudio.playCoinPickup();
  saveGameToStorage(sim);
  return true;
}

export function sellResourceForCoins(sim: WorldSim, kind: 'scrap' | 'shard' | 'herb'): boolean {
  const p = sim.player;
  if (kind === 'scrap' && p.scrap >= 10) { p.scrap -= 10; p.coins += 28; }
  else if (kind === 'shard' && p.shards >= 1) { p.shards -= 1; p.coins += 50; }
  else if (kind === 'herb' && p.bioHerbs >= 1) { p.bioHerbs -= 1; p.coins += 18; }
  else { gameAudio.playErrorBuzz(); return false; }
  gameAudio.playCoinPickup();
  saveGameToStorage(sim);
  return true;
}

export function recruitCompanionAlly(sim: WorldSim, compId: string): boolean {
  const tpl = getCompanionById(compId);
  const p = sim.player;
  if (!tpl) return false;
  if (!p.unlockedCompanionIds.includes(compId)) {
    if (p.coins < tpl.unlockCostCoins) {
      gameAudio.playErrorBuzz();
      return false;
    }
    p.coins -= tpl.unlockCostCoins;
    p.unlockedCompanionIds.push(compId);
  }
  p.activeCompanionId = compId;
  sim.companion = {
    id: compId,
    wx: p.wx - 1.1,
    wy: p.wy + 0.6,
    cooldown: 0.4,
    healTimer: 6,
    beamTimer: 0,
    targetWx: 0,
    targetWy: 0,
    walkAnim: 0,
    facingLeft: false,
  };
  showBanner(sim, `ALLY DEPLOYED: ${tpl.name.toUpperCase()}`, tpl.accentColor, 3.0);
  gameAudio.playPowerupChime();
  saveGameToStorage(sim);
  return true;
}

export function dismissCompanionAlly(sim: WorldSim): void {
  sim.player.activeCompanionId = null;
  sim.companion = null;
  gameAudio.playCrispClick();
  saveGameToStorage(sim);
}

export function getQuestProgress(sim: WorldSim, q: (typeof QUEST_DEFS)[number]): number {
  const p = sim.player;
  switch (q.targetType) {
    case 'kills_any': return sim.kills;
    case 'kills_category':
      if (q.targetCategory === 'insect') return (p.categoryKills.insect ?? 0) + (p.categoryKills.arachnid ?? 0);
      return q.targetCategory ? (p.categoryKills[q.targetCategory] ?? 0) : 0;
    case 'discover_monsters': return p.discoveredMonsterIds.length;
    case 'liberate_districts': return sim.districts.filter((d) => d.status === 'liberated').length;
    case 'rescue_survivors': return sim.map.survivors.filter((s) => s.rescued).length;
    case 'collect_shards': return p.totalShardsCollected;
    case 'kill_boss': return p.bossesKilled;
    case 'talk_npcs': return p.talkedNpcIds.length;
    case 'upgrade_weapon': return p.weaponUpgradesDone;
  }
}

export function claimQuestReward(sim: WorldSim, questId: string, onScoreChange?: (sc: number) => void): boolean {
  const q = QUEST_DEFS.find((x) => x.id === questId);
  if (!q) return false;
  const p = sim.player;
  if (p.claimedQuestIds.includes(questId)) return false;
  if (getQuestProgress(sim, q) < q.targetCount) {
    gameAudio.playErrorBuzz();
    return false;
  }
  p.claimedQuestIds.push(questId);
  p.coins += q.rewards.coins;
  p.scrap += q.rewards.scrap;
  p.shards += q.rewards.shards;
  sim.score += q.rewards.score;
  onScoreChange?.(sim.score);
  awardXp(sim, q.rewards.xp);
  showBanner(sim, q.rewards.banner, THEME.ammoGold, 3.6);
  gameAudio.playVictoryFanfare();
  saveGameToStorage(sim);
  return true;
}

export function buildHudSnapshot(sim: WorldSim): HudSnapshot {
  const p = sim.player;
  const def = WEAPONS[p.activeWeapon];
  const rpgDef = RPG_WEAPONS[p.activeWeapon];
  const slot = p.weapons[p.activeWeapon];
  const dist: DistrictState = sim.districts[sim.activeDistrictId] ?? sim.districts[0];
  let liberatedCount = 0;
  let raidDist: DistrictState | undefined;
  for (let i = 0; i < sim.districts.length; i++) {
    const d = sim.districts[i];
    if (d.status === 'liberated') liberatedCount++;
    else if (!raidDist && d.status === 'raid') raidDist = d;
  }
  let survivorsRescued = 0;
  for (let i = 0; i < sim.map.survivors.length; i++) {
    if (sim.map.survivors[i].rescued) survivorsRescued++;
  }
  const {phase, clock} = formatDayClock(sim.dayTime);
  const story = STORY_STAGES[Math.min(STORY_STAGES.length - 1, p.storyStage)] ?? STORY_STAGES[0];
  const comp = getCompanionById(p.activeCompanionId);
  const potionCount = (p.consumables.crimson_potion ?? 0) + (p.consumables.aether_tonic ?? 0);
  const scrollReadyCount =
    (p.consumables.scroll_fire_nova ?? 0) +
    (p.consumables.scroll_frost_pulse ?? 0) +
    (p.consumables.scroll_chain_lightning ?? 0) +
    (p.consumables.scroll_shadow_step ?? 0) +
    (p.consumables.scroll_light_ward ?? 0) +
    (p.consumables.scroll_venom_cloud ?? 0);
  let claimableQuestsCount = 0;
  for (let i = 0; i < QUEST_DEFS.length; i++) {
    const q = QUEST_DEFS[i];
    if (!p.claimedQuestIds.includes(q.id) && getQuestProgress(sim, q) >= q.targetCount) {
      claimableQuestsCount++;
    }
  }

  return {
    hp: Math.ceil(p.hp),
    maxHp: p.maxHp,
    armor: Math.round(p.armor),
    maxArmor: p.maxArmor,
    stamina: Math.round(p.stamina),
    maxStamina: p.maxStamina,
    activeWeapon: p.activeWeapon,
    weaponName: def.name,
    weaponShort: def.shortName,
    mag: slot.mag,
    magSize: def.magSize,
    reserve: slot.reserve,
    reloading: p.reloadTimer > 0,
    sprinting: p.sprinting,
    medkits: p.medkits,
    scrap: p.scrap,
    bioHerbs: p.bioHerbs,
    bioCores: p.bioCores,
    pulseCharges: p.pulseCharges,
    xp: p.xp,
    xpToNext: p.xpToNext,
    level: p.level,
    kills: sim.kills,
    score: sim.score,
    timeSurvived: sim.timeSurvived,
    districtId: dist.id,
    districtName: dist.name,
    districtShort: dist.shortName,
    districtStatus: dist.status,
    districtInfection: Math.round(dist.infection),
    liberatedCount,
    totalDistricts: sim.districts.length,
    cameraZoom: sim.targetCameraZoom,
    survivorsRescued,
    survivorsTotal: sim.map.survivors.length,
    docsFound: p.docsCollected.length,
    docsTotal: CLASSIFIED_DOCS.length,
    dayPhaseLabel: phase,
    clockText: clock,
    weather: sim.weather,
    launchActive: sim.launchTimer > 0,
    launchLabel: sim.launchTimer > 0.4 ? 'READY' : 'SURVIVE!',
    bannerText: sim.bannerText,
    bannerColor: sim.bannerColor,
    prompt: sim.activePrompt,
    activeDialogue: sim.activeDialogue,
    storyStage: p.storyStage,
    storyTitle: story.title,
    storyHint: story.hint,
    dodgeReady: p.dodgeCooldown <= 0 && p.stamina >= 18,
    meleeReady: p.meleeCooldown <= 0,
    boss: sim.activeBoss,
    nearSafeHouse: sim.activePrompt?.kind === 'safehouse' && sim.activePrompt.canActivate,
    raidDistrictName: raidDist?.name ?? null,
    safeHouseUpgrades: {...p.safeHouseUpgrades},
    turretCount: sim.turrets.length,
    selectedSurvivorId: p.selectedSurvivorId,
    selectedSurvivorName: (getCharacterById(p.selectedSurvivorId) ?? getDefaultSurvivor()).name,
    selectedSurvivorLevel: p.characterProgress[p.selectedSurvivorId]?.level ?? 1,
    unlockedCount: p.unlockedCharacterIds.length,
    discoveredCount: p.discoveredCharacterIds.length,
    coins: p.coins,
    shards: p.shards,
    activeElement: getActiveAttackElement(sim),
    activeWeaponLevel: p.weaponLevels[p.activeWeapon] ?? 1,
    activeWeaponIsMelee: rpgDef.isMelee,
    monsterDiscoveredCount: p.discoveredMonsterIds.length,
    activeCompanionName: comp?.name ?? null,
    spiritOrbActive: sim.spiritOrbs.length > 0,
    potionCount,
    scrollReadyCount,
    claimableQuestsCount,
    skillCooldowns: {...p.skillCooldowns},
  };
}
