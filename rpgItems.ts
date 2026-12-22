// tslint:disable
/* eslint-disable */
import {MonsterElement, ELEMENT_WEAKNESS_MAP} from './monsterDatabase';

export type RpgWeaponCategory =
  | 'pistol'
  | 'revolver'
  | 'smg'
  | 'assault_rifle'
  | 'shotgun'
  | 'sniper'
  | 'heavy'
  | 'sword'
  | 'axe'
  | 'spear'
  | 'bow'
  | 'magic'
  | 'experimental';

export type RpgRarity =
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'epic'
  | 'legendary'
  | 'mythic';

export type RpgWeaponId =
  | 'pistol'
  | 'smg'
  | 'shotgun'
  | 'bio_pulse'
  | 'revolver_44'
  | 'ak77_rifle'
  | 'valkyrie_burst'
  | 'm24_rail'
  | 'vulcan_cannon'
  | 'kurogane_katana'
  | 'ironclad_axe'
  | 'volt_spear'
  | 'shadowfang_bow'
  | 'ember_staff'
  | 'cryo_wand'
  | 'tempest_rod'
  | 'venom_blade'
  | 'solaris_lance'
  | 'abyssal_singularity'
  | 'frost_revolver'
  | 'plague_shotgun'
  | 'storm_carbine'
  | 'dawnbreaker_bow'
  | 'void_greatsword';

export interface RpgWeaponDef {
  id: RpgWeaponId;
  name: string;
  shortName: string;
  category: RpgWeaponCategory;
  element: MonsterElement;
  rarity: RpgRarity;
  damage: number;
  fireCooldown: number;
  reloadDuration: number;
  magSize: number;
  maxReserve: number;
  pellets: number;
  spreadRad: number;
  rangeTiles: number;
  speedTiles: number;
  knockback: number;
  piercing: boolean;
  isMelee: boolean;
  splashRadius?: number;
  chainCount?: number;
  slowSeconds?: number;
  poisonDps?: number;
  gravityPull?: boolean;
  color: string;
  tracerWidth: number;
  soundType: 'pistol' | 'smg' | 'shotgun' | 'bio' | 'melee' | 'bow' | 'magic' | 'heavy';
  specialAbility: string;
  description: string;
  price: number;
  unlockMethod: string;
}

export const RPG_RARITY_COLORS: Record<RpgRarity, string> = {
  common: '#94a3b8',
  uncommon: '#34d399',
  rare: '#38bdf8',
  epic: '#c084fc',
  legendary: '#f59e0b',
  mythic: '#fb7185',
};

export const RPG_WEAPON_ORDER: RpgWeaponId[] = [
  'pistol',
  'smg',
  'shotgun',
  'bio_pulse',
  'revolver_44',
  'ak77_rifle',
  'valkyrie_burst',
  'm24_rail',
  'vulcan_cannon',
  'kurogane_katana',
  'ironclad_axe',
  'volt_spear',
  'shadowfang_bow',
  'ember_staff',
  'cryo_wand',
  'tempest_rod',
  'venom_blade',
  'solaris_lance',
  'abyssal_singularity',
  'frost_revolver',
  'plague_shotgun',
  'storm_carbine',
  'dawnbreaker_bow',
  'void_greatsword',
];

export const RPG_WEAPONS: Record<RpgWeaponId, RpgWeaponDef> = {
  // --- Original 4 Preserved Weapons ---
  pistol: {
    id: 'pistol', name: 'M9 Tactical Pistol', shortName: 'M9', category: 'pistol',
    element: 'physical', rarity: 'common', damage: 26, fireCooldown: 0.21, reloadDuration: 1.0,
    magSize: 12, maxReserve: 120, pellets: 1, spreadRad: 0.04, rangeTiles: 9.5, speedTiles: 18,
    knockback: 0.22, piercing: false, isMelee: false, color: '#fef08a', tracerWidth: 2.5,
    soundType: 'pistol', specialAbility: 'Steady Aim', description: 'Reliable tactical sidearm with crisp reload.',
    price: 0, unlockMethod: 'Starter Gear',
  },
  smg: {
    id: 'smg', name: 'MP5-K SMG', shortName: 'MP5', category: 'smg',
    element: 'physical', rarity: 'uncommon', damage: 17, fireCooldown: 0.088, reloadDuration: 1.35,
    magSize: 30, maxReserve: 240, pellets: 1, spreadRad: 0.095, rangeTiles: 8.6, speedTiles: 19,
    knockback: 0.14, piercing: false, isMelee: false, color: '#fde047', tracerWidth: 2,
    soundType: 'smg', specialAbility: 'Rapid Suppression', description: 'High fire-rate SMG ideal for runner swarms.',
    price: 160, unlockMethod: 'Sgt. Ren / Bunkers / Shop',
  },
  shotgun: {
    id: 'shotgun', name: 'M870 Combat Shotgun', shortName: 'M870', category: 'shotgun',
    element: 'physical', rarity: 'rare', damage: 22, fireCooldown: 0.62, reloadDuration: 1.55,
    magSize: 6, maxReserve: 48, pellets: 6, spreadRad: 0.28, rangeTiles: 6.2, speedTiles: 17,
    knockback: 0.42, piercing: false, isMelee: false, color: '#fb923c', tracerWidth: 2.2,
    soundType: 'shotgun', specialAbility: 'Concussive Blast', description: '6-pellet spread that shoves back armored foes.',
    price: 240, unlockMethod: 'Bunkers / Armorer Vance',
  },
  bio_pulse: {
    id: 'bio_pulse', name: 'X-9 Bio-Pulse Rifle', shortName: 'X-9', category: 'experimental',
    element: 'lightning', rarity: 'legendary', damage: 58, fireCooldown: 0.26, reloadDuration: 1.4,
    magSize: 16, maxReserve: 128, pellets: 1, spreadRad: 0.025, rangeTiles: 12, speedTiles: 22,
    knockback: 0.34, piercing: true, isMelee: false, color: '#22d3ee', tracerWidth: 4,
    soundType: 'bio', specialAbility: 'Piercing Bio-Beam', description: 'Prototype piercing beam built in the Bio-Lab.',
    price: 680, unlockMethod: 'Bio-Lab Boss / Nomad Kael',
  },

  // --- New Expansion Arsenal (20 Distinct Weapons = 24 Total!) ---
  revolver_44: {
    id: 'revolver_44', name: '.44 Night Revolver', shortName: '.44', category: 'revolver',
    element: 'physical', rarity: 'uncommon', damage: 56, fireCooldown: 0.44, reloadDuration: 1.25,
    magSize: 6, maxReserve: 60, pellets: 1, spreadRad: 0.02, rangeTiles: 10.5, speedTiles: 21,
    knockback: 0.45, piercing: false, isMelee: false, color: '#fbbf24', tracerWidth: 3.2,
    soundType: 'pistol', specialAbility: 'Armor Buster', description: 'Heavy high-caliber cylinder revolver.',
    price: 140, unlockMethod: 'Armorer Vance',
  },
  ak77_rifle: {
    id: 'ak77_rifle', name: 'AK-77 Tactical Rifle', shortName: 'AK77', category: 'assault_rifle',
    element: 'physical', rarity: 'rare', damage: 30, fireCooldown: 0.135, reloadDuration: 1.4,
    magSize: 28, maxReserve: 220, pellets: 1, spreadRad: 0.05, rangeTiles: 10.8, speedTiles: 20,
    knockback: 0.22, piercing: false, isMelee: false, color: '#fde047', tracerWidth: 2.8,
    soundType: 'smg', specialAbility: 'Tactical Rhythm', description: 'Punchy all-range assault rifle.',
    price: 260, unlockMethod: 'Armorer Vance',
  },
  valkyrie_burst: {
    id: 'valkyrie_burst', name: 'Valkyrie Burst Rifle', shortName: 'VALK', category: 'assault_rifle',
    element: 'light', rarity: 'epic', damage: 24, fireCooldown: 0.34, reloadDuration: 1.3,
    magSize: 24, maxReserve: 192, pellets: 3, spreadRad: 0.035, rangeTiles: 11.2, speedTiles: 22,
    knockback: 0.18, piercing: false, isMelee: false, color: '#fef08a', tracerWidth: 2.8,
    soundType: 'smg', specialAbility: 'Radiant Tri-Burst', description: 'Three-round precision light-infused bursts.',
    price: 390, unlockMethod: 'Armorer Vance / Nomad Kael',
  },
  m24_rail: {
    id: 'm24_rail', name: 'M24 Rail Sniper', shortName: 'M24', category: 'sniper',
    element: 'lightning', rarity: 'epic', damage: 135, fireCooldown: 0.92, reloadDuration: 1.65,
    magSize: 5, maxReserve: 40, pellets: 1, spreadRad: 0.004, rangeTiles: 16, speedTiles: 30,
    knockback: 0.55, piercing: true, isMelee: false, color: '#38bdf8', tracerWidth: 3.6,
    soundType: 'bio', specialAbility: 'Full Line Pierce', description: 'Hyper-velocity piercing rail bolt.',
    price: 440, unlockMethod: 'Armorer Vance',
  },
  vulcan_cannon: {
    id: 'vulcan_cannon', name: 'Vulcan Mini-Cannon', shortName: 'VLCN', category: 'heavy',
    element: 'fire', rarity: 'legendary', damage: 21, fireCooldown: 0.068, reloadDuration: 2.2,
    magSize: 60, maxReserve: 360, pellets: 1, spreadRad: 0.12, rangeTiles: 9.8, speedTiles: 19,
    knockback: 0.2, piercing: false, isMelee: false, color: '#fb923c', tracerWidth: 2.8,
    soundType: 'heavy', specialAbility: 'Suppressive Storm', description: 'Rotary incendiary shredder.',
    price: 620, unlockMethod: 'Armorer Vance / Nomad Kael',
  },
  kurogane_katana: {
    id: 'kurogane_katana', name: 'Kurogane Katana', shortName: 'KTNA', category: 'sword',
    element: 'shadow', rarity: 'rare', damage: 64, fireCooldown: 0.29, reloadDuration: 0,
    magSize: 0, maxReserve: 0, pellets: 1, spreadRad: 0, rangeTiles: 2.55, speedTiles: 0,
    knockback: 0.5, piercing: true, isMelee: true, color: '#e879f9', tracerWidth: 4,
    soundType: 'melee', specialAbility: 'Wide Shadow Arc', description: 'Razor blade with sweeping melee arc.',
    price: 220, unlockMethod: 'Armorer Vance',
  },
  ironclad_axe: {
    id: 'ironclad_axe', name: 'Ironclad Battle Axe', shortName: 'AXE', category: 'axe',
    element: 'physical', rarity: 'rare', damage: 92, fireCooldown: 0.52, reloadDuration: 0,
    magSize: 0, maxReserve: 0, pellets: 1, spreadRad: 0, rangeTiles: 2.35, speedTiles: 0,
    knockback: 0.9, piercing: true, isMelee: true, color: '#cbd5e1', tracerWidth: 5,
    soundType: 'melee', specialAbility: 'Heavy Cleave', description: 'Crushing cleave with massive knockback.',
    price: 260, unlockMethod: 'Armorer Vance',
  },
  volt_spear: {
    id: 'volt_spear', name: 'Volt Pike Spear', shortName: 'PIKE', category: 'spear',
    element: 'lightning', rarity: 'epic', damage: 72, fireCooldown: 0.36, reloadDuration: 0,
    magSize: 0, maxReserve: 0, pellets: 1, spreadRad: 0, rangeTiles: 3.15, speedTiles: 0,
    knockback: 0.55, piercing: true, isMelee: true, chainCount: 2, color: '#fde047', tracerWidth: 3.4,
    soundType: 'melee', specialAbility: 'Arc Thrust', description: 'Long-reach electrified pike that chains arcs.',
    price: 360, unlockMethod: 'Armorer Vance / Oracle Nyx',
  },
  shadowfang_bow: {
    id: 'shadowfang_bow', name: 'Shadowfang Recurve Bow', shortName: 'BOW', category: 'bow',
    element: 'shadow', rarity: 'rare', damage: 76, fireCooldown: 0.48, reloadDuration: 0.85,
    magSize: 12, maxReserve: 96, pellets: 1, spreadRad: 0.015, rangeTiles: 13.5, speedTiles: 24,
    knockback: 0.3, piercing: true, isMelee: false, color: '#c084fc', tracerWidth: 2.6,
    soundType: 'bow', specialAbility: 'Silent Piercer', description: 'Quiet shadow arrows that pierce packs.',
    price: 280, unlockMethod: 'Armorer Vance',
  },
  ember_staff: {
    id: 'ember_staff', name: 'Ember Arc Staff', shortName: 'EMBR', category: 'magic',
    element: 'fire', rarity: 'epic', damage: 64, fireCooldown: 0.55, reloadDuration: 0,
    magSize: 0, maxReserve: 0, pellets: 1, spreadRad: 0.02, rangeTiles: 10.5, speedTiles: 15,
    knockback: 0.35, piercing: false, isMelee: false, splashRadius: 1.9, color: '#f97316', tracerWidth: 6,
    soundType: 'magic', specialAbility: 'Fireball Splash', description: 'Launches explosive ember orbs.',
    price: 380, unlockMethod: 'Oracle Nyx',
  },
  cryo_wand: {
    id: 'cryo_wand', name: 'Cryo Shard Wand', shortName: 'CRYO', category: 'magic',
    element: 'ice', rarity: 'epic', damage: 46, fireCooldown: 0.32, reloadDuration: 0,
    magSize: 0, maxReserve: 0, pellets: 1, spreadRad: 0.04, rangeTiles: 10.0, speedTiles: 18,
    knockback: 0.2, piercing: false, isMelee: false, slowSeconds: 2.5, color: '#38bdf8', tracerWidth: 4.5,
    soundType: 'magic', specialAbility: 'Frost Slow', description: 'Chills and slows monsters by 45%.',
    price: 360, unlockMethod: 'Oracle Nyx',
  },
  tempest_rod: {
    id: 'tempest_rod', name: 'Tempest Rod', shortName: 'TMPT', category: 'magic',
    element: 'lightning', rarity: 'legendary', damage: 52, fireCooldown: 0.42, reloadDuration: 0,
    magSize: 0, maxReserve: 0, pellets: 1, spreadRad: 0.02, rangeTiles: 10.5, speedTiles: 21,
    knockback: 0.16, piercing: false, isMelee: false, chainCount: 3, color: '#fde047', tracerWidth: 4,
    soundType: 'magic', specialAbility: 'Chain Lightning', description: 'Bolts jump up to 3 nearby foes.',
    price: 520, unlockMethod: 'Oracle Nyx',
  },
  venom_blade: {
    id: 'venom_blade', name: 'Venom Fang Blade', shortName: 'VNM', category: 'sword',
    element: 'poison', rarity: 'epic', damage: 58, fireCooldown: 0.28, reloadDuration: 0,
    magSize: 0, maxReserve: 0, pellets: 1, spreadRad: 0, rangeTiles: 2.5, speedTiles: 0,
    knockback: 0.35, piercing: true, isMelee: true, poisonDps: 18, color: '#4ade80', tracerWidth: 3.8,
    soundType: 'melee', specialAbility: 'Venom DoT', description: 'Inflicts lingering toxic corrosion.',
    price: 350, unlockMethod: 'Oracle Nyx / Armorer Vance',
  },
  solaris_lance: {
    id: 'solaris_lance', name: 'Solaris Relic Lance', shortName: 'SLRS', category: 'spear',
    element: 'light', rarity: 'legendary', damage: 96, fireCooldown: 0.46, reloadDuration: 0,
    magSize: 0, maxReserve: 0, pellets: 1, spreadRad: 0.01, rangeTiles: 12.0, speedTiles: 25,
    knockback: 0.42, piercing: true, isMelee: false, color: '#fef08a', tracerWidth: 5.5,
    soundType: 'bio', specialAbility: 'Radiant Lance', description: 'Piercing solar beam banishing shadow foes.',
    price: 610, unlockMethod: 'Oracle Nyx / Nomad Kael',
  },
  abyssal_singularity: {
    id: 'abyssal_singularity', name: 'Abyssal Singularity Cannon', shortName: 'ABYS', category: 'experimental',
    element: 'shadow', rarity: 'mythic', damage: 118, fireCooldown: 0.85, reloadDuration: 1.8,
    magSize: 4, maxReserve: 28, pellets: 1, spreadRad: 0, rangeTiles: 11.5, speedTiles: 12,
    knockback: -0.6, piercing: false, isMelee: false, splashRadius: 2.9, gravityPull: true, color: '#a855f7', tracerWidth: 8,
    soundType: 'heavy', specialAbility: 'Gravity Vortex', description: 'Legendary void orb pulls and crushes enemies.',
    price: 920, unlockMethod: 'Nomad Kael / Boss Drop',
  },
  frost_revolver: {
    id: 'frost_revolver', name: 'Glacier .357', shortName: 'GLCR', category: 'revolver',
    element: 'ice', rarity: 'rare', damage: 48, fireCooldown: 0.36, reloadDuration: 1.15,
    magSize: 6, maxReserve: 72, pellets: 1, spreadRad: 0.025, rangeTiles: 10.2, speedTiles: 21,
    knockback: 0.32, piercing: false, isMelee: false, slowSeconds: 1.8, color: '#7dd3fc', tracerWidth: 3.2,
    soundType: 'pistol', specialAbility: 'Cryo Round', description: 'Freezing revolver rounds slow stalkers.',
    price: 270, unlockMethod: 'Armorer Vance',
  },
  plague_shotgun: {
    id: 'plague_shotgun', name: 'Spore Scattergun', shortName: 'SPRG', category: 'shotgun',
    element: 'poison', rarity: 'epic', damage: 24, fireCooldown: 0.58, reloadDuration: 1.45,
    magSize: 6, maxReserve: 54, pellets: 6, spreadRad: 0.3, rangeTiles: 6.5, speedTiles: 17,
    knockback: 0.36, piercing: false, isMelee: false, poisonDps: 12, color: '#84cc16', tracerWidth: 2.5,
    soundType: 'shotgun', specialAbility: 'Toxic Pellets', description: 'Sprays venomous shrapnel cones.',
    price: 410, unlockMethod: 'Oracle Nyx',
  },
  storm_carbine: {
    id: 'storm_carbine', name: 'Stormbreaker Carbine', shortName: 'STRM', category: 'assault_rifle',
    element: 'lightning', rarity: 'epic', damage: 29, fireCooldown: 0.13, reloadDuration: 1.32,
    magSize: 30, maxReserve: 240, pellets: 1, spreadRad: 0.045, rangeTiles: 10.5, speedTiles: 21,
    knockback: 0.18, piercing: false, isMelee: false, chainCount: 1, color: '#fde047', tracerWidth: 2.6,
    soundType: 'smg', specialAbility: 'Spark Arc', description: 'Every shot arcs lightning nearby.',
    price: 460, unlockMethod: 'Armorer Vance / Nomad Kael',
  },
  dawnbreaker_bow: {
    id: 'dawnbreaker_bow', name: 'Dawnbreaker Longbow', shortName: 'DAWN', category: 'bow',
    element: 'light', rarity: 'legendary', damage: 108, fireCooldown: 0.52, reloadDuration: 0.75,
    magSize: 10, maxReserve: 90, pellets: 1, spreadRad: 0.008, rangeTiles: 14.5, speedTiles: 27,
    knockback: 0.42, piercing: true, isMelee: false, color: '#fef9c3', tracerWidth: 3.4,
    soundType: 'bow', specialAbility: 'Sun Arrow', description: 'Radiant piercing shafts shatter darkness.',
    price: 540, unlockMethod: 'Nomad Kael',
  },
  void_greatsword: {
    id: 'void_greatsword', name: 'Eclipse Voidblade', shortName: 'VOID', category: 'sword',
    element: 'shadow', rarity: 'mythic', damage: 124, fireCooldown: 0.42, reloadDuration: 0,
    magSize: 0, maxReserve: 0, pellets: 1, spreadRad: 0, rangeTiles: 3.1, speedTiles: 0,
    knockback: 0.72, piercing: true, isMelee: true, splashRadius: 1.6, color: '#c084fc', tracerWidth: 6,
    soundType: 'melee', specialAbility: 'Void Wave', description: 'Mythic greatsword cleaving reality arcs.',
    price: 840, unlockMethod: 'Nomad Kael / Boss Drop',
  },
};

export const WEAPON_CATEGORIES: RpgWeaponCategory[] = [
  'pistol', 'revolver', 'smg', 'assault_rifle', 'shotgun', 'sniper', 'heavy',
  'sword', 'axe', 'spear', 'bow', 'magic', 'experimental',
];

// ============================================================================
// MAGICAL EQUIPMENT (Armor, Rings, Artifacts/Cursed, Elemental Crystals)
// ============================================================================

export type EquipmentSlotKind = 'armor' | 'ring' | 'artifact' | 'crystal';

export interface EquipmentItemDef {
  id: string;
  name: string;
  slot: EquipmentSlotKind;
  rarity: RpgRarity;
  element: MonsterElement;
  price: number;
  isCursed?: boolean;
  bonusHp?: number;
  bonusArmor?: number;
  bonusDmgPct?: number;
  bonusSpeedPct?: number;
  bonusDefensePct?: number;
  bonusCritPct?: number;
  resistElement?: MonsterElement;
  infuseElement?: MonsterElement;
  description: string;
  color: string;
}

export const EQUIPMENT_ITEMS: EquipmentItemDef[] = [
  // Enchanted Armors
  {id: 'arm_tactical', name: 'Tactical Vest', slot: 'armor', rarity: 'common', element: 'physical', price: 0, bonusArmor: 20, bonusDefensePct: 0.08, description: 'Standard ballistic weave.', color: '#64748b'},
  {id: 'arm_ember', name: 'Emberplate', slot: 'armor', rarity: 'rare', element: 'fire', price: 210, bonusHp: 25, bonusArmor: 35, bonusDefensePct: 0.16, resistElement: 'fire', description: '+16% DEF · Resists Fire.', color: '#f97316'},
  {id: 'arm_frost', name: 'Frostweave Coat', slot: 'armor', rarity: 'rare', element: 'ice', price: 210, bonusHp: 20, bonusArmor: 30, bonusSpeedPct: 0.06, bonusDefensePct: 0.15, resistElement: 'ice', description: '+15% DEF · +6% SPD · Resists Ice.', color: '#38bdf8'},
  {id: 'arm_storm', name: 'Stormcarapace', slot: 'armor', rarity: 'epic', element: 'lightning', price: 320, bonusHp: 35, bonusArmor: 50, bonusDmgPct: 0.08, bonusDefensePct: 0.22, resistElement: 'lightning', description: '+22% DEF · +8% DMG · Resists Shock.', color: '#fde047'},
  {id: 'arm_shadow', name: 'Shadowcloak', slot: 'armor', rarity: 'epic', element: 'shadow', price: 340, bonusHp: 15, bonusArmor: 35, bonusSpeedPct: 0.12, bonusDefensePct: 0.2, resistElement: 'shadow', description: '+20% DEF · +12% SPD · Resists Shadow.', color: '#a855f7'},
  {id: 'arm_solaris', name: 'Solaris Aegis', slot: 'armor', rarity: 'legendary', element: 'light', price: 520, bonusHp: 55, bonusArmor: 75, bonusDmgPct: 0.12, bonusDefensePct: 0.28, resistElement: 'light', description: '+28% DEF · +55 HP · Radiant plate.', color: '#fef08a'},

  // Magical Rings
  {id: 'ring_pyro', name: 'Pyro Signet', slot: 'ring', rarity: 'rare', element: 'fire', price: 180, bonusDmgPct: 0.12, infuseElement: 'fire', description: '+12% DMG · Fire edge.', color: '#f97316'},
  {id: 'ring_glacial', name: 'Glacial Band', slot: 'ring', rarity: 'rare', element: 'ice', price: 180, bonusDefensePct: 0.1, bonusArmor: 20, resistElement: 'ice', description: '+10% DEF · +20 Armor.', color: '#38bdf8'},
  {id: 'ring_volt', name: 'Volt Coil Ring', slot: 'ring', rarity: 'epic', element: 'lightning', price: 260, bonusDmgPct: 0.14, bonusSpeedPct: 0.08, description: '+14% DMG · +8% SPD.', color: '#fde047'},
  {id: 'ring_venom', name: 'Venom Fang Ring', slot: 'ring', rarity: 'epic', element: 'poison', price: 250, bonusDmgPct: 0.15, resistElement: 'poison', description: '+15% DMG · Resists Poison.', color: '#4ade80'},
  {id: 'ring_eclipse', name: 'Eclipse Ring', slot: 'ring', rarity: 'legendary', element: 'shadow', price: 420, bonusDmgPct: 0.2, bonusCritPct: 0.15, description: '+20% DMG · +15% Crit.', color: '#c084fc'},
  {id: 'ring_dawn', name: 'Dawnstar Halo', slot: 'ring', rarity: 'mythic', element: 'light', price: 560, bonusHp: 35, bonusDmgPct: 0.18, bonusSpeedPct: 0.1, description: '+35 HP · +18% DMG · +10% SPD.', color: '#fef9c3'},

  // Ancient Artifacts & Cursed Objects
  {id: 'art_reliquary', name: 'Solar Reliquary', slot: 'artifact', rarity: 'legendary', element: 'light', price: 460, bonusHp: 40, bonusDefensePct: 0.12, resistElement: 'shadow', description: '+40 HP · Resists Shadow.', color: '#fbbf24'},
  {id: 'art_compass', name: 'Abyssal Compass', slot: 'artifact', rarity: 'epic', element: 'shadow', price: 320, bonusSpeedPct: 0.14, bonusCritPct: 0.1, description: '+14% SPD · +10% Crit.', color: '#38bdf8'},
  {id: 'art_void_idol', name: 'Cursed Void Idol', slot: 'artifact', rarity: 'mythic', element: 'shadow', price: 390, isCursed: true, bonusDmgPct: 0.34, bonusHp: -20, description: 'CURSED: +34% DMG, -20 Max HP!', color: '#fb7185'},
  {id: 'art_chrono', name: 'Chrono Hourglass', slot: 'artifact', rarity: 'legendary', element: 'lightning', price: 480, bonusSpeedPct: 0.15, bonusDmgPct: 0.12, description: '+15% SPD · +12% DMG.', color: '#fde047'},
  {id: 'art_bioheart', name: 'Bio-Heart Core', slot: 'artifact', rarity: 'epic', element: 'poison', price: 340, bonusHp: 50, bonusArmor: 20, description: '+50 Max HP · +20 Armor.', color: '#34d399'},

  // Elemental Crystals (infuse weapon attacks with element!)
  {id: 'cry_fire', name: 'Fire Crystal', slot: 'crystal', rarity: 'uncommon', element: 'fire', price: 130, bonusDmgPct: 0.1, infuseElement: 'fire', description: 'Infuses attacks with FIRE (1.5× vs Ice/Poison).', color: '#f97316'},
  {id: 'cry_ice', name: 'Ice Crystal', slot: 'crystal', rarity: 'uncommon', element: 'ice', price: 130, bonusDmgPct: 0.1, infuseElement: 'ice', description: 'Infuses attacks with ICE (1.5× vs Fire).', color: '#38bdf8'},
  {id: 'cry_lightning', name: 'Lightning Crystal', slot: 'crystal', rarity: 'rare', element: 'lightning', price: 160, bonusDmgPct: 0.12, infuseElement: 'lightning', description: 'Infuses attacks with SHOCK (1.5× vs Physical).', color: '#fde047'},
  {id: 'cry_poison', name: 'Venom Crystal', slot: 'crystal', rarity: 'rare', element: 'poison', price: 160, bonusDmgPct: 0.12, infuseElement: 'poison', description: 'Infuses attacks with POISON (1.5× vs Shock).', color: '#4ade80'},
  {id: 'cry_shadow', name: 'Shadow Crystal', slot: 'crystal', rarity: 'epic', element: 'shadow', price: 220, bonusDmgPct: 0.15, infuseElement: 'shadow', description: 'Infuses attacks with SHADOW (1.5× vs Light).', color: '#a855f7'},
  {id: 'cry_light', name: 'Light Crystal', slot: 'crystal', rarity: 'epic', element: 'light', price: 220, bonusDmgPct: 0.15, infuseElement: 'light', description: 'Infuses attacks with LIGHT (1.5× vs Shadow).', color: '#fef08a'},
];

export function getEquipmentById(id: string | undefined | null): EquipmentItemDef | undefined {
  if (!id) return undefined;
  return EQUIPMENT_ITEMS.find((e) => e.id === id);
}

// ============================================================================
// CONSUMABLES, POTIONS, SUMMON ORBS & ABILITY SCROLLS
// ============================================================================

export type ConsumableId =
  | 'crimson_potion'
  | 'aether_tonic'
  | 'summon_orb'
  | 'scroll_fire_nova'
  | 'scroll_frost_pulse'
  | 'scroll_chain_lightning'
  | 'scroll_shadow_step'
  | 'scroll_light_ward'
  | 'scroll_venom_cloud';

export interface ConsumableDef {
  id: ConsumableId;
  name: string;
  shortName: string;
  kind: 'potion' | 'summon' | 'scroll';
  element: MonsterElement;
  price: number;
  shardCost?: number;
  description: string;
  color: string;
}

export const CONSUMABLES: ConsumableDef[] = [
  {id: 'crimson_potion', name: 'Crimson Health Potion', shortName: 'HP POT', kind: 'potion', element: 'physical', price: 45, description: 'Instantly restores +65 HP.', color: '#fb7185'},
  {id: 'aether_tonic', name: 'Aether Stamina Tonic', shortName: 'TONIC', kind: 'potion', element: 'lightning', price: 35, description: 'Full Stamina + +35 Armor.', color: '#22d3ee'},
  {id: 'summon_orb', name: 'Summon Spirit Orb', shortName: 'ORB', kind: 'summon', element: 'light', price: 110, shardCost: 2, description: 'Summons an allied elemental orb firing bolts for 25s!', color: '#c084fc'},
  {id: 'scroll_fire_nova', name: 'Fire Nova Scroll', shortName: 'F-NOVA', kind: 'scroll', element: 'fire', price: 65, shardCost: 1, description: 'Blazing AoE ring burning nearby monsters.', color: '#f97316'},
  {id: 'scroll_frost_pulse', name: 'Frost Pulse Scroll', shortName: 'FROST', kind: 'scroll', element: 'ice', price: 65, shardCost: 1, description: 'Freezes & slows every nearby threat for 4s.', color: '#38bdf8'},
  {id: 'scroll_chain_lightning', name: 'Chain Lightning Scroll', shortName: 'STORM', kind: 'scroll', element: 'lightning', price: 75, shardCost: 1, description: 'Arcs bolts across up to 6 nearby monsters!', color: '#fde047'},
  {id: 'scroll_shadow_step', name: 'Shadow Step Scroll', shortName: 'S-STEP', kind: 'scroll', element: 'shadow', price: 60, shardCost: 1, description: 'Instant blink dash + 1.5s invulnerability.', color: '#a855f7'},
  {id: 'scroll_light_ward', name: 'Light Ward Scroll', shortName: 'WARD', kind: 'scroll', element: 'light', price: 70, shardCost: 1, description: '+80 Armor shield & +40 HP burst.', color: '#fef08a'},
  {id: 'scroll_venom_cloud', name: 'Venom Cloud Scroll', shortName: 'VENOM', kind: 'scroll', element: 'poison', price: 65, shardCost: 1, description: 'Poisons all nearby monsters heavily.', color: '#4ade80'},
];

export function getConsumableById(id: ConsumableId): ConsumableDef {
  return CONSUMABLES.find((c) => c.id === id) ?? CONSUMABLES[0];
}

// ============================================================================
// ELEMENTAL DAMAGE MULTIPLIER MATRIX
// ============================================================================

export function computeElementalMultiplier(
  attackElement: MonsterElement,
  targetElement: MonsterElement,
  targetWeakness?: MonsterElement,
  targetResistance?: MonsterElement,
): {mult: number; label: 'WEAK' | 'RESIST' | null} {
  if (attackElement === 'physical') return {mult: 1, label: null};
  const weakTo = targetWeakness ?? ELEMENT_WEAKNESS_MAP[targetElement];
  if (attackElement === weakTo) return {mult: 1.5, label: 'WEAK'};
  const resists = targetResistance ?? targetElement;
  if (attackElement === resists) return {mult: 0.72, label: 'RESIST'};
  return {mult: 1, label: null};
}

export function getWeaponUpgradeCost(currentLevel: number): {coins: number; scrap: number; shards: number} {
  const lv = Math.max(1, currentLevel);
  return {
    coins: 60 + lv * 45,
    scrap: 12 + lv * 8,
    shards: lv >= 4 ? Math.floor((lv - 2) / 2) : 0,
  };
}

export function getWeaponLevelMultiplier(level: number): number {
  return 1 + (Math.max(1, Math.min(10, level)) - 1) * 0.14;
}

export function computeEquipmentTotals(equipped: {
  armorId?: string | null;
  ringId?: string | null;
  artifactId?: string | null;
  crystalId?: string | null;
}): {
  bonusHp: number;
  bonusArmor: number;
  bonusDmgPct: number;
  bonusSpeedPct: number;
  bonusDefensePct: number;
  bonusCritPct: number;
  infuseElement: MonsterElement | null;
  resistElements: MonsterElement[];
} {
  let bonusHp = 0;
  let bonusArmor = 0;
  let bonusDmgPct = 0;
  let bonusSpeedPct = 0;
  let bonusDefensePct = 0;
  let bonusCritPct = 0;
  let infuseElement: MonsterElement | null = null;
  const resistElements: MonsterElement[] = [];

  for (const id of [equipped.armorId, equipped.ringId, equipped.artifactId, equipped.crystalId]) {
    const it = getEquipmentById(id);
    if (!it) continue;
    bonusHp += it.bonusHp ?? 0;
    bonusArmor += it.bonusArmor ?? 0;
    bonusDmgPct += it.bonusDmgPct ?? 0;
    bonusSpeedPct += it.bonusSpeedPct ?? 0;
    bonusDefensePct += it.bonusDefensePct ?? 0;
    bonusCritPct += it.bonusCritPct ?? 0;
    if (it.infuseElement) infuseElement = it.infuseElement;
    if (it.resistElement && !resistElements.includes(it.resistElement)) resistElements.push(it.resistElement);
  }
  return {
    bonusHp,
    bonusArmor,
    bonusDmgPct,
    bonusSpeedPct,
    bonusDefensePct: Math.min(0.65, bonusDefensePct),
    bonusCritPct: Math.min(0.6, bonusCritPct),
    infuseElement,
    resistElements,
  };
}
