// tslint:disable
/* eslint-disable */

export type MonsterCategory =
  | 'insect'
  | 'arachnid'
  | 'underground'
  | 'alien'
  | 'parasitic'
  | 'crystal'
  | 'elemental'
  | 'shadow'
  | 'amorphous'
  | 'multilimbed'
  | 'aquatic'
  | 'flying'
  | 'mech_organic'
  | 'ancient'
  | 'boss'
  | 'experimental';

export type MonsterElement =
  | 'physical'
  | 'fire'
  | 'ice'
  | 'lightning'
  | 'poison'
  | 'shadow'
  | 'light';

export type MonsterLocomotion =
  | 'crawl'
  | 'fly'
  | 'swim'
  | 'burrow'
  | 'roll'
  | 'float'
  | 'slither'
  | 'lunge';

export type MonsterAiBehavior =
  | 'ambush'
  | 'pack'
  | 'territorial'
  | 'defensive'
  | 'intelligent'
  | 'explosive'
  | 'regenerating'
  | 'phase_boss';

export type MonsterSurfacePattern =
  | 'scales'
  | 'shell'
  | 'fur'
  | 'gel'
  | 'crystal'
  | 'metal'
  | 'smoke'
  | 'veins';

export type MonsterRarity =
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'epic'
  | 'legendary'
  | 'mythic';

export interface MonsterBlueprint {
  id: string; // MON-0001 .. MON-8000
  index: number;
  name: string;
  category: MonsterCategory;
  categoryLabel: string;
  rarity: MonsterRarity;
  element: MonsterElement;
  weakness: MonsterElement;
  resistance: MonsterElement;
  locomotion: MonsterLocomotion;
  aiBehavior: MonsterAiBehavior;
  habitat: number; // 0..11 district index
  habitatLabel: string;
  // Anatomical Non-Human DNA
  bodyPlan: string;
  limbCount: number;
  headStructure: string;
  eyeOrgan: string;
  eyeCount: number;
  surfacePattern: MonsterSurfacePattern;
  appendageStyle: string;
  sizeScale: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  glowColor: string;
  // Combat Stats
  hp: number;
  speed: number;
  damage: number;
  armor: number;
  points: number;
  xpValue: number;
  coinDrop: number;
  specialAbility: string;
  isBoss: boolean;
  dnaSignature: string;
}

export interface MonsterDatabaseStats {
  total: number;
  uniqueCount: number;
  duplicatesRemoved: number;
  byCategory: Record<MonsterCategory, number>;
  byElement: Record<MonsterElement, number>;
  byRarity: Record<MonsterRarity, number>;
}

export const MONSTER_CATEGORIES: MonsterCategory[] = [
  'insect',
  'arachnid',
  'underground',
  'alien',
  'parasitic',
  'crystal',
  'elemental',
  'shadow',
  'amorphous',
  'multilimbed',
  'aquatic',
  'flying',
  'mech_organic',
  'ancient',
  'boss',
  'experimental',
];

export const MONSTER_CATEGORY_META: Record<
  MonsterCategory,
  {label: string; short: string; color: string; habitats: number[]; defaultLoco: MonsterLocomotion[]}
> = {
  insect: {label: 'Giant Insects', short: 'INSECT', color: '#84cc16', habitats: [10, 1, 6, 7], defaultLoco: ['crawl', 'lunge', 'fly']},
  arachnid: {label: 'Mutated Arachnids', short: 'ARACH', color: '#f97316', habitats: [5, 10, 7, 4], defaultLoco: ['crawl', 'lunge', 'burrow']},
  underground: {label: 'Underground Creatures', short: 'BURROW', color: '#a16207', habitats: [5, 7, 10, 2], defaultLoco: ['burrow', 'crawl', 'roll']},
  alien: {label: 'Alien Organisms', short: 'ALIEN', color: '#22d3ee', habitats: [11, 9, 0, 2], defaultLoco: ['float', 'swim', 'slither']},
  parasitic: {label: 'Parasitic Organisms', short: 'PARASITE', color: '#e11d48', habitats: [3, 11, 5, 10], defaultLoco: ['slither', 'lunge', 'crawl']},
  crystal: {label: 'Crystal Creatures', short: 'CRYSTAL', color: '#38bdf8', habitats: [11, 8, 9, 0], defaultLoco: ['float', 'roll', 'crawl']},
  elemental: {label: 'Elemental Monsters', short: 'ELEM', color: '#fbbf24', habitats: [7, 11, 0, 8], defaultLoco: ['float', 'roll', 'lunge']},
  shadow: {label: 'Shadow Creatures', short: 'SHADOW', color: '#a855f7', habitats: [5, 9, 4, 0], defaultLoco: ['float', 'slither', 'lunge']},
  amorphous: {label: 'Amorphous Creatures', short: 'OOZE', color: '#10b981', habitats: [3, 11, 5, 7], defaultLoco: ['slither', 'roll', 'crawl']},
  multilimbed: {label: 'Multi-Limbed Beasts', short: 'BEAST', color: '#fb7185', habitats: [10, 4, 2, 1], defaultLoco: ['lunge', 'crawl', 'burrow']},
  aquatic: {label: 'Aquatic Horrors', short: 'AQUA', color: '#0ea5e9', habitats: [5, 3, 8, 11], defaultLoco: ['swim', 'slither', 'lunge']},
  flying: {label: 'Flying Predators', short: 'FLYER', color: '#f59e0b', habitats: [0, 9, 10, 6], defaultLoco: ['fly', 'float', 'lunge']},
  mech_organic: {label: 'Mech-Organic Hybrids', short: 'MECH', color: '#94a3b8', habitats: [7, 2, 4, 11], defaultLoco: ['crawl', 'roll', 'float']},
  ancient: {label: 'Ancient Entities', short: 'ANCIENT', color: '#e879f9', habitats: [9, 8, 11, 0], defaultLoco: ['float', 'fly', 'slither']},
  boss: {label: 'Massive Bosses', short: 'BOSS', color: '#f43f5e', habitats: [11, 2, 7, 4], defaultLoco: ['crawl', 'float', 'fly', 'burrow']},
  experimental: {label: 'Experimental Species', short: 'EXP', color: '#c084fc', habitats: [11, 9, 2, 3], defaultLoco: ['float', 'roll', 'lunge', 'crawl']},
};

export const ELEMENT_COLORS: Record<MonsterElement, string> = {
  physical: '#cbd5e1',
  fire: '#f97316',
  ice: '#38bdf8',
  lightning: '#fde047',
  poison: '#4ade80',
  shadow: '#a855f7',
  light: '#fef08a',
};

export const ELEMENT_SHORT: Record<MonsterElement, string> = {
  physical: 'PHY',
  fire: 'FIR',
  ice: 'ICE',
  lightning: 'LTN',
  poison: 'PSN',
  shadow: 'SHD',
  light: 'LGT',
};

export const ELEMENT_WEAKNESS_MAP: Record<MonsterElement, MonsterElement> = {
  physical: 'lightning',
  fire: 'ice',
  ice: 'fire',
  lightning: 'poison',
  poison: 'fire',
  shadow: 'light',
  light: 'shadow',
};

export const MONSTER_ELEMENTS: MonsterElement[] = [
  'physical', 'fire', 'ice', 'lightning', 'poison', 'shadow', 'light',
];

export const MONSTER_AI_BEHAVIORS: MonsterAiBehavior[] = [
  'ambush', 'pack', 'territorial', 'defensive', 'intelligent', 'explosive', 'regenerating', 'phase_boss',
];

export const MONSTER_RARITY_COLORS: Record<MonsterRarity, string> = {
  common: '#94a3b8',
  uncommon: '#34d399',
  rare: '#38bdf8',
  epic: '#c084fc',
  legendary: '#f59e0b',
  mythic: '#fb7185',
};

export const MONSTER_RARITY_ORDER: MonsterRarity[] = [
  'common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic',
];

export const DISTRICT_HABITAT_NAMES = [
  'Downtown', 'Suburbs', 'Mil Base', 'Hospital',
  'Police HQ', 'Metro', 'Mall', 'Factory',
  'Luxury', 'University', 'Forest', 'Bio-Lab',
  'Old Town', 'Warehouses', 'City Park', 'East Suburbs',
] as const;

const PER_CATEGORY = 500;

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

const PREFIXES_BY_ELEM: Record<MonsterElement, readonly string[]> = {
  physical: ['Iron', 'Crag', 'Dread', 'Serrated', 'Gnarled', 'Feral', 'Blighted', 'Ashen', 'Grim', 'Riven', 'Hollow', 'Spine', 'Rust', 'Obsidian', 'Soot', 'Basalt'],
  fire: ['Ember', 'Pyro', 'Cinder', 'Magma', 'Scorch', 'Brimstone', 'Solar', 'Blaze', 'Furnace', 'Ashborn', 'Flare', 'Ignition', 'Molten', 'Sear'],
  ice: ['Frost', 'Glacial', 'Cryo', 'Rime', 'Hail', 'Permafrost', 'Sleet', 'Shiver', 'Arctic', 'Pale', 'Snowdrift', 'Icicle', 'Tundra', 'Zero'],
  lightning: ['Volt', 'Storm', 'Arc', 'Tempest', 'Static', 'Tesla', 'Surge', 'Spark', 'Ion', 'Flash', 'Circuit', 'Dynamo', 'Fulminant', 'Shock'],
  poison: ['Venom', 'Toxin', 'Spore', 'Vile', 'Blight', 'Acid', 'Mire', 'Caustic', 'Rot', 'Plague', 'Fungal', 'Miasma', 'Bile', 'Sludge'],
  shadow: ['Void', 'Umbra', 'Night', 'Dusk', 'Gloom', 'Eclipse', 'Shade', 'Abyssal', 'Wraith', 'Hollow', 'Rift', 'Dark', 'Null', 'Nocturne'],
  light: ['Solaris', 'Prism', 'Radiant', 'Aether', 'Lumen', 'Dawn', 'Astral', 'Halo', 'Nova', 'Gleam', 'Crown', 'Celest', 'Quartz', 'Sun'],
};

const NOUNS_BY_CAT: Record<MonsterCategory, readonly string[]> = {
  insect: ['Mantis', 'Locust', 'Scarab', 'Wasp', 'Cicada', 'Beetle', 'Antlion', 'Hornet', 'Weevil', 'Stagbug', 'Moth', 'Tick'],
  arachnid: ['Widow', 'Tarantula', 'Weaver', 'Recluse', 'Scorpion', 'Harvestman', 'Spinner', 'Trapdoor', 'Orbiter', 'Mite', 'Solifuge', 'Whipspider'],
  underground: ['Moleworm', 'Burrower', 'Grublord', 'Tremor', 'Sandborer', 'Tunneler', 'Digger', 'Borebeast', 'Lithoworm', 'Earthmaw', 'Drillback', 'Deepcrawler'],
  alien: ['Cephaloid', 'Xenoform', 'Octospore', 'Starling', 'Vortexan', 'Eyestalker', 'Nebuloid', 'Aetherjelly', 'Cosmomaw', 'Splicer', 'Brainpod', 'Driftling'],
  parasitic: ['Leech', 'Sporebag', 'Latcher', 'Tendril', 'Cystling', 'Symbiote', 'Hosteater', 'Hookworm', 'Marrowbug', 'Infestor', 'Graft', 'Polyp'],
  crystal: ['Shard', 'Golem', 'Prismoid', 'Geode', 'Monolith', 'Quartzer', 'Facet', 'Spire', 'Cluster', 'Opalite', 'Riftstone', 'Basaltis'],
  elemental: ['Wisp', 'Efreet', 'Coreling', 'Vortex', 'Djinn', 'Maelstrom', 'Hearth', 'Tempest', 'Pyre', 'Glacier', 'Sparkling', 'Conduit'],
  shadow: ['Wraith', 'Whisper', 'Silhouette', 'Phantom', 'Revenant', 'Specter', 'Shade', 'Stalker', 'Gloomling', 'Shroud', 'Veil', 'Hollower'],
  amorphous: ['Ooze', 'Slime', 'Gelatin', 'Blob', 'Nucleus', 'Mirepool', 'Ameba', 'Plasmid', 'Quagmire', 'Globule', 'Viscus', 'Sludgekin'],
  multilimbed: ['Hound', 'Stalker', 'Ravager', 'Prowler', 'Skitterer', 'Loper', 'Chimera', 'Thrasher', 'Crawler', 'Drifter', 'Mawbeast', 'Rend'],
  aquatic: ['Leviathan', 'Angler', 'Barnacler', 'Kraken', 'Nautilus', 'Lamprey', 'Eelmaw', 'Coralith', 'Sirenfin', 'Rayfiend', 'Abyssal', 'Manta'],
  flying: ['Wyvern', 'Batfiend', 'Harpywing', 'Strider', 'Skydrake', 'Shrieker', 'Gargoyle', 'Vespid', 'Raptor', 'Mothwing', 'Soarer', 'Diveclaw'],
  mech_organic: ['Automaton', 'Servitor', 'Pistoneer', 'Turbine', 'Cybershell', 'Graftbot', 'Weldbeast', 'Gearmaw', 'Drone', 'Splicemech', 'Ironlung', 'Coreframe'],
  ancient: ['Archon', 'Mask', 'Sigil', 'Oracle', 'Monarch', 'Idol', 'Glyph', 'Relic', 'Obelisk', 'Seraph', 'Sovereign', 'Watcher'],
  boss: ['Behemoth', 'Titan', 'Dreadnought', 'Colossus', 'Overlord', 'Devourer', 'Cataclysm', 'Monstrosity', 'Apex', 'Juggernaut', 'Empress', 'Leviathan'],
  experimental: ['Cube', 'Specimen', 'Tesseract', 'Anomaly', 'Prototype', 'Helix', 'Fractal', 'Singularity', 'Paradox', 'Catalyst', 'Vector', 'Matrix'],
};

const BODY_PLANS: Record<MonsterCategory, readonly string[]> = {
  insect: ['segmented_thorax', 'armored_carapace', 'slender_mantis', 'bloated_abdomen', 'winged_chitin'],
  arachnid: ['bulbous_orb', 'flat_hunter', 'scorpion_arch', 'spined_sac', 'widow_hourglass'],
  underground: ['annulated_worm', 'plated_drill', 'shovel_maw', 'rolled_pillbug', 'blind_slug'],
  alien: ['dome_cephalopod', 'lobed_brain', 'ringed_saucer', 'asymmetric_bulb', 'jelly_bell'],
  parasitic: ['pulsing_cyst', 'hooked_pod', 'cluster_spores', 'coiled_worm', 'tether_sac'],
  crystal: ['octahedron', 'cluster_spires', 'floating_prism', 'geode_shell', 'hex_column'],
  elemental: ['swirling_vortex', 'cracked_boulder', 'floating_core', 'flame_spiral', 'shard_ring'],
  shadow: ['ribbon_wisp', 'tattered_cloak', 'void_crescent', 'smoke_coil', 'fractured_eclipse'],
  amorphous: ['gel_dome', 'undulating_pool', 'bubbling_mass', 'dual_nuclei', 'flat_ooze'],
  multilimbed: ['lean_hound', 'spined_quadruped', 'hunched_stalker', 'long_loper', 'armored_charger'],
  aquatic: ['fin_torpedo', 'bell_mantle', 'coiled_eel', 'barnacle_hulk', 'ray_disk'],
  flying: ['bat_frame', 'chitin_glider', 'spectral_wing', 'talon_dive', 'manta_swoop'],
  mech_organic: ['piston_chassis', 'turbine_cage', 'fused_walker', 'boiler_shell', 'cable_spider'],
  ancient: ['concentric_mask', 'floating_obelisk', 'ringed_idol', 'halo_totem', 'tattered_monolith'],
  boss: ['titan_core', 'multi_maw_hulk', 'crowned_leviathan', 'siege_arachnid', 'cataclysm_prism'],
  experimental: ['bio_cube', 'dual_ring_core', 'fractured_prism', 'harness_orb', 'tesseract_frame'],
};

const HEAD_STRUCTURES = [
  'mandibles', 'chelicerae', 'blind_crest', 'eyestalks', 'spore_maw', 'prism_helm',
  'halo_mask', 'horn_crown', 'lamprey_ring', 'turbine_eye', 'runic_visage', 'split_beak',
];
const EYE_ORGANS = [
  'compound', 'cluster', 'single_core', 'stalked', 'slit_glow', 'ringed', 'blind_sensor', 'asymmetric',
];
const APPENDAGES = [
  'scythes', 'whips', 'stingers', 'tendrils', 'spines', 'fins', 'wings', 'pistons',
  'orbit_sigils', 'shards', 'pseudopods', 'claws',
];
const SURFACES: readonly MonsterSurfacePattern[] = [
  'scales', 'shell', 'fur', 'gel', 'crystal', 'metal', 'smoke', 'veins',
];

const PALETTES: Record<MonsterElement, Array<[string, string, string, string]>> = {
  physical: [
    ['#334155', '#475569', '#94a3b8', '#e2e8f0'],
    ['#3f3f46', '#52525b', '#a1a1aa', '#fde68a'],
    ['#44403c', '#57534e', '#d6d3d1', '#f59e0b'],
    ['#3b4252', '#4c566a', '#88c0d0', '#e5e9f0'],
  ],
  fire: [
    ['#7c2d12', '#c2410c', '#fb923c', '#fef08a'],
    ['#450a0a', '#b91c1c', '#f97316', '#fde047'],
    ['#581c1c', '#dc2626', '#fbbf24', '#fff7ed'],
    ['#27272a', '#9a3412', '#f43f5e', '#fbbf24'],
  ],
  ice: [
    ['#0c4a6e', '#0284c7', '#7dd3fc', '#e0f2fe'],
    ['#1e3a5f', '#0369a1', '#38bdf8', '#f0f9ff'],
    ['#164e63', '#06b6d4', '#a5f3fc', '#ffffff'],
    ['#1e293b', '#0ea5e9', '#bae6fd', '#67e8f9'],
  ],
  lightning: [
    ['#1e1b4b', '#312e81', '#fde047', '#fef9c3'],
    ['#0f172a', '#0284c7', '#facc15', '#38bdf8'],
    ['#3b0764', '#4338ca', '#fde047', '#22d3ee'],
    ['#1e293b', '#ca8a04', '#fef08a', '#e0f2fe'],
  ],
  poison: [
    ['#14532d', '#15803d', '#4ade80', '#bef264'],
    ['#1a2e05', '#3f6212', '#a3e635', '#ecfccb'],
    ['#064e3b', '#059669', '#34d399', '#a7f3d0'],
    ['#3b0764', '#166534', '#84cc16', '#d946ef'],
  ],
  shadow: [
    ['#0f0a1e', '#2e1065', '#a855f7', '#e879f9'],
    ['#18181b', '#3b0764', '#c084fc', '#fb7185'],
    ['#090d19', '#1e1b4b', '#7c3aed', '#22d3ee'],
    ['#1c1917', '#4c1d95', '#e11d48', '#c084fc'],
  ],
  light: [
    ['#78350f', '#b45309', '#fde047', '#fefce8'],
    ['#1e293b', '#d97706', '#fef08a', '#38bdf8'],
    ['#312e81', '#eab308', '#fef9c3', '#e0f2fe'],
    ['#4a044e', '#f59e0b', '#fdf4ff', '#fef08a'],
  ],
};

const SPECIAL_ABILITIES: Record<MonsterCategory, readonly string[]> = {
  insect: ['Chitin Burst', 'Acid Spit', 'Swarm Rush', 'Razor Mandibles'],
  arachnid: ['Web Snare', 'Venom Fangs', 'Wall Pounce', 'Brood Burst'],
  underground: ['Seismic Erupt', 'Armor Roll', 'Tunneler Ambush', 'Quake Shell'],
  alien: ['Psi Pulse', 'Gravity Well', 'Mind Static', 'Phase Blink'],
  parasitic: ['Spore Burst', 'Life Leech', 'Latch Frenzy', 'Toxin Cloud'],
  crystal: ['Prism Refract', 'Shard Volley', 'Crystalline Barrier', 'Resonance Blast'],
  elemental: ['Elem Nova', 'Storm Arc', 'Frost Ring', 'Ember Trail'],
  shadow: ['Shadow Step', 'Void Drain', 'Dark Veil', 'Eclipse Rend'],
  amorphous: ['Acid Pool', 'Split Pulse', 'Engulf Slow', 'Gel Regen'],
  multilimbed: ['Pack Howl', 'Multi-Claw', 'Spine Volley', 'Feral Lunge'],
  aquatic: ['Tidal Lash', 'Ink Cloud', 'Abyssal Bite', 'Brine Spray'],
  flying: ['Dive Bomb', 'Sonic Shriek', 'Gale Wing', 'Talon Grab'],
  mech_organic: ['Plasma Vent', 'Piston Slam', 'Overclock Surge', 'Steel Shrapnel'],
  ancient: ['Runic Curse', 'Orbit Beams', 'Astral Ward', 'Time Echo'],
  boss: ['Phase Shockwave', 'Apocalypse Beam', 'Arena Eruption', 'Cataclysm Nova'],
  experimental: ['Quantum Shift', 'Prism Matrix', 'Flux Explosion', 'Harness Discharge'],
};

let cachedMonsters: MonsterBlueprint[] | null = null;
let cachedById: Map<string, MonsterBlueprint> | null = null;
let cachedStats: MonsterDatabaseStats | null = null;
let cachedNonBoss: MonsterBlueprint[] | null = null;
let cachedBosses: MonsterBlueprint[] | null = null;
let cachedNonBossByHab: MonsterBlueprint[][] | null = null;
let cachedBossByHab: MonsterBlueprint[][] | null = null;

function rollMonsterRarity(rng: () => number, cat: MonsterCategory): MonsterRarity {
  if (cat === 'boss') {
    const r = rng();
    if (r < 0.25) return 'mythic';
    if (r < 0.62) return 'legendary';
    return 'epic';
  }
  if (cat === 'ancient' || cat === 'experimental') {
    const r = rng();
    if (r < 0.1) return 'mythic';
    if (r < 0.28) return 'legendary';
    if (r < 0.6) return 'epic';
    return 'rare';
  }
  const r = rng();
  if (r < 0.025) return 'mythic';
  if (r < 0.09) return 'legendary';
  if (r < 0.22) return 'epic';
  if (r < 0.44) return 'rare';
  if (r < 0.72) return 'uncommon';
  return 'common';
}

function rarityMultiplier(rarity: MonsterRarity): number {
  switch (rarity) {
    case 'common': return 1.0;
    case 'uncommon': return 1.15;
    case 'rare': return 1.32;
    case 'epic': return 1.54;
    case 'legendary': return 1.82;
    case 'mythic': return 2.15;
  }
}

function computeMonsterDna(m: {
  category: MonsterCategory;
  bodyPlan: string;
  limbCount: number;
  headStructure: string;
  eyeOrgan: string;
  eyeCount: number;
  surfacePattern: MonsterSurfacePattern;
  appendageStyle: string;
  element: MonsterElement;
  locomotion: MonsterLocomotion;
  primaryColor: string;
  accentColor: string;
  aiBehavior: MonsterAiBehavior;
}): string {
  return [
    m.category,
    m.bodyPlan,
    m.limbCount,
    m.headStructure,
    m.eyeOrgan,
    m.eyeCount,
    m.surfacePattern,
    m.appendageStyle,
    m.element,
    m.locomotion,
    m.primaryColor,
    m.accentColor,
    m.aiBehavior,
  ].join('|');
}

function buildAllMonsters(): {
  list: MonsterBlueprint[];
  byId: Map<string, MonsterBlueprint>;
  stats: MonsterDatabaseStats;
} {
  const rng = mulberry32(80002026);
  const list: MonsterBlueprint[] = [];
  const byId = new Map<string, MonsterBlueprint>();
  const usedSignatures = new Set<string>();
  let duplicatesRemoved = 0;

  const byCategory = {} as Record<MonsterCategory, number>;
  const byElement = {} as Record<MonsterElement, number>;
  const byRarity = {} as Record<MonsterRarity, number>;
  for (const c of MONSTER_CATEGORIES) byCategory[c] = 0;
  for (const e of MONSTER_ELEMENTS) byElement[e] = 0;
  for (const r of MONSTER_RARITY_ORDER) byRarity[r] = 0;

  let globalIndex = 0;

  for (const cat of MONSTER_CATEGORIES) {
    const meta = MONSTER_CATEGORY_META[cat];
    const bodyPool = BODY_PLANS[cat];
    const nounPool = NOUNS_BY_CAT[cat];
    const specPool = SPECIAL_ABILITIES[cat];

    for (let i = 0; i < PER_CATEGORY; i++) {
      globalIndex += 1;
      const id = `MON-${pad4(globalIndex)}`;
      const isBoss = cat === 'boss';
      const rarity = rollMonsterRarity(rng, cat);
      const rMul = rarityMultiplier(rarity);

      // Deduplicated anatomical DNA retry loop (guaranteed 0 duplicates!)
      let chosen: {
        element: MonsterElement;
        bodyPlan: string;
        limbCount: number;
        headStructure: string;
        eyeOrgan: string;
        eyeCount: number;
        surfacePattern: MonsterSurfacePattern;
        appendageStyle: string;
        locomotion: MonsterLocomotion;
        aiBehavior: MonsterAiBehavior;
        palette: [string, string, string, string];
        sig: string;
      } | null = null;

      for (let attempt = 0; attempt < 96; attempt++) {
        const element = pick(rng, MONSTER_ELEMENTS);
        const bodyPlan = pick(rng, bodyPool);
        const limbCount =
          cat === 'insect' ? 6 :
          cat === 'arachnid' ? 8 :
          cat === 'amorphous' ? 0 :
          cat === 'flying' ? 2 :
          cat === 'boss' ? 4 + (Math.floor(rng() * 3) * 2) :
          2 + Math.floor(rng() * 5) * 2;
        const headStructure = pick(rng, HEAD_STRUCTURES);
        const eyeOrgan = pick(rng, EYE_ORGANS);
        const eyeCount = eyeOrgan === 'single_core' ? 1 : eyeOrgan === 'blind_sensor' ? 0 : 2 + Math.floor(rng() * 5);
        const surfacePattern = pick(rng, SURFACES);
        const appendageStyle = pick(rng, APPENDAGES);
        const locomotion = rng() < 0.72 ? pick(rng, meta.defaultLoco) : pick(rng, ['crawl', 'fly', 'swim', 'burrow', 'roll', 'float', 'slither', 'lunge'] as MonsterLocomotion[]);
        const aiBehavior: MonsterAiBehavior = isBoss ? 'phase_boss' : pick(rng, MONSTER_AI_BEHAVIORS.slice(0, 7));
        const palette = pick(rng, PALETTES[element]);
        const sig = computeMonsterDna({
          category: cat,
          bodyPlan,
          limbCount,
          headStructure,
          eyeOrgan,
          eyeCount,
          surfacePattern,
          appendageStyle,
          element,
          locomotion,
          primaryColor: palette[0],
          accentColor: palette[2],
          aiBehavior,
        });
        if (usedSignatures.has(sig)) {
          duplicatesRemoved += 1;
          continue;
        }
        usedSignatures.add(sig);
        chosen = {
          element,
          bodyPlan,
          limbCount,
          headStructure,
          eyeOrgan,
          eyeCount,
          surfacePattern,
          appendageStyle,
          locomotion,
          aiBehavior,
          palette,
          sig,
        };
        break;
      }

      if (!chosen) {
        const element = MONSTER_ELEMENTS[i % MONSTER_ELEMENTS.length];
        const palette = PALETTES[element][i % PALETTES[element].length];
        const fallbackSig = `${cat}|fb|${i}|${globalIndex}|${element}`;
        usedSignatures.add(fallbackSig);
        chosen = {
          element,
          bodyPlan: bodyPool[i % bodyPool.length],
          limbCount: 2 + ((i * 2) % 8),
          headStructure: HEAD_STRUCTURES[i % HEAD_STRUCTURES.length],
          eyeOrgan: EYE_ORGANS[i % EYE_ORGANS.length],
          eyeCount: 1 + (i % 6),
          surfacePattern: SURFACES[i % SURFACES.length],
          appendageStyle: APPENDAGES[i % APPENDAGES.length],
          locomotion: meta.defaultLoco[i % meta.defaultLoco.length],
          aiBehavior: isBoss ? 'phase_boss' : MONSTER_AI_BEHAVIORS[i % 7],
          palette,
          sig: fallbackSig,
        };
      }

      const habitat = rng() < 0.72 ? pick(rng, meta.habitats) : Math.floor(rng() * 12);
      const prefix = pick(rng, PREFIXES_BY_ELEM[chosen.element]);
      const noun = pick(rng, nounPool);
      const suffix = i % 19 === 0 ? ` MK-${(i % 9) + 1}` : i % 29 === 0 ? ` Prime` : '';
      const name = `${prefix} ${noun}${suffix}`;

      const weakness = ELEMENT_WEAKNESS_MAP[chosen.element];
      const resistance = chosen.element === 'physical' ? 'physical' : chosen.element;

      const sizeBase = isBoss ? 1.55 : cat === 'ancient' || cat === 'mech_organic' ? 1.12 : cat === 'insect' || cat === 'amorphous' ? 0.96 : 1.0;
      const sizeScale = Number((sizeBase + (rarity === 'mythic' ? 0.2 : rarity === 'legendary' ? 0.12 : 0) + (rng() - 0.5) * 0.18).toFixed(2));

      const baseHp = isBoss
        ? Math.round((760 + rng() * 280) * rMul * 0.78)
        : cat === 'ancient' || cat === 'mech_organic' || cat === 'crystal'
          ? Math.round((88 + rng() * 48) * rMul)
          : Math.round((52 + rng() * 38) * rMul);
      const speed = Number(
        (
          (isBoss ? 1.68 : chosen.locomotion === 'fly' || chosen.locomotion === 'lunge' ? 2.85 : chosen.locomotion === 'burrow' ? 2.1 : 2.2) +
          (rng() - 0.35) * 0.65
        ).toFixed(2),
      );
      const damage = isBoss
        ? Math.round((24 + rng() * 10) * (0.9 + rMul * 0.18))
        : Math.round((10 + rng() * 9) * (0.85 + rMul * 0.22));
      const armor = isBoss ? 18 : chosen.surfacePattern === 'shell' || chosen.surfacePattern === 'metal' || chosen.surfacePattern === 'crystal' ? 10 : 2;
      const points = isBoss ? Math.round(2400 * (0.85 + rMul * 0.25)) : Math.round(140 * rMul);
      const xpValue = isBoss ? 320 : Math.round(24 * rMul);
      const coinDrop = isBoss ? Math.round(180 * rMul * 0.7) : Math.round(10 * rMul + 4);

      const bp: MonsterBlueprint = {
        id,
        index: globalIndex,
        name,
        category: cat,
        categoryLabel: meta.label,
        rarity,
        element: chosen.element,
        weakness,
        resistance,
        locomotion: chosen.locomotion,
        aiBehavior: chosen.aiBehavior,
        habitat,
        habitatLabel: DISTRICT_HABITAT_NAMES[habitat] ?? 'Downtown',
        bodyPlan: chosen.bodyPlan,
        limbCount: chosen.limbCount,
        headStructure: chosen.headStructure,
        eyeOrgan: chosen.eyeOrgan,
        eyeCount: chosen.eyeCount,
        surfacePattern: chosen.surfacePattern,
        appendageStyle: chosen.appendageStyle,
        sizeScale,
        primaryColor: chosen.palette[0],
        secondaryColor: chosen.palette[1],
        accentColor: chosen.palette[2],
        glowColor: chosen.palette[3],
        hp: baseHp,
        speed: Math.max(1.2, speed),
        damage,
        armor,
        points,
        xpValue,
        coinDrop,
        specialAbility: pick(rng, specPool),
        isBoss,
        dnaSignature: chosen.sig,
      };

      list.push(bp);
      byId.set(id, bp);
      byCategory[cat] += 1;
      byElement[bp.element] += 1;
      byRarity[bp.rarity] += 1;
    }
  }

  return {
    list,
    byId,
    stats: {
      total: list.length,
      uniqueCount: usedSignatures.size,
      duplicatesRemoved,
      byCategory,
      byElement,
      byRarity,
    },
  };
}

function ensureInit(): void {
  if (!cachedMonsters || !cachedById || !cachedStats) {
    const built = buildAllMonsters();
    cachedMonsters = built.list;
    cachedById = built.byId;
    cachedStats = built.stats;
    const nonBoss: MonsterBlueprint[] = [];
    const bosses: MonsterBlueprint[] = [];
    const nbByHab: MonsterBlueprint[][] = Array.from({length: 16}, () => []);
    const bByHab: MonsterBlueprint[][] = Array.from({length: 16}, () => []);
    for (let i = 0; i < built.list.length; i++) {
      const m = built.list[i];
      const h = Math.max(0, Math.min(15, m.habitat | 0));
      if (m.isBoss) {
        bosses.push(m);
        bByHab[h].push(m);
      } else {
        nonBoss.push(m);
        nbByHab[h].push(m);
      }
    }
    cachedNonBoss = nonBoss;
    cachedBosses = bosses;
    cachedNonBossByHab = nbByHab;
    cachedBossByHab = bByHab;
  }
}

export function getAllMonsters(): MonsterBlueprint[] {
  ensureInit();
  return cachedMonsters!;
}

export function getMonsterById(id: string | undefined | null): MonsterBlueprint | undefined {
  if (!id) return undefined;
  ensureInit();
  return cachedById!.get(id);
}

export function getMonsterDatabaseStats(): MonsterDatabaseStats {
  ensureInit();
  return cachedStats!;
}

export function pickMonsterForDistrict(
  districtId: number,
  seedHint: number,
  allowBoss = false,
): MonsterBlueprint {
  ensureInit();
  const mappedHab =
    districtId === 12 ? 1 : districtId === 13 ? 7 : districtId === 14 ? 10 : districtId === 15 ? 1 : districtId % 12;
  const matching = allowBoss ? cachedBossByHab![mappedHab] : cachedNonBossByHab![mappedHab];
  const pool =
    matching && matching.length > 0
      ? matching
      : allowBoss
        ? cachedMonsters!
        : cachedNonBoss!;
  const hash = Math.abs(Math.imul(seedHint ^ 0x9e3779b1, 2654435761)) >>> 0;
  return pool[hash % pool.length];
}

export function pickBossMonster(districtId: number, seedHint: number): MonsterBlueprint {
  ensureInit();
  const safeDist = Math.max(0, Math.min(15, districtId | 0));
  const habBosses = cachedBossByHab![safeDist];
  const pool = habBosses && habBosses.length > 0 ? habBosses : cachedBosses!;
  const hash = Math.abs(Math.imul(seedHint ^ 0x85ebca6b, 2246822519)) >>> 0;
  return pool[hash % pool.length];
}
