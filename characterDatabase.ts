// tslint:disable
/* eslint-disable */

export type CharacterCategory = 'survivor' | 'zombie' | 'mutant' | 'boss';

export type CharacterRarity =
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'epic'
  | 'legendary'
  | 'mythic';

export type FaceShape =
  | 'sharp'
  | 'oval'
  | 'square'
  | 'gaunt'
  | 'monstrous'
  | 'armored_skull'
  | 'split_jaw'
  | 'cratered'
  | 'horned'
  | 'crystalline'
  | 'cyclops'
  | 'plate_helm';

export type EyeStyle =
  | 'determined'
  | 'narrow'
  | 'wide'
  | 'glow_slit'
  | 'twin_predator'
  | 'empty_socket'
  | 'visor_bar'
  | 'compound'
  | 'asymmetric';

export type FaceFeature =
  | 'none'
  | 'scar_eye'
  | 'scar_cheek'
  | 'stitches'
  | 'fangs'
  | 'cracks'
  | 'cyber_line'
  | 'war_paint'
  | 'veins'
  | 'mandibles';

export type HairStyle =
  | 'spiky_swept'
  | 'bob_cut'
  | 'ponytail'
  | 'twin_tail'
  | 'undercut'
  | 'long_flowing'
  | 'braided'
  | 'mohawk'
  | 'hooded'
  | 'slick_back'
  | 'messy_shaggy'
  | 'helmet_crest'
  | 'bone_crown'
  | 'spore_halo'
  | 'dual_horns'
  | 'tattered_locks';

export type BodyBuild =
  | 'slim'
  | 'athletic'
  | 'stocky'
  | 'broad'
  | 'hunched'
  | 'lanky'
  | 'hulking'
  | 'colossal';

export type BodyPosture =
  | 'upright'
  | 'forward_lean'
  | 'crouched'
  | 'lurch'
  | 'towering';

export type MutationLimbs =
  | 'none'
  | 'dorsal_spines'
  | 'shoulder_crystals'
  | 'tendril_back'
  | 'arm_blade'
  | 'bio_sac'
  | 'bone_wings'
  | 'shield_carapace'
  | 'halo_cores';

export type OutfitStyle =
  | 'tactical_jacket'
  | 'medic_coat'
  | 'officer_trench'
  | 'riot_armor'
  | 'mechanic_vest'
  | 'hooded_parka'
  | 'hazmat_suit'
  | 'bomber_jacket'
  | 'stealth_bodysuit'
  | 'research_labcoat'
  | 'ragged_commuter'
  | 'torn_office_suit'
  | 'military_fatigues'
  | 'exosuit_frame'
  | 'chitin_plate'
  | 'industrial_apron';

export type AccessoryStyle =
  | 'none'
  | 'gas_mask'
  | 'tactical_visor'
  | 'brass_goggles'
  | 'eyepatch'
  | 'bandana_mask'
  | 'headset'
  | 'peaked_cap'
  | 'ballistic_helmet'
  | 'cracked_visor'
  | 'bio_respirator'
  | 'flowing_scarf'
  | 'halo_collar'
  | 'shoulder_lantern'
  | 'back_turret_pack'
  | 'torn_cape';

export type BackpackStyle =
  | 'none'
  | 'radio_pack'
  | 'med_pack'
  | 'ammo_drum'
  | 'jet_vent'
  | 'spore_tank'
  | 'cape_rig';

export type WeaponType =
  | 'pistol'
  | 'smg'
  | 'shotgun'
  | 'bio_rifle'
  | 'katana'
  | 'stun_baton'
  | 'claws'
  | 'bone_club'
  | 'tendril_whip'
  | 'bio_cannon'
  | 'hammer_arm'
  | 'twin_blades';

export type AnimStyle =
  | 'tactical_stride'
  | 'agile_dash'
  | 'heavy_march'
  | 'shamble'
  | 'frantic_sprint'
  | 'predator_stalk'
  | 'erratic_twitch'
  | 'colossus_stomp';

export type BehaviorArchetype =
  | 'balanced'
  | 'rusher'
  | 'flanker'
  | 'tank'
  | 'stalker'
  | 'berserker'
  | 'support'
  | 'commander';

export interface CharacterPerkBonus {
  maxHpPct?: number;
  maxHpFlat?: number;
  speedPct?: number;
  armorPct?: number;
  damagePct?: number;
  reloadPct?: number;
  staminaPct?: number;
}

export interface CharacterBlueprint {
  id: string;
  index: number;
  name: string;
  callsign: string;
  category: CharacterCategory;
  rarity: CharacterRarity;
  batch: number;
  featured: boolean;
  districtAffinity: number;

  // Face & Head DNA
  faceShape: FaceShape;
  eyeStyle: EyeStyle;
  eyeColor: string;
  skinColor: string;
  faceFeature: FaceFeature;

  // Hair / Crest DNA
  hairStyle: HairStyle;
  hairColor: string;
  hairHighlight: string;

  // Body Proportions & Silhouette DNA
  build: BodyBuild;
  heightScale: number;
  shoulderWidth: number;
  posture: BodyPosture;
  mutationLimbs: MutationLimbs;

  // Clothing / Armor DNA
  outfitStyle: OutfitStyle;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  armorTier: number;

  // Accessories & Masks DNA
  accessory: AccessoryStyle;
  backpack: BackpackStyle;

  // Weapon / Combat Equipment DNA
  weaponType: WeaponType;
  weaponColor: string;

  // Animation & Movement DNA
  animStyle: AnimStyle;
  speedMult: number;
  bobFreq: number;
  swayAmp: number;
  leanAngle: number;

  // Personality, Behavior & Progression
  personality: string;
  behavior: BehaviorArchetype;
  baseHp: number;
  baseSpeed: number;
  baseDamage: number;
  perkLabel: string;
  perk: CharacterPerkBonus;
  unlockCost: number;
  dnaSignature: string;
  /** Optional hint for matching existing game enemy roles */
  roleHint?: 'walker' | 'runner' | 'armored' | 'hunter' | 'mutant' | 'boss';
}

export interface CharacterProgressEntry {
  level: number;
  xp: number;
  kills: number;
}

export interface CharacterDatabaseStats {
  total: number;
  uniqueCount: number;
  duplicatesRemoved: number;
  featuredCount: number;
  batches: number;
  byCategory: Record<CharacterCategory, number>;
  byRarity: Record<CharacterRarity, number>;
}

export const CATEGORY_COUNTS: Record<CharacterCategory, number> = {
  survivor: 600,
  zombie: 500,
  mutant: 250,
  boss: 150,
};

export const DISTRICT_LABELS = [
  'Downtown',
  'Suburbs',
  'Mil Base',
  'Hospital',
  'Police HQ',
  'Metro',
  'Mall',
  'Factory',
  'Luxury',
  'University',
  'Forest',
  'Bio-Lab',
] as const;

export const RARITY_COLORS: Record<CharacterRarity, string> = {
  common: '#94a3b8',
  uncommon: '#34d399',
  rare: '#38bdf8',
  epic: '#c084fc',
  legendary: '#f59e0b',
  mythic: '#fb7185',
};

export const RARITY_ORDER: CharacterRarity[] = [
  'common',
  'uncommon',
  'rare',
  'epic',
  'legendary',
  'mythic',
];

export const STARTER_UNLOCKED_IDS = [
  'SUR-0001',
  'SUR-0002',
  'SUR-0003',
  'SUR-0004',
  'SUR-0005',
  'SUR-0006',
  'SUR-0007',
  'SUR-0008',
];

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

function pad4(n: number): string {
  return String(n).padStart(4, '0');
}

export function computeVisualDnaSignature(
  bp: Pick<
    CharacterBlueprint,
    | 'category'
    | 'faceShape'
    | 'eyeStyle'
    | 'faceFeature'
    | 'hairStyle'
    | 'hairColor'
    | 'build'
    | 'posture'
    | 'mutationLimbs'
    | 'outfitStyle'
    | 'primaryColor'
    | 'secondaryColor'
    | 'accentColor'
    | 'armorTier'
    | 'accessory'
    | 'backpack'
    | 'weaponType'
    | 'animStyle'
  >,
): string {
  return [
    bp.category[0],
    bp.faceShape,
    bp.eyeStyle,
    bp.faceFeature,
    bp.hairStyle,
    bp.hairColor,
    bp.build,
    bp.posture,
    bp.mutationLimbs,
    bp.outfitStyle,
    bp.primaryColor,
    bp.secondaryColor,
    bp.accentColor,
    bp.armorTier,
    bp.accessory,
    bp.backpack,
    bp.weaponType,
    bp.animStyle,
  ].join('|');
}

// ============================================================================
// COMBINATORIC PALETTES & GENE POOLS (Original Tactical Anime Aesthetic)
// ============================================================================

const SURVIVOR_FIRST = [
  'Kai', 'Hana', 'Ren', 'Mira', 'Leo', 'Victor', 'Sora', 'Reina', 'Kaito', 'Yuki',
  'Taro', 'Aoi', 'Jin', 'Rika', 'Haru', 'Nadia', 'Dante', 'Elena', 'Marcus', 'Lina',
  'Kenji', 'Mei', 'Cole', 'Maya', 'Nora', 'Devon', 'Tara', 'Claire', 'Owen', 'Akira',
  'Riku', 'Saki', 'Daiki', 'Emi', 'Fumiko', 'Goro', 'Hinata', 'Itsuki', 'Jun', 'Kira',
  'Liam', 'Mina', 'Naoki', 'Ori', 'Priya', 'Quinn', 'Ryuu', 'Shiori', 'Tessa', 'Uri',
  'Vera', 'Wren', 'Xander', 'Yuna', 'Zane', 'Arin', 'Bela', 'Cyrus', 'Daria', 'Ember',
  'Felix', 'Gina', 'Hugo', 'Iris', 'Juno', 'Kade', 'Lira', 'Milo', 'Nico', 'Opal',
];

const SURVIVOR_LAST = [
  'Vance', 'Mori', 'Takahashi', 'Sato', 'Park', 'Reyes', 'Hayashi', 'Kudo', 'Aoki', 'Bando',
  'Chen', 'Diaz', 'Endo', 'Fujita', 'Goto', 'Hoshino', 'Ito', 'Jinnai', 'Kato', 'Liao',
  'Matsuda', 'Nagai', 'Oda', 'Paz', 'Ramos', 'Sakai', 'Tanaka', 'Ueda', 'Vega', 'Wada',
  'Xue', 'Yamamoto', 'Zhou', 'Alvarez', 'Brooks', 'Cross', 'Drake', 'Ellis', 'Frost', 'Grant',
  'Hale', 'Ikeda', 'Kerr', 'Lowe', 'Mercer', 'Nash', 'Olsen', 'Price', 'Reed', 'Shaw',
  'Thorne', 'Voss', 'Ward', 'Yoon', 'Zeller', 'Sterling', 'Kurosaki', 'Shirai', 'Hasegawa', 'Okada',
];

const SURVIVOR_RANKS = [
  '', '', '', 'Pvt.', 'Cpl.', 'Sgt.', 'Lt.', 'Agent', 'Dr.', 'Spec.', 'Tech.', 'Medic', 'Scout',
];

const SURVIVOR_CALLSIGNS = [
  'Vanguard', 'Aegis', 'Cipher', 'Valkyrie', 'Ember', 'Prism', 'Ghost', 'Kestrel',
  'Nova', 'Warden', 'Vector', 'Sable', 'Spectre', 'Falcon', 'Pulse', 'Mirage',
  'Harbor', 'Cobalt', 'Strider', 'Beacon', 'Drift', 'Echo', 'Solace', 'Volt',
  'Rift', 'Quill', 'Onyx', 'Breeze', 'Anvil', 'Lancer', 'Sentinel', 'Spark',
];

const ZOMBIE_PREFIX = [
  'Hollow', 'Ashen', 'Pale', 'Riven', 'Dusk', 'Shattered', 'Withered', 'Blighted',
  'Silent', 'Twitching', 'Grim', 'Cinder', 'Cracked', 'Feral', 'Gloom', 'Night',
  'Alley', 'Subway', 'Precinct', 'Hospital', 'Factory', 'Ruined', 'Sunken', 'Mire',
  'Neon', 'Frost', 'Broken', 'Hollowed', 'Soot', 'Tattered', 'Lost', 'Dread',
];

const ZOMBIE_NOUN = [
  'Commuter', 'Walker', 'Sprinter', 'Lurker', 'Husker', 'Clerk', 'Guard', 'Orderly',
  'Runner', 'Breacher', 'Trooper', 'Drifter', 'Sentinel', 'Watchman', 'Stalker', 'Hound',
  'Crawler', 'Shriek', 'Cadaver', 'Revenant', 'Warden', 'Courier', 'Worker', 'Rioter',
  'Straggler', 'Ghoul', 'Prowler', 'Skirmisher', 'Biter', 'Husk', 'Phantom', 'Militant',
];

const MUTANT_PREFIX = [
  'Violet', 'Spore', 'Prism', 'Abyssal', 'Crystallic', 'Vein', 'Rift', 'Chitin',
  'Venom', 'Pulse', 'Blight', 'Biolume', 'Radiant', 'Thorny', 'Serrated', 'Gnarled',
  'Nocturne', 'Shifting', 'Fungal', 'Plasma', 'Sinuous', 'Arcane', 'Marrow', 'Obsidian',
];

const MUTANT_NOUN = [
  'Husk', 'Crawler', 'Fiend', 'Hound', 'Mantis', 'Weaver', 'Ripper', 'Spitter',
  'Stalker', 'Lurker', 'Brute', 'Scythe', 'Siren', 'Carapace', 'Ravager', 'Maw',
  'Horror', 'Abomination', 'Drifter', 'Vesper', 'Chimera', 'Thrasher', 'Juggernaut', 'Specter',
];

const BOSS_PREFIX = [
  'Apex', 'Crimson', 'Sovereign', 'Eclipse', 'Ironclad', 'Abyssal', 'Obsidian', 'Omega',
  'Prime', 'Valkyr', 'Cataclysm', 'Null', 'Monarch', 'Void', 'Overlord', 'Titan',
  'Nocturne', 'Dread', 'Archon', 'Aether', 'Storm', 'Nightfall', 'Solstice', 'Ruin',
];

const BOSS_TITLE = [
  'Bio-Colossus', 'Warden Tyrant', 'Reactor Titan', 'Ash Sovereign', 'Hive Matriarch',
  'Iron Leviathan', 'Prism Behemoth', 'Spore Emperor', 'Nightmare Engine', 'Crimson Juggernaut',
  'Bastion Crusher', 'Eclipse Herald', 'Chitin Dreadnought', 'Plague Architect', 'Apex Hunter',
  'Core Devourer', 'Gloom Sentinel', 'Pulse Ravager', 'Marrow Colossus', 'Rift Executioner',
];

const SURVIVOR_FACES: readonly FaceShape[] = ['sharp', 'oval', 'square', 'gaunt', 'plate_helm'];
const ZOMBIE_FACES: readonly FaceShape[] = ['gaunt', 'cratered', 'split_jaw', 'monstrous', 'armored_skull', 'square', 'sharp'];
const MUTANT_FACES: readonly FaceShape[] = ['monstrous', 'split_jaw', 'crystalline', 'horned', 'cyclops', 'cratered'];
const BOSS_FACES: readonly FaceShape[] = ['armored_skull', 'horned', 'crystalline', 'monstrous', 'cyclops', 'plate_helm', 'split_jaw'];

const SURVIVOR_EYES: readonly EyeStyle[] = ['determined', 'narrow', 'wide', 'visor_bar', 'asymmetric'];
const ZOMBIE_EYES: readonly EyeStyle[] = ['empty_socket', 'narrow', 'wide', 'glow_slit', 'asymmetric', 'twin_predator'];
const MUTANT_EYES: readonly EyeStyle[] = ['compound', 'glow_slit', 'twin_predator', 'asymmetric', 'empty_socket'];
const BOSS_EYES: readonly EyeStyle[] = ['glow_slit', 'twin_predator', 'visor_bar', 'compound', 'asymmetric'];

const SURVIVOR_FEATURES: readonly FaceFeature[] = ['none', 'none', 'scar_eye', 'scar_cheek', 'cyber_line', 'war_paint', 'stitches'];
const ZOMBIE_FEATURES: readonly FaceFeature[] = ['stitches', 'cracks', 'veins', 'fangs', 'scar_cheek', 'none', 'scar_eye'];
const MUTANT_FEATURES: readonly FaceFeature[] = ['veins', 'mandibles', 'cracks', 'fangs', 'cyber_line', 'stitches'];
const BOSS_FEATURES: readonly FaceFeature[] = ['cracks', 'mandibles', 'fangs', 'cyber_line', 'veins', 'war_paint', 'scar_eye'];

const SURVIVOR_HAIRS: readonly HairStyle[] = [
  'spiky_swept', 'bob_cut', 'ponytail', 'twin_tail', 'undercut',
  'long_flowing', 'braided', 'mohawk', 'hooded', 'slick_back', 'messy_shaggy', 'helmet_crest',
];
const ZOMBIE_HAIRS: readonly HairStyle[] = [
  'tattered_locks', 'messy_shaggy', 'undercut', 'bob_cut', 'slick_back',
  'mohawk', 'hooded', 'helmet_crest', 'spiky_swept', 'long_flowing',
];
const MUTANT_HAIRS: readonly HairStyle[] = [
  'bone_crown', 'spore_halo', 'dual_horns', 'tattered_locks', 'mohawk', 'helmet_crest', 'spiky_swept',
];
const BOSS_HAIRS: readonly HairStyle[] = [
  'bone_crown', 'dual_horns', 'spore_halo', 'helmet_crest', 'tattered_locks', 'spiky_swept',
];

const SURVIVOR_BUILDS: readonly BodyBuild[] = ['slim', 'athletic', 'stocky', 'broad'];
const ZOMBIE_BUILDS: readonly BodyBuild[] = ['slim', 'hunched', 'lanky', 'stocky', 'broad'];
const MUTANT_BUILDS: readonly BodyBuild[] = ['hunched', 'lanky', 'broad', 'hulking'];
const BOSS_BUILDS: readonly BodyBuild[] = ['hulking', 'colossal', 'broad'];

const SURVIVOR_POSTURES: readonly BodyPosture[] = ['upright', 'forward_lean'];
const ZOMBIE_POSTURES: readonly BodyPosture[] = ['lurch', 'forward_lean', 'crouched', 'upright'];
const MUTANT_POSTURES: readonly BodyPosture[] = ['crouched', 'forward_lean', 'lurch', 'towering'];
const BOSS_POSTURES: readonly BodyPosture[] = ['towering', 'forward_lean', 'upright'];

const SURVIVOR_MUTS: readonly MutationLimbs[] = ['none', 'none', 'none', 'none', 'arm_blade', 'halo_cores'];
const ZOMBIE_MUTS: readonly MutationLimbs[] = ['none', 'none', 'none', 'dorsal_spines', 'bio_sac', 'arm_blade'];
const MUTANT_MUTS: readonly MutationLimbs[] = ['dorsal_spines', 'shoulder_crystals', 'tendril_back', 'arm_blade', 'bio_sac', 'bone_wings'];
const BOSS_MUTS: readonly MutationLimbs[] = ['shoulder_crystals', 'bone_wings', 'dorsal_spines', 'tendril_back', 'shield_carapace', 'halo_cores', 'bio_sac'];

const SURVIVOR_OUTFITS: readonly OutfitStyle[] = [
  'tactical_jacket', 'medic_coat', 'officer_trench', 'riot_armor', 'mechanic_vest',
  'hooded_parka', 'hazmat_suit', 'bomber_jacket', 'stealth_bodysuit', 'research_labcoat',
  'military_fatigues', 'exosuit_frame',
];
const ZOMBIE_OUTFITS: readonly OutfitStyle[] = [
  'ragged_commuter', 'torn_office_suit', 'riot_armor', 'military_fatigues',
  'hazmat_suit', 'mechanic_vest', 'hooded_parka', 'industrial_apron', 'research_labcoat',
];
const MUTANT_OUTFITS: readonly OutfitStyle[] = [
  'chitin_plate', 'ragged_commuter', 'hazmat_suit', 'industrial_apron', 'stealth_bodysuit', 'torn_office_suit',
];
const BOSS_OUTFITS: readonly OutfitStyle[] = [
  'exosuit_frame', 'chitin_plate', 'riot_armor', 'officer_trench', 'industrial_apron', 'hazmat_suit',
];

const SURVIVOR_ACCESSORIES: readonly AccessoryStyle[] = [
  'none', 'gas_mask', 'tactical_visor', 'brass_goggles', 'eyepatch', 'bandana_mask',
  'headset', 'peaked_cap', 'ballistic_helmet', 'flowing_scarf', 'shoulder_lantern', 'back_turret_pack', 'torn_cape',
];
const ZOMBIE_ACCESSORIES: readonly AccessoryStyle[] = [
  'none', 'cracked_visor', 'gas_mask', 'ballistic_helmet', 'bandana_mask', 'bio_respirator', 'torn_cape', 'eyepatch', 'peaked_cap',
];
const MUTANT_ACCESSORIES: readonly AccessoryStyle[] = [
  'none', 'bio_respirator', 'cracked_visor', 'halo_collar', 'torn_cape', 'gas_mask', 'shoulder_lantern',
];
const BOSS_ACCESSORIES: readonly AccessoryStyle[] = [
  'halo_collar', 'cracked_visor', 'torn_cape', 'back_turret_pack', 'ballistic_helmet', 'bio_respirator', 'shoulder_lantern', 'tactical_visor',
];

const SURVIVOR_PACKS: readonly BackpackStyle[] = ['none', 'radio_pack', 'med_pack', 'ammo_drum', 'jet_vent', 'cape_rig'];
const ZOMBIE_PACKS: readonly BackpackStyle[] = ['none', 'none', 'radio_pack', 'spore_tank', 'ammo_drum'];
const MUTANT_PACKS: readonly BackpackStyle[] = ['none', 'spore_tank', 'jet_vent', 'cape_rig'];
const BOSS_PACKS: readonly BackpackStyle[] = ['spore_tank', 'jet_vent', 'cape_rig', 'ammo_drum', 'radio_pack'];

const SURVIVOR_WEAPONS: readonly WeaponType[] = ['pistol', 'smg', 'shotgun', 'bio_rifle', 'katana', 'stun_baton', 'twin_blades'];
const ZOMBIE_WEAPONS: readonly WeaponType[] = ['claws', 'bone_club', 'stun_baton', 'hammer_arm', 'tendril_whip'];
const MUTANT_WEAPONS: readonly WeaponType[] = ['claws', 'tendril_whip', 'bone_club', 'bio_cannon', 'twin_blades'];
const BOSS_WEAPONS: readonly WeaponType[] = ['bio_cannon', 'hammer_arm', 'twin_blades', 'tendril_whip', 'bone_club', 'katana'];

const SURVIVOR_ANIMS: readonly AnimStyle[] = ['tactical_stride', 'agile_dash', 'heavy_march'];
const ZOMBIE_ANIMS: readonly AnimStyle[] = ['shamble', 'frantic_sprint', 'erratic_twitch', 'heavy_march'];
const MUTANT_ANIMS: readonly AnimStyle[] = ['predator_stalk', 'erratic_twitch', 'frantic_sprint', 'shamble'];
const BOSS_ANIMS: readonly AnimStyle[] = ['colossus_stomp', 'heavy_march', 'predator_stalk'];

const SKIN_SURVIVOR = ['#fce0cc', '#f5cba7', '#e5b293', '#d49a73', '#b97e59', '#9c6443', '#f9d8c0', '#ecc2a1'];
const SKIN_ZOMBIE = ['#8ca382', '#9bb8b4', '#748a76', '#8d9b94', '#7f8978', '#9ea190', '#6d7f78', '#839187'];
const SKIN_MUTANT = ['#6d28d9', '#5b21b6', '#4c1d95', '#0e7490', '#1e1b4b', '#6b21a8', '#312e81', '#831843'];
const SKIN_BOSS = ['#4c1d95', '#3b0764', '#1e1b4b', '#450a0a', '#172554', '#31102f', '#27272a', '#0c4a6e'];

const HAIR_SURVIVOR = ['#1e293b', '#334155', '#0f172a', '#475569', '#cbd5e1', '#9a4420', '#7c2d12', '#3b0764', '#164e63', '#713f12', '#991b1b', '#e2e8f0'];
const HAIR_INFECTED = ['#1e242b', '#27272a', '#3f3f46', '#1e1b4b', '#3b0764', '#4a044e', '#083344', '#451a03', '#64748b', '#9f1239'];
const HAIR_HIGHLIGHT = ['#22d3ee', '#e11d48', '#f59e0b', '#c084fc', '#34d399', '#fb7185', '#fde047', '#60a5fa', '#e879f9', '#f8fafc'];

const OUTFIT_PRIMARY = [
  '#1e293b', '#22293e', '#283652', '#334155', '#3f4f3c', '#261e2e', '#1f2937',
  '#312e81', '#3b0764', '#450a0a', '#134e4a', '#1e3a5f', '#422006', '#27272a',
  '#4c1d95', '#0f172a', '#3f3f46', '#7f1d1d', '#0c4a6e', '#14532d',
];
const OUTFIT_SECONDARY = [
  '#3a4654', '#475569', '#64748b', '#111827', '#0f172a', '#52525b', '#78350f',
  '#581c87', '#1e293b', '#365314', '#881337', '#155e75', '#d6d3d1', '#b45309',
];
const ACCENT_NEON = [
  '#22d3ee', '#e11d48', '#f59e0b', '#7c3aed', '#10b981', '#38bdf8', '#fb7185',
  '#c084fc', '#fbbf24', '#34d399', '#f97316', '#e879f9', '#60a5fa', '#f43f5e',
];
const WEAPON_COLORS = [
  '#475569', '#334155', '#64748b', '#92400e', '#1e1b4b', '#22d3ee', '#e11d48', '#f59e0b', '#c084fc',
];

const PERSONALITIES: Record<CharacterCategory, readonly string[]> = {
  survivor: [
    'Stoic Tactician', 'Field Medic', 'Lone Scout', 'Iron Vanguard', 'Tech Savant',
    'CalmMarksman', 'Frontline Mentor', 'QuietDecoder', 'Street Survivor', 'Squad Captain',
  ].map((s) => s.replace(/([a-z])([A-Z])/g, '$1 $2')),
  zombie: [
    'Relentless Walker', 'Pack Sprinters', 'Mindless Brute', 'Nocturnal Drifter', 'Corner Ambusher', 'Feral Lurcher',
  ],
  mutant: [
    'Relentless Stalker', 'Pack Flanker', 'Acid Ambush', 'Volatile Prowler', 'Bio-Resonant Hunter', 'Feral Predator',
  ],
  boss: [
    'Siege Breaker', 'Apex Hunter', 'Zone Tyrant', 'Cataclysm Engine', 'Nightmare Warden', 'Ruin Sovereign',
  ],
};

const BEHAVIORS: Record<CharacterCategory, readonly BehaviorArchetype[]> = {
  survivor: ['balanced', 'support', 'commander', 'flanker', 'stalker'],
  zombie: ['rusher', 'balanced', 'tank', 'flanker'],
  mutant: ['flanker', 'stalker', 'berserker', 'rusher'],
  boss: ['tank', 'berserker', 'commander', 'rusher'],
};

const PERK_TEMPLATES: Array<{label: string; perk: CharacterPerkBonus}> = [
  {label: '+10% Reload', perk: {reloadPct: 0.1}},
  {label: '+8% Speed', perk: {speedPct: 0.08}},
  {label: '+15 Max HP', perk: {maxHpFlat: 15}},
  {label: '+12% Armor', perk: {armorPct: 0.12}},
  {label: '+10% Damage', perk: {damagePct: 0.1}},
  {label: '+12% Stamina', perk: {staminaPct: 0.12}},
  {label: '+10% HP & +5% DMG', perk: {maxHpPct: 0.1, damagePct: 0.05}},
  {label: '+6% Speed & +8% Reload', perk: {speedPct: 0.06, reloadPct: 0.08}},
];

function rollRarity(rng: () => number, category: CharacterCategory, indexInCat: number): CharacterRarity {
  if (category === 'boss') {
    const r = rng();
    if (indexInCat < 4 || r < 0.16) return 'mythic';
    if (r < 0.44) return 'legendary';
    if (r < 0.78) return 'epic';
    return 'rare';
  }
  if (category === 'mutant') {
    const r = rng();
    if (r < 0.06) return 'mythic';
    if (r < 0.2) return 'legendary';
    if (r < 0.48) return 'epic';
    if (r < 0.8) return 'rare';
    return 'uncommon';
  }
  const r = rng();
  if (r < 0.03) return 'mythic';
  if (r < 0.1) return 'legendary';
  if (r < 0.24) return 'epic';
  if (r < 0.46) return 'rare';
  if (r < 0.74) return 'uncommon';
  return 'common';
}

function rarityCost(rarity: CharacterRarity, category: CharacterCategory): number {
  if (category !== 'survivor') return 0;
  switch (rarity) {
    case 'common': return 25;
    case 'uncommon': return 45;
    case 'rare': return 80;
    case 'epic': return 130;
    case 'legendary': return 200;
    case 'mythic': return 300;
  }
}

function rarityMult(rarity: CharacterRarity): number {
  switch (rarity) {
    case 'common': return 1.0;
    case 'uncommon': return 1.08;
    case 'rare': return 1.16;
    case 'epic': return 1.25;
    case 'legendary': return 1.36;
    case 'mythic': return 1.48;
  }
}

// ============================================================================
// 20 FLAGSHIP HAND-TUNED SIGNATURE ENTRIES (featured: true)
// ============================================================================

function makeFlagship(partial: Omit<CharacterBlueprint, 'dnaSignature'>): CharacterBlueprint {
  const dnaSignature = computeVisualDnaSignature(partial);
  return {...partial, dnaSignature};
}

const FLAGSHIP_ENTRIES: CharacterBlueprint[] = [
  // --- 8 FLAGSHIP HUMAN SURVIVORS ---
  makeFlagship({
    id: 'SUR-0001',
    index: 1,
    name: 'Sgt. Kai Vance',
    callsign: 'VANGUARD',
    category: 'survivor',
    rarity: 'legendary',
    batch: 0,
    featured: true,
    districtAffinity: 1,
    faceShape: 'sharp',
    eyeStyle: 'determined',
    eyeColor: '#38bdf8',
    skinColor: '#fce0cc',
    faceFeature: 'scar_cheek',
    hairStyle: 'spiky_swept',
    hairColor: '#1e293b',
    hairHighlight: '#67e8f9',
    build: 'athletic',
    heightScale: 1.02,
    shoulderWidth: 1.04,
    posture: 'upright',
    mutationLimbs: 'none',
    outfitStyle: 'tactical_jacket',
    primaryColor: '#22293e',
    secondaryColor: '#3a4654',
    accentColor: '#e11d48',
    armorTier: 2,
    accessory: 'flowing_scarf',
    backpack: 'radio_pack',
    weaponType: 'pistol',
    weaponColor: '#475569',
    animStyle: 'tactical_stride',
    speedMult: 1.0,
    bobFreq: 1.0,
    swayAmp: 1.0,
    leanAngle: 0.08,
    personality: 'Stoic Tactician',
    behavior: 'balanced',
    baseHp: 100,
    baseSpeed: 100,
    baseDamage: 100,
    perkLabel: '+8% Speed & +6% DMG',
    perk: {speedPct: 0.08, damagePct: 0.06},
    unlockCost: 0,
  }),
  makeFlagship({
    id: 'SUR-0002',
    index: 2,
    name: 'Dr. Hana Mori',
    callsign: 'TRIAGE',
    category: 'survivor',
    rarity: 'epic',
    batch: 0,
    featured: true,
    districtAffinity: 3,
    faceShape: 'oval',
    eyeStyle: 'wide',
    eyeColor: '#2dd4bf',
    skinColor: '#fae2d0',
    faceFeature: 'none',
    hairStyle: 'bob_cut',
    hairColor: '#cbd5e1',
    hairHighlight: '#2dd4bf',
    build: 'slim',
    heightScale: 0.96,
    shoulderWidth: 0.92,
    posture: 'upright',
    mutationLimbs: 'none',
    outfitStyle: 'medic_coat',
    primaryColor: '#dbeafe',
    secondaryColor: '#0f766e',
    accentColor: '#2dd4bf',
    armorTier: 1,
    accessory: 'headset',
    backpack: 'med_pack',
    weaponType: 'smg',
    weaponColor: '#64748b',
    animStyle: 'agile_dash',
    speedMult: 1.04,
    bobFreq: 1.08,
    swayAmp: 0.95,
    leanAngle: 0.05,
    personality: 'Field Medic',
    behavior: 'support',
    baseHp: 110,
    baseSpeed: 104,
    baseDamage: 92,
    perkLabel: '+20 Max HP & +10% Reload',
    perk: {maxHpFlat: 20, reloadPct: 0.1},
    unlockCost: 0,
  }),
  makeFlagship({
    id: 'SUR-0003',
    index: 3,
    name: 'Sgt. Ren Takahashi',
    callsign: 'BASTION',
    category: 'survivor',
    rarity: 'epic',
    batch: 0,
    featured: true,
    districtAffinity: 4,
    faceShape: 'square',
    eyeStyle: 'narrow',
    eyeColor: '#f59e0b',
    skinColor: '#ebc09e',
    faceFeature: 'scar_eye',
    hairStyle: 'undercut',
    hairColor: '#1e242b',
    hairHighlight: '#f59e0b',
    build: 'broad',
    heightScale: 1.05,
    shoulderWidth: 1.12,
    posture: 'upright',
    mutationLimbs: 'none',
    outfitStyle: 'riot_armor',
    primaryColor: '#3f4f3c',
    secondaryColor: '#475748',
    accentColor: '#f59e0b',
    armorTier: 3,
    accessory: 'bandana_mask',
    backpack: 'ammo_drum',
    weaponType: 'shotgun',
    weaponColor: '#92400e',
    animStyle: 'heavy_march',
    speedMult: 0.95,
    bobFreq: 0.88,
    swayAmp: 0.78,
    leanAngle: 0.04,
    personality: 'Iron Vanguard',
    behavior: 'tank',
    baseHp: 128,
    baseSpeed: 95,
    baseDamage: 112,
    perkLabel: '+18% Armor & +10% DMG',
    perk: {armorPct: 0.18, damagePct: 0.1},
    unlockCost: 0,
  }),
  makeFlagship({
    id: 'SUR-0004',
    index: 4,
    name: 'Mira Sato',
    callsign: 'VESPER',
    category: 'survivor',
    rarity: 'legendary',
    batch: 0,
    featured: true,
    districtAffinity: 9,
    faceShape: 'oval',
    eyeStyle: 'narrow',
    eyeColor: '#c084fc',
    skinColor: '#f9e2d2',
    faceFeature: 'cyber_line',
    hairStyle: 'long_flowing',
    hairColor: '#3b0764',
    hairHighlight: '#22d3ee',
    build: 'slim',
    heightScale: 0.98,
    shoulderWidth: 0.9,
    posture: 'forward_lean',
    mutationLimbs: 'halo_cores',
    outfitStyle: 'stealth_bodysuit',
    primaryColor: '#241436',
    secondaryColor: '#581c87',
    accentColor: '#c084fc',
    armorTier: 2,
    accessory: 'tactical_visor',
    backpack: 'cape_rig',
    weaponType: 'bio_rifle',
    weaponColor: '#1e1b4b',
    animStyle: 'agile_dash',
    speedMult: 1.08,
    bobFreq: 1.12,
    swayAmp: 1.2,
    leanAngle: 0.12,
    personality: 'Quiet Decoder',
    behavior: 'stalker',
    baseHp: 98,
    baseSpeed: 108,
    baseDamage: 118,
    perkLabel: '+12% DMG & +10% Stamina',
    perk: {damagePct: 0.12, staminaPct: 0.1},
    unlockCost: 0,
  }),
  makeFlagship({
    id: 'SUR-0005',
    index: 5,
    name: 'Leo Park',
    callsign: 'CIRCUIT',
    category: 'survivor',
    rarity: 'rare',
    batch: 0,
    featured: true,
    districtAffinity: 7,
    faceShape: 'sharp',
    eyeStyle: 'wide',
    eyeColor: '#38bdf8',
    skinColor: '#f5cfa8',
    faceFeature: 'war_paint',
    hairStyle: 'messy_shaggy',
    hairColor: '#9a4420',
    hairHighlight: '#fbbf24',
    build: 'stocky',
    heightScale: 0.95,
    shoulderWidth: 1.0,
    posture: 'forward_lean',
    mutationLimbs: 'none',
    outfitStyle: 'mechanic_vest',
    primaryColor: '#f59e0b',
    secondaryColor: '#18181b',
    accentColor: '#38bdf8',
    armorTier: 2,
    accessory: 'brass_goggles',
    backpack: 'jet_vent',
    weaponType: 'stun_baton',
    weaponColor: '#f59e0b',
    animStyle: 'tactical_stride',
    speedMult: 1.02,
    bobFreq: 1.04,
    swayAmp: 0.92,
    leanAngle: 0.06,
    personality: 'Tech Savant',
    behavior: 'support',
    baseHp: 106,
    baseSpeed: 102,
    baseDamage: 100,
    perkLabel: '+16% Reload & +10% Stamina',
    perk: {reloadPct: 0.16, staminaPct: 0.1},
    unlockCost: 0,
  }),
  makeFlagship({
    id: 'SUR-0006',
    index: 6,
    name: 'Cmdr. Victor Reyes',
    callsign: 'ECLIPSE',
    category: 'survivor',
    rarity: 'mythic',
    batch: 0,
    featured: true,
    districtAffinity: 2,
    faceShape: 'square',
    eyeStyle: 'determined',
    eyeColor: '#f43f5e',
    skinColor: '#c98e68',
    faceFeature: 'scar_eye',
    hairStyle: 'slick_back',
    hairColor: '#475569',
    hairHighlight: '#f43f5e',
    build: 'broad',
    heightScale: 1.07,
    shoulderWidth: 1.15,
    posture: 'upright',
    mutationLimbs: 'none',
    outfitStyle: 'officer_trench',
    primaryColor: '#261e2e',
    secondaryColor: '#be123c',
    accentColor: '#fbbf24',
    armorTier: 3,
    accessory: 'peaked_cap',
    backpack: 'cape_rig',
    weaponType: 'katana',
    weaponColor: '#e11d48',
    animStyle: 'heavy_march',
    speedMult: 1.02,
    bobFreq: 0.94,
    swayAmp: 1.05,
    leanAngle: 0.05,
    personality: 'Squad Captain',
    behavior: 'commander',
    baseHp: 135,
    baseSpeed: 102,
    baseDamage: 122,
    perkLabel: '+15% HP & +12% DMG',
    perk: {maxHpPct: 0.15, damagePct: 0.12},
    unlockCost: 0,
  }),
  makeFlagship({
    id: 'SUR-0007',
    index: 7,
    name: 'Lt. Sora Hayashi',
    callsign: 'KESTREL',
    category: 'survivor',
    rarity: 'rare',
    batch: 0,
    featured: true,
    districtAffinity: 0,
    faceShape: 'sharp',
    eyeStyle: 'narrow',
    eyeColor: '#22d3ee',
    skinColor: '#f7d6be',
    faceFeature: 'none',
    hairStyle: 'ponytail',
    hairColor: '#0f172a',
    hairHighlight: '#22d3ee',
    build: 'athletic',
    heightScale: 0.99,
    shoulderWidth: 0.96,
    posture: 'forward_lean',
    mutationLimbs: 'none',
    outfitStyle: 'bomber_jacket',
    primaryColor: '#1e3a5f',
    secondaryColor: '#334155',
    accentColor: '#22d3ee',
    armorTier: 1,
    accessory: 'eyepatch',
    backpack: 'radio_pack',
    weaponType: 'smg',
    weaponColor: '#334155',
    animStyle: 'agile_dash',
    speedMult: 1.1,
    bobFreq: 1.15,
    swayAmp: 1.1,
    leanAngle: 0.11,
    personality: 'Lone Scout',
    behavior: 'flanker',
    baseHp: 96,
    baseSpeed: 110,
    baseDamage: 104,
    perkLabel: '+12% Speed & +8% Reload',
    perk: {speedPct: 0.12, reloadPct: 0.08},
    unlockCost: 0,
  }),
  makeFlagship({
    id: 'SUR-0008',
    index: 8,
    name: 'Agent Reina Kudo',
    callsign: 'SPECTRE',
    category: 'survivor',
    rarity: 'epic',
    batch: 0,
    featured: true,
    districtAffinity: 5,
    faceShape: 'oval',
    eyeStyle: 'visor_bar',
    eyeColor: '#fb7185',
    skinColor: '#ecd1be',
    faceFeature: 'cyber_line',
    hairStyle: 'twin_tail',
    hairColor: '#1e1b4b',
    hairHighlight: '#fb7185',
    build: 'slim',
    heightScale: 0.94,
    shoulderWidth: 0.92,
    posture: 'forward_lean',
    mutationLimbs: 'none',
    outfitStyle: 'hooded_parka',
    primaryColor: '#1f2937',
    secondaryColor: '#881337',
    accentColor: '#22d3ee',
    armorTier: 2,
    accessory: 'gas_mask',
    backpack: 'jet_vent',
    weaponType: 'twin_blades',
    weaponColor: '#22d3ee',
    animStyle: 'agile_dash',
    speedMult: 1.12,
    bobFreq: 1.18,
    swayAmp: 1.15,
    leanAngle: 0.12,
    personality: 'Street Survivor',
    behavior: 'flanker',
    baseHp: 102,
    baseSpeed: 112,
    baseDamage: 110,
    perkLabel: '+15% Stamina & +10% Speed',
    perk: {staminaPct: 0.15, speedPct: 0.1},
    unlockCost: 0,
  }),

  // --- 4 FLAGSHIP ZOMBIES ---
  makeFlagship({
    id: 'ZOM-0001',
    index: 1,
    name: 'Hollow Commuter',
    callsign: 'WALKER-01',
    category: 'zombie',
    rarity: 'common',
    batch: 0,
    featured: true,
    districtAffinity: 0,
    faceShape: 'gaunt',
    eyeStyle: 'empty_socket',
    eyeColor: '#fef08a',
    skinColor: '#8ca382',
    faceFeature: 'stitches',
    hairStyle: 'messy_shaggy',
    hairColor: '#27272a',
    hairHighlight: '#64748b',
    build: 'hunched',
    heightScale: 1.0,
    shoulderWidth: 0.96,
    posture: 'lurch',
    mutationLimbs: 'none',
    outfitStyle: 'torn_office_suit',
    primaryColor: '#4f433b',
    secondaryColor: '#9f1239',
    accentColor: '#fbbf24',
    armorTier: 0,
    accessory: 'none',
    backpack: 'none',
    weaponType: 'claws',
    weaponColor: '#8ca382',
    animStyle: 'shamble',
    speedMult: 0.96,
    bobFreq: 0.9,
    swayAmp: 0.85,
    leanAngle: 0.14,
    personality: 'Relentless Walker',
    behavior: 'balanced',
    baseHp: 56,
    baseSpeed: 1.52,
    baseDamage: 13,
    perkLabel: 'Street Swarm',
    perk: {},
    unlockCost: 0,
    roleHint: 'walker',
  }),
  makeFlagship({
    id: 'ZOM-0002',
    index: 2,
    name: 'Neon Alley Sprinter',
    callsign: 'RUNNER-01',
    category: 'zombie',
    rarity: 'uncommon',
    batch: 0,
    featured: true,
    districtAffinity: 5,
    faceShape: 'split_jaw',
    eyeStyle: 'glow_slit',
    eyeColor: '#ff385c',
    skinColor: '#9bb8b4',
    faceFeature: 'veins',
    hairStyle: 'tattered_locks',
    hairColor: '#1e1b4b',
    hairHighlight: '#e11d48',
    build: 'lanky',
    heightScale: 0.97,
    shoulderWidth: 0.88,
    posture: 'forward_lean',
    mutationLimbs: 'none',
    outfitStyle: 'ragged_commuter',
    primaryColor: '#334155',
    secondaryColor: '#111827',
    accentColor: '#e11d48',
    armorTier: 0,
    accessory: 'bandana_mask',
    backpack: 'none',
    weaponType: 'claws',
    weaponColor: '#e11d48',
    animStyle: 'frantic_sprint',
    speedMult: 1.15,
    bobFreq: 1.38,
    swayAmp: 1.15,
    leanAngle: 0.24,
    personality: 'Pack Sprinters',
    behavior: 'rusher',
    baseHp: 42,
    baseSpeed: 2.85,
    baseDamage: 12,
    perkLabel: 'Fast Lunge',
    perk: {},
    unlockCost: 0,
    roleHint: 'runner',
  }),
  makeFlagship({
    id: 'ZOM-0003',
    index: 3,
    name: 'Iron Wall Breacher',
    callsign: 'ARMOR-01',
    category: 'zombie',
    rarity: 'rare',
    batch: 0,
    featured: true,
    districtAffinity: 2,
    faceShape: 'armored_skull',
    eyeStyle: 'visor_bar',
    eyeColor: '#fbbf24',
    skinColor: '#748a76',
    faceFeature: 'cracks',
    hairStyle: 'helmet_crest',
    hairColor: '#33422d',
    hairHighlight: '#22d3ee',
    build: 'broad',
    heightScale: 1.12,
    shoulderWidth: 1.22,
    posture: 'upright',
    mutationLimbs: 'shield_carapace',
    outfitStyle: 'riot_armor',
    primaryColor: '#475940',
    secondaryColor: '#657c5b',
    accentColor: '#22d3ee',
    armorTier: 3,
    accessory: 'cracked_visor',
    backpack: 'ammo_drum',
    weaponType: 'stun_baton',
    weaponColor: '#475569',
    animStyle: 'heavy_march',
    speedMult: 0.88,
    bobFreq: 0.8,
    swayAmp: 0.6,
    leanAngle: 0.05,
    personality: 'Mindless Brute',
    behavior: 'tank',
    baseHp: 152,
    baseSpeed: 1.48,
    baseDamage: 18,
    perkLabel: 'Ballistic Plating',
    perk: {},
    unlockCost: 0,
    roleHint: 'armored',
  }),
  makeFlagship({
    id: 'ZOM-0004',
    index: 4,
    name: 'Nocturne Stalker',
    callsign: 'HUNTER-01',
    category: 'zombie',
    rarity: 'epic',
    batch: 0,
    featured: true,
    districtAffinity: 10,
    faceShape: 'horned',
    eyeStyle: 'twin_predator',
    eyeColor: '#22d3ee',
    skinColor: '#1e1b4b',
    faceFeature: 'fangs',
    hairStyle: 'dual_horns',
    hairColor: '#0f172a',
    hairHighlight: '#22d3ee',
    build: 'lanky',
    heightScale: 1.09,
    shoulderWidth: 0.96,
    posture: 'crouched',
    mutationLimbs: 'dorsal_spines',
    outfitStyle: 'stealth_bodysuit',
    primaryColor: '#0f172a',
    secondaryColor: '#1e293b',
    accentColor: '#22d3ee',
    armorTier: 1,
    accessory: 'torn_cape',
    backpack: 'none',
    weaponType: 'twin_blades',
    weaponColor: '#22d3ee',
    animStyle: 'predator_stalk',
    speedMult: 1.18,
    bobFreq: 1.25,
    swayAmp: 1.2,
    leanAngle: 0.22,
    personality: 'Nocturnal Drifter',
    behavior: 'stalker',
    baseHp: 94,
    baseSpeed: 3.18,
    baseDamage: 19,
    perkLabel: 'Nocturnal Leap',
    perk: {},
    unlockCost: 0,
    roleHint: 'hunter',
  }),

  // --- 4 FLAGSHIP MUTATED MONSTERS ---
  makeFlagship({
    id: 'MUT-0001',
    index: 1,
    name: 'Violet Spine Husk',
    callsign: 'SPINE-01',
    category: 'mutant',
    rarity: 'rare',
    batch: 0,
    featured: true,
    districtAffinity: 11,
    faceShape: 'crystalline',
    eyeStyle: 'glow_slit',
    eyeColor: '#e879f9',
    skinColor: '#6d28d9',
    faceFeature: 'veins',
    hairStyle: 'bone_crown',
    hairColor: '#3b0764',
    hairHighlight: '#c084fc',
    build: 'hulking',
    heightScale: 1.22,
    shoulderWidth: 1.2,
    posture: 'forward_lean',
    mutationLimbs: 'dorsal_spines',
    outfitStyle: 'chitin_plate',
    primaryColor: '#3b0764',
    secondaryColor: '#581c87',
    accentColor: '#c084fc',
    armorTier: 2,
    accessory: 'bio_respirator',
    backpack: 'spore_tank',
    weaponType: 'claws',
    weaponColor: '#c084fc',
    animStyle: 'erratic_twitch',
    speedMult: 1.05,
    bobFreq: 1.18,
    swayAmp: 1.0,
    leanAngle: 0.16,
    personality: 'Bio-Resonant Hunter',
    behavior: 'berserker',
    baseHp: 122,
    baseSpeed: 2.38,
    baseDamage: 20,
    perkLabel: 'Violet Spikes',
    perk: {},
    unlockCost: 0,
    roleHint: 'mutant',
  }),
  makeFlagship({
    id: 'MUT-0002',
    index: 2,
    name: 'Spore Reef Crawler',
    callsign: 'SPORE-02',
    category: 'mutant',
    rarity: 'epic',
    batch: 0,
    featured: true,
    districtAffinity: 10,
    faceShape: 'cyclops',
    eyeStyle: 'compound',
    eyeColor: '#34d399',
    skinColor: '#0e7490',
    faceFeature: 'mandibles',
    hairStyle: 'spore_halo',
    hairColor: '#083344',
    hairHighlight: '#34d399',
    build: 'hunched',
    heightScale: 1.14,
    shoulderWidth: 1.16,
    posture: 'crouched',
    mutationLimbs: 'bio_sac',
    outfitStyle: 'hazmat_suit',
    primaryColor: '#134e4a',
    secondaryColor: '#0f172a',
    accentColor: '#34d399',
    armorTier: 2,
    accessory: 'halo_collar',
    backpack: 'spore_tank',
    weaponType: 'tendril_whip',
    weaponColor: '#34d399',
    animStyle: 'predator_stalk',
    speedMult: 1.08,
    bobFreq: 1.1,
    swayAmp: 1.18,
    leanAngle: 0.18,
    personality: 'Pack Flanker',
    behavior: 'flanker',
    baseHp: 130,
    baseSpeed: 2.48,
    baseDamage: 22,
    perkLabel: 'Spore Cloud',
    perk: {},
    unlockCost: 0,
    roleHint: 'mutant',
  }),
  makeFlagship({
    id: 'MUT-0003',
    index: 3,
    name: 'Prism Claw Fiend',
    callsign: 'PRISM-03',
    category: 'mutant',
    rarity: 'legendary',
    batch: 0,
    featured: true,
    districtAffinity: 9,
    faceShape: 'monstrous',
    eyeStyle: 'twin_predator',
    eyeColor: '#22d3ee',
    skinColor: '#312e81',
    faceFeature: 'fangs',
    hairStyle: 'dual_horns',
    hairColor: '#1e1b4b',
    hairHighlight: '#e879f9',
    build: 'broad',
    heightScale: 1.26,
    shoulderWidth: 1.25,
    posture: 'towering',
    mutationLimbs: 'shoulder_crystals',
    outfitStyle: 'chitin_plate',
    primaryColor: '#1e1b4b',
    secondaryColor: '#4c1d95',
    accentColor: '#22d3ee',
    armorTier: 3,
    accessory: 'cracked_visor',
    backpack: 'jet_vent',
    weaponType: 'twin_blades',
    weaponColor: '#22d3ee',
    animStyle: 'frantic_sprint',
    speedMult: 1.1,
    bobFreq: 1.22,
    swayAmp: 1.12,
    leanAngle: 0.14,
    personality: 'Volatile Prowler',
    behavior: 'berserker',
    baseHp: 146,
    baseSpeed: 2.58,
    baseDamage: 24,
    perkLabel: 'Crystal Carapace',
    perk: {},
    unlockCost: 0,
    roleHint: 'mutant',
  }),
  makeFlagship({
    id: 'MUT-0004',
    index: 4,
    name: 'Abyssal Tendril Hound',
    callsign: 'ABYSS-04',
    category: 'mutant',
    rarity: 'epic',
    batch: 0,
    featured: true,
    districtAffinity: 5,
    faceShape: 'split_jaw',
    eyeStyle: 'asymmetric',
    eyeColor: '#fb7185',
    skinColor: '#831843',
    faceFeature: 'mandibles',
    hairStyle: 'tattered_locks',
    hairColor: '#4a044e',
    hairHighlight: '#fb7185',
    build: 'lanky',
    heightScale: 1.18,
    shoulderWidth: 1.05,
    posture: 'crouched',
    mutationLimbs: 'tendril_back',
    outfitStyle: 'ragged_commuter',
    primaryColor: '#31102f',
    secondaryColor: '#0f172a',
    accentColor: '#e11d48',
    armorTier: 1,
    accessory: 'torn_cape',
    backpack: 'none',
    weaponType: 'tendril_whip',
    weaponColor: '#e11d48',
    animStyle: 'erratic_twitch',
    speedMult: 1.15,
    bobFreq: 1.32,
    swayAmp: 1.3,
    leanAngle: 0.22,
    personality: 'Acid Ambush',
    behavior: 'stalker',
    baseHp: 118,
    baseSpeed: 2.66,
    baseDamage: 23,
    perkLabel: 'Tendril Lash',
    perk: {},
    unlockCost: 0,
    roleHint: 'hunter',
  }),

  // --- 4 FLAGSHIP UNIQUE BOSSES ---
  makeFlagship({
    id: 'BOS-0001',
    index: 1,
    name: 'Apex Bio-Colossus',
    callsign: 'OMEGA-01',
    category: 'boss',
    rarity: 'mythic',
    batch: 0,
    featured: true,
    districtAffinity: 11,
    faceShape: 'horned',
    eyeStyle: 'glow_slit',
    eyeColor: '#ff385c',
    skinColor: '#4c1d95',
    faceFeature: 'cracks',
    hairStyle: 'bone_crown',
    hairColor: '#fef3c7',
    hairHighlight: '#c084fc',
    build: 'colossal',
    heightScale: 1.66,
    shoulderWidth: 1.48,
    posture: 'towering',
    mutationLimbs: 'shoulder_crystals',
    outfitStyle: 'chitin_plate',
    primaryColor: '#16161d',
    secondaryColor: '#4c1d95',
    accentColor: '#e11d48',
    armorTier: 3,
    accessory: 'halo_collar',
    backpack: 'spore_tank',
    weaponType: 'hammer_arm',
    weaponColor: '#c084fc',
    animStyle: 'colossus_stomp',
    speedMult: 1.0,
    bobFreq: 0.72,
    swayAmp: 0.65,
    leanAngle: 0.06,
    personality: 'Siege Breaker',
    behavior: 'tank',
    baseHp: 900,
    baseSpeed: 1.82,
    baseDamage: 30,
    perkLabel: 'Shockwave Slam',
    perk: {},
    unlockCost: 0,
    roleHint: 'boss',
  }),
  makeFlagship({
    id: 'BOS-0002',
    index: 2,
    name: 'Crimson Warden Tyrant',
    callsign: 'WARDEN-X',
    category: 'boss',
    rarity: 'mythic',
    batch: 0,
    featured: true,
    districtAffinity: 4,
    faceShape: 'armored_skull',
    eyeStyle: 'visor_bar',
    eyeColor: '#e11d48',
    skinColor: '#450a0a',
    faceFeature: 'scar_eye',
    hairStyle: 'helmet_crest',
    hairColor: '#18181b',
    hairHighlight: '#f59e0b',
    build: 'colossal',
    heightScale: 1.58,
    shoulderWidth: 1.42,
    posture: 'upright',
    mutationLimbs: 'shield_carapace',
    outfitStyle: 'exosuit_frame',
    primaryColor: '#450a0a',
    secondaryColor: '#27272a',
    accentColor: '#f59e0b',
    armorTier: 3,
    accessory: 'torn_cape',
    backpack: 'ammo_drum',
    weaponType: 'bio_cannon',
    weaponColor: '#e11d48',
    animStyle: 'heavy_march',
    speedMult: 0.96,
    bobFreq: 0.78,
    swayAmp: 0.72,
    leanAngle: 0.04,
    personality: 'Zone Tyrant',
    behavior: 'commander',
    baseHp: 980,
    baseSpeed: 1.74,
    baseDamage: 32,
    perkLabel: 'Siege Barrage',
    perk: {},
    unlockCost: 0,
    roleHint: 'boss',
  }),
  makeFlagship({
    id: 'BOS-0003',
    index: 3,
    name: 'Sovereign of Ash',
    callsign: 'ASH-CROWN',
    category: 'boss',
    rarity: 'mythic',
    batch: 0,
    featured: true,
    districtAffinity: 7,
    faceShape: 'crystalline',
    eyeStyle: 'twin_predator',
    eyeColor: '#f59e0b',
    skinColor: '#27272a',
    faceFeature: 'mandibles',
    hairStyle: 'dual_horns',
    hairColor: '#7c2d12',
    hairHighlight: '#fbbf24',
    build: 'hulking',
    heightScale: 1.62,
    shoulderWidth: 1.38,
    posture: 'towering',
    mutationLimbs: 'bone_wings',
    outfitStyle: 'officer_trench',
    primaryColor: '#1f1816',
    secondaryColor: '#7c2d12',
    accentColor: '#f59e0b',
    armorTier: 3,
    accessory: 'shoulder_lantern',
    backpack: 'jet_vent',
    weaponType: 'katana',
    weaponColor: '#f59e0b',
    animStyle: 'predator_stalk',
    speedMult: 1.06,
    bobFreq: 0.85,
    swayAmp: 0.95,
    leanAngle: 0.08,
    personality: 'Ruin Sovereign',
    behavior: 'berserker',
    baseHp: 940,
    baseSpeed: 1.92,
    baseDamage: 34,
    perkLabel: 'Ember Cleave',
    perk: {},
    unlockCost: 0,
    roleHint: 'boss',
  }),
  makeFlagship({
    id: 'BOS-0004',
    index: 4,
    name: 'Eclipse Reactor Titan',
    callsign: 'REACTOR-04',
    category: 'boss',
    rarity: 'mythic',
    batch: 0,
    featured: true,
    districtAffinity: 2,
    faceShape: 'plate_helm',
    eyeStyle: 'compound',
    eyeColor: '#22d3ee',
    skinColor: '#0c4a6e',
    faceFeature: 'cyber_line',
    hairStyle: 'spore_halo',
    hairColor: '#0f172a',
    hairHighlight: '#22d3ee',
    build: 'colossal',
    heightScale: 1.7,
    shoulderWidth: 1.5,
    posture: 'towering',
    mutationLimbs: 'halo_cores',
    outfitStyle: 'exosuit_frame',
    primaryColor: '#0f172a',
    secondaryColor: '#155e75',
    accentColor: '#22d3ee',
    armorTier: 3,
    accessory: 'back_turret_pack',
    backpack: 'jet_vent',
    weaponType: 'bio_cannon',
    weaponColor: '#22d3ee',
    animStyle: 'colossus_stomp',
    speedMult: 0.94,
    bobFreq: 0.68,
    swayAmp: 0.62,
    leanAngle: 0.03,
    personality: 'Cataclysm Engine',
    behavior: 'tank',
    baseHp: 1050,
    baseSpeed: 1.68,
    baseDamage: 36,
    perkLabel: 'Arc Reactor Pulse',
    perk: {},
    unlockCost: 0,
    roleHint: 'boss',
  }),
];

// ============================================================================
// DETERMINISTIC BATCH EXPANSION (Prototype-20 -> Full 1,500 Unique Entries)
// ============================================================================

let cachedCharacters: CharacterBlueprint[] | null = null;
let cachedById: Map<string, CharacterBlueprint> | null = null;
let cachedStats: CharacterDatabaseStats | null = null;
let cachedRolePools: Record<string, CharacterBlueprint[]> | null = null;
let cachedRoleAffinityPools: Record<string, CharacterBlueprint[][]> | null = null;
let cachedAllNonSurvivors: CharacterBlueprint[] | null = null;

function generateName(
  rng: () => number,
  category: CharacterCategory,
  index: number,
): {name: string; callsign: string} {
  if (category === 'survivor') {
    const rank = pick(rng, SURVIVOR_RANKS);
    const fn = pick(rng, SURVIVOR_FIRST);
    const ln = pick(rng, SURVIVOR_LAST);
    const cs = `${pick(rng, SURVIVOR_CALLSIGNS).toUpperCase()}-${String(index % 99).padStart(2, '0')}`;
    return {name: rank ? `${rank} ${fn} ${ln}` : `${fn} ${ln}`, callsign: cs};
  }
  if (category === 'zombie') {
    return {
      name: `${pick(rng, ZOMBIE_PREFIX)} ${pick(rng, ZOMBIE_NOUN)}`,
      callsign: `INF-${pad4(index)}`,
    };
  }
  if (category === 'mutant') {
    return {
      name: `${pick(rng, MUTANT_PREFIX)} ${pick(rng, MUTANT_NOUN)}`,
      callsign: `BIO-${pad4(index)}`,
    };
  }
  return {
    name: `${pick(rng, BOSS_PREFIX)} ${pick(rng, BOSS_TITLE)}`,
    callsign: `APEX-${pad4(index)}`,
  };
}

function buildRoleHint(
  category: CharacterCategory,
  build: BodyBuild,
  animStyle: AnimStyle,
  index: number,
): CharacterBlueprint['roleHint'] {
  if (category === 'boss') return 'boss';
  if (category === 'mutant') return index % 5 === 0 ? 'hunter' : 'mutant';
  if (category === 'zombie') {
    if (animStyle === 'frantic_sprint') return 'runner';
    if (build === 'broad' || build === 'hulking') return 'armored';
    if (index % 7 === 0) return 'hunter';
    return 'walker';
  }
  return undefined;
}

function buildAllCharacters(): {
  list: CharacterBlueprint[];
  byId: Map<string, CharacterBlueprint>;
  stats: CharacterDatabaseStats;
} {
  const list: CharacterBlueprint[] = [];
  const byId = new Map<string, CharacterBlueprint>();
  const usedSignatures = new Set<string>();
  let duplicatesRemoved = 0;

  // 1. Seed 20 flagship entries first (Batch 0)
  for (const f of FLAGSHIP_ENTRIES) {
    list.push(f);
    byId.set(f.id, f);
    usedSignatures.add(f.dnaSignature);
  }

  const rng = mulberry32(20261221);

  const specs: Array<{
    category: CharacterCategory;
    prefix: string;
    total: number;
    startIndex: number;
    faces: readonly FaceShape[];
    eyes: readonly EyeStyle[];
    features: readonly FaceFeature[];
    hairs: readonly HairStyle[];
    builds: readonly BodyBuild[];
    postures: readonly BodyPosture[];
    muts: readonly MutationLimbs[];
    outfits: readonly OutfitStyle[];
    accessories: readonly AccessoryStyle[];
    packs: readonly BackpackStyle[];
    weapons: readonly WeaponType[];
    anims: readonly AnimStyle[];
    skins: readonly string[];
    hairColors: readonly string[];
    hRange: [number, number];
  }> = [
    {
      category: 'survivor',
      prefix: 'SUR',
      total: CATEGORY_COUNTS.survivor,
      startIndex: 9,
      faces: SURVIVOR_FACES,
      eyes: SURVIVOR_EYES,
      features: SURVIVOR_FEATURES,
      hairs: SURVIVOR_HAIRS,
      builds: SURVIVOR_BUILDS,
      postures: SURVIVOR_POSTURES,
      muts: SURVIVOR_MUTS,
      outfits: SURVIVOR_OUTFITS,
      accessories: SURVIVOR_ACCESSORIES,
      packs: SURVIVOR_PACKS,
      weapons: SURVIVOR_WEAPONS,
      anims: SURVIVOR_ANIMS,
      skins: SKIN_SURVIVOR,
      hairColors: HAIR_SURVIVOR,
      hRange: [0.92, 1.08],
    },
    {
      category: 'zombie',
      prefix: 'ZOM',
      total: CATEGORY_COUNTS.zombie,
      startIndex: 5,
      faces: ZOMBIE_FACES,
      eyes: ZOMBIE_EYES,
      features: ZOMBIE_FEATURES,
      hairs: ZOMBIE_HAIRS,
      builds: ZOMBIE_BUILDS,
      postures: ZOMBIE_POSTURES,
      muts: ZOMBIE_MUTS,
      outfits: ZOMBIE_OUTFITS,
      accessories: ZOMBIE_ACCESSORIES,
      packs: ZOMBIE_PACKS,
      weapons: ZOMBIE_WEAPONS,
      anims: ZOMBIE_ANIMS,
      skins: SKIN_ZOMBIE,
      hairColors: HAIR_INFECTED,
      hRange: [0.88, 1.12],
    },
    {
      category: 'mutant',
      prefix: 'MUT',
      total: CATEGORY_COUNTS.mutant,
      startIndex: 5,
      faces: MUTANT_FACES,
      eyes: MUTANT_EYES,
      features: MUTANT_FEATURES,
      hairs: MUTANT_HAIRS,
      builds: MUTANT_BUILDS,
      postures: MUTANT_POSTURES,
      muts: MUTANT_MUTS,
      outfits: MUTANT_OUTFITS,
      accessories: MUTANT_ACCESSORIES,
      packs: MUTANT_PACKS,
      weapons: MUTANT_WEAPONS,
      anims: MUTANT_ANIMS,
      skins: SKIN_MUTANT,
      hairColors: HAIR_INFECTED,
      hRange: [1.02, 1.3],
    },
    {
      category: 'boss',
      prefix: 'BOS',
      total: CATEGORY_COUNTS.boss,
      startIndex: 5,
      faces: BOSS_FACES,
      eyes: BOSS_EYES,
      features: BOSS_FEATURES,
      hairs: BOSS_HAIRS,
      builds: BOSS_BUILDS,
      postures: BOSS_POSTURES,
      muts: BOSS_MUTS,
      outfits: BOSS_OUTFITS,
      accessories: BOSS_ACCESSORIES,
      packs: BOSS_PACKS,
      weapons: BOSS_WEAPONS,
      anims: BOSS_ANIMS,
      skins: SKIN_BOSS,
      hairColors: HAIR_INFECTED,
      hRange: [1.4, 1.72],
    },
  ];

  // Expand cleanly in deterministic batches (1..15, ~100 entries per batch)
  let generatedGlobal = FLAGSHIP_ENTRIES.length;
  for (const spec of specs) {
    for (let idx = spec.startIndex; idx <= spec.total; idx++) {
      generatedGlobal += 1;
      const batch = Math.min(15, Math.max(1, Math.ceil((generatedGlobal - 20) / 99)));
      const id = `${spec.prefix}-${pad4(idx)}`;
      const rarity = rollRarity(rng, spec.category, idx - 1);
      const rMult = rarityMult(rarity);
      const {name, callsign} = generateName(rng, spec.category, idx);

      // Deduplicated visual DNA retry loop (guaranteed unique!)
      let bpCore: Omit<CharacterBlueprint, 'dnaSignature'> | null = null;
      let dnaSig = '';
      for (let attempt = 0; attempt < 64; attempt++) {
        const faceShape = pick(rng, spec.faces);
        const eyeStyle = pick(rng, spec.eyes);
        const faceFeature = pick(rng, spec.features);
        const hairStyle = pick(rng, spec.hairs);
        const hairColor = pick(rng, spec.hairColors);
        const hairHighlight = pick(rng, HAIR_HIGHLIGHT);
        const build = pick(rng, spec.builds);
        const posture = pick(rng, spec.postures);
        const mutationLimbs = pick(rng, spec.muts);
        const outfitStyle = pick(rng, spec.outfits);
        const primaryColor = pick(rng, OUTFIT_PRIMARY);
        const secondaryColor = pick(rng, OUTFIT_SECONDARY);
        const accentColor = pick(rng, ACCENT_NEON);
        const armorTier =
          spec.category === 'boss'
            ? 2 + Math.floor(rng() * 2)
            : spec.category === 'mutant'
              ? Math.floor(rng() * 4)
              : spec.category === 'survivor'
                ? Math.min(3, Math.floor(rng() * 3) + (rarity === 'legendary' || rarity === 'mythic' ? 1 : 0))
                : Math.floor(rng() * 3);
        const accessory = pick(rng, spec.accessories);
        const backpack = pick(rng, spec.packs);
        const weaponType = pick(rng, spec.weapons);
        const weaponColor = pick(rng, WEAPON_COLORS);
        const animStyle = pick(rng, spec.anims);

        const candidate = {
          category: spec.category,
          faceShape,
          eyeStyle,
          faceFeature,
          hairStyle,
          hairColor,
          build,
          posture,
          mutationLimbs,
          outfitStyle,
          primaryColor,
          secondaryColor,
          accentColor,
          armorTier,
          accessory,
          backpack,
          weaponType,
          animStyle,
        };
        const sig = computeVisualDnaSignature(candidate);
        if (usedSignatures.has(sig)) {
          duplicatesRemoved += 1;
          continue;
        }
        dnaSig = sig;
        usedSignatures.add(sig);

        const [hMin, hMax] = spec.hRange;
        const heightScale = Number((hMin + rng() * (hMax - hMin)).toFixed(2));
        const shoulderWidth = Number(
          (
            (build === 'colossal' ? 1.42 : build === 'hulking' ? 1.24 : build === 'broad' ? 1.12 : build === 'slim' ? 0.9 : 1.0) +
            (rng() - 0.5) * 0.1
          ).toFixed(2),
        );

        const perkPick = pick(rng, PERK_TEMPLATES);
        const speedMult = Number((0.92 + rng() * 0.2).toFixed(2));
        const bobFreq = Number((0.78 + rng() * 0.48).toFixed(2));
        const swayAmp = Number((0.7 + rng() * 0.55).toFixed(2));
        const leanAngle = Number((posture === 'forward_lean' || posture === 'crouched' ? 0.14 + rng() * 0.1 : 0.03 + rng() * 0.08).toFixed(2));

        const baseHp =
          spec.category === 'boss'
            ? Math.round((780 + rng() * 260) * rMult * 0.88)
            : spec.category === 'mutant'
              ? Math.round((95 + rng() * 48) * rMult)
              : spec.category === 'zombie'
                ? Math.round((38 + (build === 'broad' ? 88 : 18) + rng() * 28) * rMult * 0.92)
                : Math.round((90 + rng() * 22) * rMult);
        const baseSpeed =
          spec.category === 'survivor'
            ? Math.round((94 + rng() * 14) * (1 + (rMult - 1) * 0.35))
            : spec.category === 'boss'
              ? Number((1.62 + rng() * 0.42).toFixed(2))
              : spec.category === 'mutant'
                ? Number((2.15 + rng() * 0.65).toFixed(2))
                : Number(((animStyle === 'frantic_sprint' ? 2.55 : build === 'broad' ? 1.38 : 1.48) + rng() * 0.48).toFixed(2));
        const baseDamage =
          spec.category === 'survivor'
            ? Math.round((92 + rng() * 18) * rMult)
            : spec.category === 'boss'
              ? Math.round((26 + rng() * 10) * rMult * 0.9)
              : spec.category === 'mutant'
                ? Math.round((16 + rng() * 8) * rMult * 0.95)
                : Math.round((11 + rng() * 7) * rMult * 0.92);

        bpCore = {
          id,
          index: idx,
          name,
          callsign,
          category: spec.category,
          rarity,
          batch,
          featured: false,
          districtAffinity: Math.floor(rng() * 12),
          faceShape,
          eyeStyle,
          eyeColor: spec.category === 'survivor' ? pick(rng, HAIR_HIGHLIGHT) : pick(rng, ['#ff385c', '#22d3ee', '#e879f9', '#fbbf24', '#fef08a', '#34d399']),
          skinColor: pick(rng, spec.skins),
          faceFeature,
          hairStyle,
          hairColor,
          hairHighlight,
          build,
          heightScale,
          shoulderWidth,
          posture,
          mutationLimbs,
          outfitStyle,
          primaryColor,
          secondaryColor,
          accentColor,
          armorTier,
          accessory,
          backpack,
          weaponType,
          weaponColor,
          animStyle,
          speedMult,
          bobFreq,
          swayAmp,
          leanAngle,
          personality: pick(rng, PERSONALITIES[spec.category]),
          behavior: pick(rng, BEHAVIORS[spec.category]),
          baseHp,
          baseSpeed,
          baseDamage,
          perkLabel: spec.category === 'survivor' ? perkPick.label : pick(rng, ['Rending Strike', 'Stalker Surge', 'Armored Hide', 'Bio-Resonance', 'Relentless Hunt']),
          perk: spec.category === 'survivor' ? perkPick.perk : {},
          unlockCost: rarityCost(rarity, spec.category),
          roleHint: buildRoleHint(spec.category, build, animStyle, idx),
        };
        break;
      }

      // Deterministic guaranteed-unique fallback if RNG ever collides heavily
      if (!bpCore) {
        const fbSig = `${spec.category[0]}|fallback|${idx}`;
        usedSignatures.add(fbSig);
        dnaSig = fbSig;
        bpCore = {
          ...FLAGSHIP_ENTRIES[0],
          id,
          index: idx,
          name,
          callsign,
          category: spec.category,
          rarity,
          batch,
          featured: false,
          districtAffinity: idx % 12,
          primaryColor: OUTFIT_PRIMARY[idx % OUTFIT_PRIMARY.length],
          accentColor: ACCENT_NEON[(idx * 3) % ACCENT_NEON.length],
          hairStyle: spec.hairs[idx % spec.hairs.length],
          outfitStyle: spec.outfits[(idx * 5) % spec.outfits.length],
          accessory: spec.accessories[(idx * 7) % spec.accessories.length],
          unlockCost: rarityCost(rarity, spec.category),
          roleHint: buildRoleHint(spec.category, 'athletic', 'tactical_stride', idx),
        };
      }

      const finalBp: CharacterBlueprint = {...bpCore, dnaSignature: dnaSig};
      list.push(finalBp);
      byId.set(finalBp.id, finalBp);
    }
  }

  const byCategory: Record<CharacterCategory, number> = {
    survivor: 0,
    zombie: 0,
    mutant: 0,
    boss: 0,
  };
  const byRarity: Record<CharacterRarity, number> = {
    common: 0,
    uncommon: 0,
    rare: 0,
    epic: 0,
    legendary: 0,
    mythic: 0,
  };
  let featuredCount = 0;
  for (const item of list) {
    byCategory[item.category] += 1;
    byRarity[item.rarity] += 1;
    if (item.featured) featuredCount += 1;
  }

  const stats: CharacterDatabaseStats = {
    total: list.length,
    uniqueCount: usedSignatures.size,
    duplicatesRemoved,
    featuredCount,
    batches: 15,
    byCategory,
    byRarity,
  };

  return {list, byId, stats};
}

function ensureInit() {
  if (!cachedCharacters || !cachedById || !cachedStats) {
    const built = buildAllCharacters();
    cachedCharacters = built.list;
    cachedById = built.byId;
    cachedStats = built.stats;
    const allNonSurvivors = built.list.filter((c) => c.category !== 'survivor');
    cachedAllNonSurvivors = allNonSurvivors;
    const roles: Array<'walker' | 'runner' | 'armored' | 'hunter' | 'mutant' | 'boss'> = [
      'walker', 'runner', 'armored', 'hunter', 'mutant', 'boss',
    ];
    const rPools: Record<string, CharacterBlueprint[]> = {};
    const aPools: Record<string, CharacterBlueprint[][]> = {};
    for (const role of roles) {
      let pool: CharacterBlueprint[];
      if (role === 'boss') {
        pool = built.list.filter((c) => c.category === 'boss');
      } else if (role === 'mutant') {
        pool = built.list.filter((c) => c.category === 'mutant');
      } else {
        pool = built.list.filter((c) => c.category === 'zombie' && (c.roleHint === role || role === 'walker'));
        if (role === 'hunter') {
          const mHunters = built.list.filter((c) => c.category === 'mutant' && c.roleHint === 'hunter');
          pool = pool.concat(mHunters);
        }
      }
      if (!pool.length) pool = allNonSurvivors;
      rPools[role] = pool;
      const byDist: CharacterBlueprint[][] = [];
      for (let d = 0; d < 16; d++) {
        const aff = pool.filter((c) => c.districtAffinity === d);
        byDist.push(aff);
      }
      aPools[role] = byDist;
    }
    cachedRolePools = rPools;
    cachedRoleAffinityPools = aPools;
  }
}

export function getAllCharacters(): CharacterBlueprint[] {
  ensureInit();
  return cachedCharacters!;
}

export function getCharacterById(id: string | undefined | null): CharacterBlueprint | undefined {
  if (!id) return undefined;
  ensureInit();
  return cachedById!.get(id);
}

export function getDefaultSurvivor(): CharacterBlueprint {
  return getCharacterById('SUR-0001') ?? getAllCharacters()[0];
}

export function getDatabaseStats(): CharacterDatabaseStats {
  ensureInit();
  return cachedStats!;
}

export function getCharactersByCategory(category: CharacterCategory): CharacterBlueprint[] {
  return getAllCharacters().filter((c) => c.category === category);
}

/**
 * Picks a real database blueprint matched to an in-game enemy spawn role & district affinity.
 */
export function pickEnemyBlueprint(
  role: 'walker' | 'runner' | 'armored' | 'hunter' | 'mutant' | 'boss',
  districtId: number,
  seedHint: number,
): CharacterBlueprint {
  ensureInit();
  const pool = cachedRolePools![role] ?? cachedAllNonSurvivors!;
  const safeDist = Math.max(0, Math.min(15, districtId | 0));
  const affinityPool = cachedRoleAffinityPools![role]?.[safeDist];
  // Prefer district-affinity matches ~70% of the time (O(1) zero-alloc lookup!)
  const chosenPool =
    affinityPool && affinityPool.length > 0 && Math.abs(seedHint * 17) % 10 < 7
      ? affinityPool
      : pool;

  const hash = Math.abs(Math.imul(seedHint ^ 0x9e3779b1, 2654435761)) >>> 0;
  return chosenPool[hash % chosenPool.length];
}

/**
 * Computes real stat bonuses when a survivor blueprint is equipped at a given character level (1..10).
 */
export function getCharacterPerkBonuses(bp: CharacterBlueprint, charLevel = 1): {
  maxHpAdd: number;
  maxHpMult: number;
  speedMult: number;
  armorMult: number;
  damageMult: number;
  reloadMult: number;
  staminaMult: number;
} {
  const lvlBonus = Math.max(0, Math.min(9, charLevel - 1));
  return {
    maxHpAdd: (bp.perk.maxHpFlat ?? 0) + lvlBonus * 6,
    maxHpMult: 1 + (bp.perk.maxHpPct ?? 0) + lvlBonus * 0.025,
    speedMult: 1 + (bp.perk.speedPct ?? 0) + lvlBonus * 0.012,
    armorMult: 1 + (bp.perk.armorPct ?? 0) + lvlBonus * 0.03,
    damageMult: 1 + (bp.perk.damagePct ?? 0) + lvlBonus * 0.035,
    reloadMult: Math.max(0.65, 1 - (bp.perk.reloadPct ?? 0) - lvlBonus * 0.018),
    staminaMult: 1 + (bp.perk.staminaPct ?? 0) + lvlBonus * 0.02,
  };
}

export function getCharacterUpgradeCost(currentLevel: number, rarity: CharacterRarity): number {
  const base =
    rarity === 'mythic' ? 55 : rarity === 'legendary' ? 45 : rarity === 'epic' ? 36 : rarity === 'rare' ? 28 : 20;
  return Math.round(base * (1 + (Math.max(1, currentLevel) - 1) * 0.55));
}

export function computeScaledStats(bp: CharacterBlueprint, level = 1): {
  hp: number;
  speed: number;
  damage: number;
} {
  const mul = 1 + (Math.max(1, Math.min(10, level)) - 1) * 0.08;
  return {
    hp: Math.round(bp.baseHp * mul),
    speed: bp.category === 'survivor' ? Math.round(bp.baseSpeed * (1 + (level - 1) * 0.015)) : Number((bp.baseSpeed * (1 + (level - 1) * 0.012)).toFixed(2)),
    damage: Math.round(bp.baseDamage * mul),
  };
}
