export type Dir8 = 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw';

export type DistrictType =
  | 'downtown'
  | 'residential'
  | 'military'
  | 'hospital'
  | 'police'
  | 'metro'
  | 'mall'
  | 'industrial'
  | 'luxury'
  | 'university'
  | 'forest'
  | 'lab';

export type DistrictStatus = 'infected' | 'liberated' | 'raid';

export type TileKind =
  | 'asphalt'
  | 'road_ns'
  | 'road_ew'
  | 'road_cross'
  | 'sidewalk'
  | 'grass'
  | 'moss'
  | 'marble'
  | 'rail'
  | 'platform'
  | 'courtyard'
  | 'concrete'
  | 'dirt'
  | 'bio_floor'
  | 'helipad'
  | 'parking'
  | 'park_grass';

export type BuildingKind =
  | 'skyscraper'
  | 'house'
  | 'safehouse'
  | 'barracks'
  | 'watchtower'
  | 'hospital_block'
  | 'precinct'
  | 'metro_entry'
  | 'mall_atrium'
  | 'factory'
  | 'estate'
  | 'clocktower'
  | 'cabin'
  | 'bio_dome'
  | 'bunker_building';

export type AnimeNpcId = 'hana' | 'ren' | 'mira' | 'leo' | 'victor';
export type AnimeCharacterId = 'kai' | AnimeNpcId;

export type PropKind =
  | 'car'
  | 'van'
  | 'ambulance'
  | 'cruiser'
  | 'mil_truck'
  | 'barrier'
  | 'dumpster'
  | 'pine'
  | 'cypress'
  | 'hedge'
  | 'grass_tuft'
  | 'fountain'
  | 'radar'
  | 'container'
  | 'tank'
  | 'crystal'
  | 'smokestack'
  | 'fire_barrel'
  | 'lamp'
  | 'campfire'
  | 'fence_post'
  | 'crate'
  | 'fuel_drum'
  | 'monument_statue';

import {MonsterCategory, MonsterElement} from './monsterDatabase';
import {MerchantId} from './merchantsAndAllies';
import {ConsumableId, RpgWeaponId} from './rpgItems';

export type WeaponId = RpgWeaponId;

export interface WeaponDef {
  id: WeaponId;
  name: string;
  shortName: string;
  magSize: number;
  maxReserve: number;
  fireCooldown: number;
  reloadDuration: number;
  damage: number;
  pellets: number;
  spreadRad: number;
  rangeTiles: number;
  speedTiles: number;
  knockback: number;
  piercing: boolean;
  color: string;
  tracerWidth: number;
  soundType: 'pistol' | 'smg' | 'shotgun' | 'bio' | 'melee' | 'bow' | 'magic' | 'heavy';
  description: string;
}

export type ZombieKind = 'walker' | 'runner' | 'armored' | 'mutant' | 'hunter' | 'boss' | 'monster';

export type ZombieAIState = 'patrol' | 'investigate' | 'chase' | 'attack';

export type WorshipPose = 'kneeling' | 'bowing' | 'prone' | 'standing_arms_raised';

export type WorshipArchetype =
  | 'antler_fiend'
  | 'reliquary_beetle'
  | 'abyssal_stalker'
  | 'obsidian_gargoyle'
  | 'spore_myceloid'
  | 'serpent_hound'
  | 'twin_horn_sentinel'
  | 'crystalline_behemoth';

export interface WorshipMonsterPalette {
  primary: string;
  secondary: string;
  shadow: string;
  highlight: string;
}

export interface WorshipMonster {
  id: string;
  name: string;
  species: string;
  pose: WorshipPose;
  archetype: WorshipArchetype;
  wx: number;
  wy: number;
  /** Immutable world anchor so physics/explosions never push worship entities */
  anchorX: number;
  anchorY: number;
  /** World-space radians pointing precisely toward the monument center */
  facingAngle: number;
  /** Isometric screen-space radians pointing toward the monument center */
  facingScreenAngle: number;
  /** Horizontal flip derived from facingScreenAngle toward monument */
  facingLeft: boolean;
  animPhase: number;
  animState: 'worship';
  heightScale: number;
  bodyPalette: WorshipMonsterPalette;
  accentGlow: string;
  hornStyle: string;
  limbStyle: string;
  headStyle: string;
  surfaceTexture: string;
}

export type PickupKind = 'ammo' | 'medkit' | 'scrap' | 'weapon' | 'doc' | 'herb' | 'core' | 'armor' | 'coin' | 'shard';

export interface CompanionEntity {
  id: string;
  wx: number;
  wy: number;
  cooldown: number;
  healTimer: number;
  beamTimer: number;
  targetWx: number;
  targetWy: number;
  walkAnim: number;
  facingLeft: boolean;
}

export interface SpiritOrbEntity {
  wx: number;
  wy: number;
  life: number;
  maxLife: number;
  cooldown: number;
  element: MonsterElement;
  angle: number;
  beamTimer: number;
  targetWx: number;
  targetWy: number;
}

export type WeatherKind = 'clear' | 'fog' | 'rain' | 'crimson';

export interface Building {
  id: string;
  kind: BuildingKind;
  districtId: number;
  wx: number;
  wy: number;
  w: number;
  h: number;
  /** Visual height in isometric screen pixels */
  heightPx: number;
  variant: number;
  wallColor: string;
  roofColor: string;
  accentColor: string;
  label?: string;
  neonSign?: string;
  isSafeHouse?: boolean;
  glowColor?: string;
  hasVines?: boolean;
}

export interface Prop {
  id: string;
  kind: PropKind;
  districtId: number;
  wx: number;
  wy: number;
  /** Collision half-size or box size in tile units (0 if non-solid decorative) */
  colW: number;
  colH: number;
  variant: number;
  blocksBullets: boolean;
  solid: boolean;
  phase: number;
  lightColor?: string;
  lightRadius?: number;
  hp?: number;
  maxHp?: number;
  destroyed?: boolean;
}

export interface SafeHouseUpgradeState {
  lights: boolean;
  medbay: boolean;
  workshop: boolean;
  turret: boolean;
}

export interface TurretUnit {
  districtId: number;
  wx: number;
  wy: number;
  angle: number;
  cooldown: number;
  beamTimer: number;
  targetWx: number;
  targetWy: number;
}

export interface RibbonNode {
  x: number;
  y: number;
}

export interface Afterimage {
  wx: number;
  wy: number;
  aimScreenAngle: number;
  life: number;
  maxLife: number;
}

export interface SlashArc {
  wx: number;
  wy: number;
  angle: number;
  life: number;
  maxLife: number;
}

export interface ShockwaveRing {
  wx: number;
  wy: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface ActiveDialogueState {
  npcId: AnimeNpcId;
  stage: 'intro' | 'replied';
  replyText?: string;
  rewardBanner?: string;
}

export interface Puddle {
  wx: number;
  wy: number;
  rx: number;
  ry: number;
  tint: string;
  phase: number;
}

export interface SafeHouse {
  districtId: number;
  wx: number;
  wy: number;
  doorWx: number;
  doorWy: number;
  claimed: boolean;
  name: string;
}

export interface Bunker {
  id: string;
  districtId: number;
  wx: number;
  wy: number;
  name: string;
  discovered: boolean;
  looted: boolean;
  rewardWeapon?: WeaponId;
  docId?: string;
}

export interface Survivor {
  id: string;
  districtId: number;
  wx: number;
  wy: number;
  homeWx: number;
  homeWy: number;
  name: string;
  rescued: boolean;
  variant: number;
  phase: number;
  blueprintId?: string;
}

export interface DocumentLore {
  id: string;
  title: string;
  districtName: string;
  code: string;
  excerpt: string;
}

export interface DistrictState {
  id: number;
  type: DistrictType;
  name: string;
  shortName: string;
  gridX: number;
  gridY: number;
  startX: number;
  startY: number;
  size: number;
  status: DistrictStatus;
  infection: number; // 0..100
  kills: number;
  killsTarget: number;
  safeHouseClaimed: boolean;
  survivorsRescued: number;
  survivorsTotal: number;
  bunkerLooted: boolean;
  hasBunker: boolean;
  docId?: string;
  docCollected: boolean;
  bossSpawned: boolean;
  bossDefeated: boolean;
  accentColor: string;
  groundTint: string;
  raidTimer: number;
}

export interface WeaponInventorySlot {
  unlocked: boolean;
  mag: number;
  reserve: number;
  stashed: boolean;
}

export interface UpgradeLevels {
  vitality: number; // +max HP & stamina
  ammoCap: number; // +reserve ammo cap
  firepower: number; // +weapon damage
}

export interface PlayerState {
  wx: number;
  wy: number;
  vx: number;
  vy: number;
  radius: number;
  /** World tile aim unit vector */
  aimWx: number;
  aimWy: number;
  /** Isometric screen angle (radians) for flashlight & sprite */
  aimScreenAngle: number;
  facingDir: Dir8;
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  stamina: number;
  maxStamina: number;
  staminaRegenTimer: number;
  sprinting: boolean;
  sprintToggleTouch: boolean;
  activeWeapon: WeaponId;
  weapons: Record<WeaponId, WeaponInventorySlot>;
  medkits: number;
  scrap: number;
  bioHerbs: number;
  bioCores: number;
  pulseCharges: number;
  xp: number;
  level: number;
  xpToNext: number;
  upgrades: UpgradeLevels;
  docsCollected: string[];
  reloadTimer: number;
  reloadDuration: number;
  fireTimer: number;
  muzzleFlashTimer: number;
  recoilOffset: number;
  invulnTimer: number;
  hurtFlashTimer: number;
  flashlightFlicker: number;
  walkAnim: number;
  actualSpeed: number;
  actualSpeedRatio: number;
  footstepTimer: number;
  soundEmitCooldown: number;
  // Anime protagonist active combat & physics
  dodgeTimer: number;
  dodgeCooldown: number;
  dodgeDirWx: number;
  dodgeDirWy: number;
  meleeTimer: number;
  meleeCooldown: number;
  meleeAngle: number;
  scarfChain: RibbonNode[];
  hairChain: RibbonNode[];
  // Story, dialogue, discounts & upgrades
  talkedNpcIds: AnimeNpcId[];
  npcChoices: Record<string, string>;
  completedQuestIds: string[];
  storyStage: number;
  bossWeaknessBonus: boolean;
  medbayDiscount: boolean;
  ammoDiscount: boolean;
  safeHouseUpgrades: SafeHouseUpgradeState;
  // 1,500-Character Modular Roster & Codex Progression
  selectedSurvivorId: string;
  unlockedCharacterIds: string[];
  discoveredCharacterIds: string[];
  characterProgress: Record<string, {level: number; xp: number; kills: number}>;
  // RPG Expansion: Currency, Equipment, Magic, Skills, Allies, Quests, 8,000-Monster Codex
  coins: number;
  shards: number;
  weaponLevels: Record<string, number>;
  ownedEquipmentIds: string[];
  equippedArmorId: string | null;
  equippedRingId: string | null;
  equippedArtifactId: string | null;
  equippedCrystalId: string | null;
  consumables: Record<ConsumableId, number>;
  activeCompanionId: string | null;
  unlockedCompanionIds: string[];
  discoveredMonsterIds: string[];
  monsterKills: Record<string, number>;
  categoryKills: Partial<Record<MonsterCategory, number>>;
  bossesKilled: number;
  claimedQuestIds: string[];
  weaponUpgradesDone: number;
  totalShardsCollected: number;
  skillCooldowns: {z: number; x: number; b: number};
}

export interface Zombie {
  active: boolean;
  id: number;
  kind: ZombieKind;
  blueprintId?: string;
  monsterId?: string;
  element?: MonsterElement;
  slowTimer?: number;
  poisonTimer?: number;
  poisonDps?: number;
  explosiveTimer?: number;
  regenTimer?: number;
  districtId: number;
  wx: number;
  wy: number;
  vx: number;
  vy: number;
  homeWx: number;
  homeWy: number;
  patrolWx: number;
  patrolWy: number;
  investigateWx: number;
  investigateWy: number;
  investigateTimer: number;
  aiState: ZombieAIState;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  points: number;
  xpValue: number;
  facingScreenAngle: number;
  walkAnim: number;
  hitFlashTimer: number;
  attackCooldown: number;
  attackLungeTimer: number;
  slamTelegraphTimer: number;
  slamCooldown: number;
  leapTelegraphTimer: number;
  leapCooldown: number;
  strafeSign: number;
  phase: number;
  isBoss: boolean;
  rageMode: boolean;
  name?: string;
}

export interface Bullet {
  wx: number;
  wy: number;
  prevWx: number;
  prevWy: number;
  vx: number;
  vy: number;
  damage: number;
  knockback: number;
  traveled: number;
  maxRange: number;
  piercing: boolean;
  hitIds: number[];
  color: string;
  width: number;
  element?: MonsterElement;
  splashRadius?: number;
  chainCount?: number;
  slowSeconds?: number;
  poisonDps?: number;
  gravityPull?: boolean;
}

export interface Pickup {
  id: number;
  kind: PickupKind;
  districtId: number;
  wx: number;
  wy: number;
  amount: number;
  phase: number;
  weaponId?: WeaponId;
  docId?: string;
  label?: string;
}

export interface SoundRipple {
  wx: number;
  wy: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
}

export interface Particle {
  wx: number;
  wy: number;
  wz: number; // height offset in screen pixels
  vx: number;
  vy: number;
  vz: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  drag: number;
}

export interface ShellCasing {
  wx: number;
  wy: number;
  vx: number;
  vy: number;
  angle: number;
  vAngle: number;
  life: number;
  maxLife: number;
}

export interface Decal {
  wx: number;
  wy: number;
  radius: number;
  color: string;
  alpha: number;
}

export interface FloatingText {
  wx: number;
  wy: number;
  wz: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface InteractPrompt {
  kind: 'safehouse' | 'bunker' | 'survivor' | 'npc' | 'merchant';
  label: string;
  sublabel: string;
  districtId: number;
  canActivate: boolean;
  id: string;
  npcId?: AnimeNpcId;
  merchantId?: MerchantId;
}

export interface CityMapData {
  cols: number;
  rows: number;
  distCols: number;
  distRows: number;
  distSize: number;
  chunkSize: number;
  chunkCols: number;
  chunkRows: number;
  tiles: Uint8Array;
  tileVariants: Uint8Array;
  buildings: Building[];
  props: Prop[];
  puddles: Puddle[];
  buildingChunks: Building[][][];
  propChunks: Prop[][][];
  puddleChunks: Puddle[][][];
  safeHouses: SafeHouse[];
  bunkers: Bunker[];
  survivors: Survivor[];
  playerSpawn: {wx: number; wy: number};
  bossSpawn: {wx: number; wy: number};
}

export interface WorldSim {
  map: CityMapData;
  districts: DistrictState[];
  player: PlayerState;
  zombiePool: Zombie[];
  worshipMonsters: WorshipMonster[];
  bullets: Bullet[];
  pickups: Pickup[];
  soundRipples: SoundRipple[];
  particles: Particle[];
  shells: ShellCasing[];
  decals: Decal[];
  floatingTexts: FloatingText[];
  afterimages: Afterimage[];
  slashArcs: SlashArc[];
  shockwaves: ShockwaveRing[];
  turrets: TurretUnit[];
  companion: CompanionEntity | null;
  spiritOrbs: SpiritOrbEntity[];
  perfMode: 'high' | 'balanced';
  cameraZoom: number;
  targetCameraZoom: number;
  camIsoX: number;
  camIsoY: number;
  shakeTime: number;
  shakeMagnitude: number;
  hitMarkerTimer: number;
  hitStopTimer: number;
  workshopRefillTimer: number;
  timeSurvived: number;
  dayTime: number; // 0..1 (0=dawn, 0.25=day, 0.55=dusk, 0.8=night)
  weather: WeatherKind;
  weatherTimer: number;
  weatherTarget: WeatherKind;
  weatherBlend: number; // 0..1
  spawnTimer: number;
  raidCheckTimer: number;
  autoSaveTimer: number;
  kills: number;
  score: number;
  nextId: number;
  globalTime: number;
  launchTimer: number;
  bannerText: string;
  bannerColor: string;
  bannerTimer: number;
  nearZombieDanger: number;
  emptyMagCooldown: number;
  lastHudSync: number;
  activeDistrictId: number;
  activePrompt: InteractPrompt | null;
  activeDialogue: ActiveDialogueState | null;
  activeBoss: {
    name: string;
    hp: number;
    maxHp: number;
    telegraph: boolean;
    rage?: boolean;
    blueprintId?: string;
    monsterId?: string;
    category?: string;
    element?: MonsterElement;
    callsign?: string;
    rarity?: string;
  } | null;
  openStashRequest: boolean;
  needsSave: boolean;
}

export interface SaveData {
  version: number;
  savedAt: number;
  score: number;
  kills: number;
  timeSurvived: number;
  dayTime: number;
  weather: WeatherKind;
  player: {
    wx: number;
    wy: number;
    hp: number;
    maxHp: number;
    armor?: number;
    maxArmor?: number;
    stamina: number;
    maxStamina: number;
    activeWeapon: WeaponId;
    weapons: Record<WeaponId, WeaponInventorySlot>;
    medkits: number;
    scrap: number;
    bioHerbs?: number;
    bioCores?: number;
    pulseCharges?: number;
    xp: number;
    level: number;
    xpToNext: number;
    upgrades: UpgradeLevels;
    docsCollected: string[];
    talkedNpcIds?: AnimeNpcId[];
    npcChoices?: Record<string, string>;
    completedQuestIds?: string[];
    storyStage?: number;
    bossWeaknessBonus?: boolean;
    medbayDiscount?: boolean;
    ammoDiscount?: boolean;
    safeHouseUpgrades?: SafeHouseUpgradeState;
    selectedSurvivorId?: string;
    unlockedCharacterIds?: string[];
    discoveredCharacterIds?: string[];
    characterProgress?: Record<string, {level: number; xp: number; kills: number}>;
    coins?: number;
    shards?: number;
    weaponLevels?: Record<string, number>;
    ownedEquipmentIds?: string[];
    equippedArmorId?: string | null;
    equippedRingId?: string | null;
    equippedArtifactId?: string | null;
    equippedCrystalId?: string | null;
    consumables?: Partial<Record<ConsumableId, number>>;
    activeCompanionId?: string | null;
    unlockedCompanionIds?: string[];
    discoveredMonsterIds?: string[];
    monsterKills?: Record<string, number>;
    categoryKills?: Partial<Record<MonsterCategory, number>>;
    bossesKilled?: number;
    claimedQuestIds?: string[];
    weaponUpgradesDone?: number;
    totalShardsCollected?: number;
  };
  districts: Array<{
    id: number;
    status: DistrictStatus;
    infection: number;
    kills: number;
    safeHouseClaimed: boolean;
    survivorsRescued: number;
    bunkerLooted: boolean;
    docCollected: boolean;
    bossSpawned: boolean;
    bossDefeated: boolean;
  }>;
  rescuedSurvivorIds: string[];
  lootedBunkerIds: string[];
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  stamina: number;
  maxStamina: number;
  activeWeapon: WeaponId;
  weaponName: string;
  weaponShort: string;
  mag: number;
  magSize: number;
  reserve: number;
  reloading: boolean;
  sprinting: boolean;
  medkits: number;
  scrap: number;
  bioHerbs: number;
  bioCores: number;
  pulseCharges: number;
  xp: number;
  xpToNext: number;
  level: number;
  kills: number;
  score: number;
  timeSurvived: number;
  districtId: number;
  districtName: string;
  districtShort: string;
  districtStatus: DistrictStatus;
  districtInfection: number;
  liberatedCount: number;
  totalDistricts: number;
  cameraZoom: number;
  survivorsRescued: number;
  survivorsTotal: number;
  docsFound: number;
  docsTotal: number;
  dayPhaseLabel: string;
  clockText: string;
  weather: WeatherKind;
  launchActive: boolean;
  launchLabel: string;
  bannerText: string;
  bannerColor: string;
  prompt: InteractPrompt | null;
  activeDialogue: ActiveDialogueState | null;
  storyStage: number;
  storyTitle: string;
  storyHint: string;
  dodgeReady: boolean;
  meleeReady: boolean;
  boss: {
    name: string;
    hp: number;
    maxHp: number;
    telegraph: boolean;
    rage?: boolean;
    blueprintId?: string;
    monsterId?: string;
    category?: string;
    element?: MonsterElement;
    callsign?: string;
    rarity?: string;
  } | null;
  nearSafeHouse: boolean;
  raidDistrictName: string | null;
  safeHouseUpgrades: SafeHouseUpgradeState;
  turretCount: number;
  selectedSurvivorId: string;
  selectedSurvivorName: string;
  selectedSurvivorLevel: number;
  unlockedCount: number;
  discoveredCount: number;
  coins: number;
  shards: number;
  activeElement: MonsterElement;
  activeWeaponLevel: number;
  activeWeaponIsMelee: boolean;
  monsterDiscoveredCount: number;
  activeCompanionName: string | null;
  spiritOrbActive: boolean;
  potionCount: number;
  scrollReadyCount: number;
  claimableQuestsCount: number;
  skillCooldowns: {z: number; x: number; b: number};
}

export interface RunStats {
  score: number;
  kills: number;
  timeSurvived: number;
  liberated: number;
  survivors: number;
  won: boolean;
}
