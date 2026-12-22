// tslint:disable
/* eslint-disable */
import {MonsterElement} from './monsterDatabase';
import {ConsumableId, RpgWeaponId} from './rpgItems';

export type MerchantId = 'vance' | 'nyx' | 'vera' | 'taro' | 'kael';

export interface MerchantNpcDef {
  id: MerchantId;
  name: string;
  shortName: string;
  role: string;
  specialty: 'weapons' | 'magic' | 'armor' | 'blacksmith' | 'rare';
  districtId: number;
  wx: number;
  wy: number;
  coatColor: string;
  hairColor: string;
  accentColor: string;
  greeting: string;
  weaponStock: RpgWeaponId[];
  equipmentStock: string[];
  consumableStock: ConsumableId[];
}

/**
 * 5 Specialized Merchants & Blacksmith NPCs.
 * Armorer Vance (Weapons) and Master Forge Taro (Blacksmith) stand near
 * the starting Safe House hub in Residential Suburbs for instant access!
 */
export const MERCHANT_NPCS: MerchantNpcDef[] = [
  {
    id: 'vance',
    name: 'Armorer Vance',
    shortName: 'VANCE',
    role: 'Weapon Merchant',
    specialty: 'weapons',
    districtId: 1, // Starting Safe House hub (clear of monument worship arc!)
    wx: 52.2,
    wy: 15.0,
    coatColor: '#3f3f46',
    hairColor: '#1e293b',
    accentColor: '#f59e0b',
    greeting: 'Locked and loaded, Sergeant. Pick blades, bows, rifles, or heavy ordnance.',
    weaponStock: [
      'revolver_44', 'smg', 'shotgun', 'ak77_rifle', 'valkyrie_burst',
      'm24_rail', 'vulcan_cannon', 'kurogane_katana', 'ironclad_axe',
      'volt_spear', 'shadowfang_bow', 'frost_revolver', 'storm_carbine',
    ],
    equipmentStock: [],
    consumableStock: ['crimson_potion', 'aether_tonic'],
  },
  {
    id: 'taro',
    name: 'Master Forge Taro',
    shortName: 'TARO',
    role: 'Blacksmith & Crafting',
    specialty: 'blacksmith',
    districtId: 1, // Starting Safe House hub
    wx: 44.8,
    wy: 17.6,
    coatColor: '#7c2d12',
    hairColor: '#44403c',
    accentColor: '#fb923c',
    greeting: 'Bring me Coins, Scrap, and Shards — I will temper any weapon to Lv.10.',
    weaponStock: ['ironclad_axe', 'kurogane_katana'],
    equipmentStock: ['arm_ember', 'cry_fire'],
    consumableStock: ['scroll_fire_nova', 'crimson_potion'],
  },
  {
    id: 'nyx',
    name: 'Oracle Nyx',
    shortName: 'NYX',
    role: 'Magical Item Merchant',
    specialty: 'magic',
    districtId: 9, // Abandoned University
    wx: 49.4,
    wy: 80.2,
    coatColor: '#3b0764',
    hairColor: '#e879f9',
    accentColor: '#c084fc',
    greeting: 'Elemental crystals, cursed idols, scrolls, and spirit orbs — power demands price.',
    weaponStock: ['ember_staff', 'cryo_wand', 'tempest_rod', 'venom_blade', 'solaris_lance', 'plague_shotgun'],
    equipmentStock: [
      'ring_pyro', 'ring_glacial', 'ring_volt', 'ring_venom', 'ring_eclipse',
      'art_void_idol', 'art_compass', 'art_bioheart',
      'cry_fire', 'cry_ice', 'cry_lightning', 'cry_poison', 'cry_shadow', 'cry_light',
    ],
    consumableStock: [
      'summon_orb', 'scroll_fire_nova', 'scroll_frost_pulse',
      'scroll_chain_lightning', 'scroll_shadow_step', 'scroll_light_ward', 'scroll_venom_cloud',
    ],
  },
  {
    id: 'vera',
    name: 'Quartermaster Vera',
    shortName: 'VERA',
    role: 'Armor & Equipment Trader',
    specialty: 'armor',
    districtId: 2, // Military Base
    wx: 81.4,
    wy: 17.2,
    coatColor: '#1e3a5f',
    hairColor: '#94a3b8',
    accentColor: '#38bdf8',
    greeting: 'Outfitting survivors with elemental plates, vests, and tactical shields.',
    weaponStock: ['ak77_rifle', 'm24_rail'],
    equipmentStock: ['arm_ember', 'arm_frost', 'arm_storm', 'arm_shadow', 'arm_solaris', 'ring_glacial', 'art_reliquary'],
    consumableStock: ['aether_tonic', 'crimson_potion', 'scroll_light_ward'],
  },
  {
    id: 'kael',
    name: 'Nomad Kael',
    shortName: 'KAEL',
    role: 'Traveling Rare Merchant',
    specialty: 'rare',
    districtId: 6, // Shopping Mall
    wx: 79.4,
    wy: 45.8,
    coatColor: '#0f172a',
    hairColor: '#22d3ee',
    accentColor: '#22d3ee',
    greeting: 'Rotating relics from across the Dead Zone. Sell excess scrap or shards anytime.',
    weaponStock: ['bio_pulse', 'vulcan_cannon', 'solaris_lance', 'abyssal_singularity', 'dawnbreaker_bow', 'void_greatsword', 'valkyrie_burst', 'storm_carbine'],
    equipmentStock: ['ring_dawn', 'ring_eclipse', 'art_chrono', 'art_void_idol', 'arm_solaris', 'cry_shadow', 'cry_light'],
    consumableStock: ['summon_orb', 'scroll_chain_lightning', 'scroll_light_ward', 'crimson_potion'],
  },
];

export interface CompanionTemplate {
  id: string;
  name: string;
  role: 'medic' | 'soldier' | 'engineer' | 'mystic' | 'commander';
  element: MonsterElement;
  accentColor: string;
  coatColor: string;
  hairColor: string;
  damage: number;
  fireCooldown: number;
  rangeTiles: number;
  perkLabel: string;
  unlockCostCoins: number;
  blueprintId?: string;
}

export const STORY_COMPANIONS: CompanionTemplate[] = [
  {
    id: 'ally_hana',
    name: 'Dr. Hana Mori',
    role: 'medic',
    element: 'light',
    accentColor: '#2dd4bf',
    coatColor: '#e2f2f1',
    hairColor: '#cbd5e1',
    damage: 18,
    fireCooldown: 1.05,
    rangeTiles: 7.5,
    perkLabel: 'Heals +8 HP every 8s',
    unlockCostCoins: 0,
    blueprintId: 'SUR-0002',
  },
  {
    id: 'ally_ren',
    name: 'Sgt. Ren Takahashi',
    role: 'soldier',
    element: 'fire',
    accentColor: '#f59e0b',
    coatColor: '#3f4f3c',
    hairColor: '#1e242b',
    damage: 28,
    fireCooldown: 0.72,
    rangeTiles: 8.5,
    perkLabel: 'Incendiary burst rifle',
    unlockCostCoins: 90,
    blueprintId: 'SUR-0003',
  },
  {
    id: 'ally_leo',
    name: 'Leo Park',
    role: 'engineer',
    element: 'lightning',
    accentColor: '#38bdf8',
    coatColor: '#f59e0b',
    hairColor: '#9a4420',
    damage: 22,
    fireCooldown: 0.9,
    rangeTiles: 8.0,
    perkLabel: 'Shocks & slows threats',
    unlockCostCoins: 90,
    blueprintId: 'SUR-0005',
  },
  {
    id: 'ally_mira',
    name: 'Mira Sato',
    role: 'mystic',
    element: 'shadow',
    accentColor: '#c084fc',
    coatColor: '#241436',
    hairColor: '#3b0764',
    damage: 32,
    fireCooldown: 0.85,
    rangeTiles: 9.0,
    perkLabel: 'Piercing shadow bolts',
    unlockCostCoins: 140,
    blueprintId: 'SUR-0004',
  },
  {
    id: 'ally_victor',
    name: 'Cmdr. Victor Reyes',
    role: 'commander',
    element: 'light',
    accentColor: '#f43f5e',
    coatColor: '#261e2e',
    hairColor: '#475569',
    damage: 36,
    fireCooldown: 0.78,
    rangeTiles: 8.8,
    perkLabel: 'Radiant focus fire',
    unlockCostCoins: 180,
    blueprintId: 'SUR-0006',
  },
];

export function getCompanionById(id: string | null | undefined): CompanionTemplate | undefined {
  if (!id) return undefined;
  return STORY_COMPANIONS.find((c) => c.id === id);
}
