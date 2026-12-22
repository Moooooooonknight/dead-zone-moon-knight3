// tslint:disable
/* eslint-disable */
import {MonsterCategory} from './monsterDatabase';

export type QuestCategory =
  | 'main'
  | 'side'
  | 'daily'
  | 'exploration'
  | 'rescue'
  | 'gather'
  | 'hunt'
  | 'boss'
  | 'defense';

export interface QuestDef {
  id: string;
  title: string;
  category: QuestCategory;
  difficulty: 'Easy' | 'Normal' | 'Hard' | 'Mythic';
  description: string;
  targetType:
    | 'kills_any'
    | 'kills_category'
    | 'discover_monsters'
    | 'liberate_districts'
    | 'rescue_survivors'
    | 'collect_shards'
    | 'kill_boss'
    | 'talk_npcs'
    | 'upgrade_weapon';
  targetCategory?: MonsterCategory;
  targetCount: number;
  districtId?: number;
  rewards: {
    coins: number;
    xp: number;
    scrap: number;
    shards: number;
    score: number;
    banner: string;
  };
}

export const QUEST_CATEGORY_COLORS: Record<QuestCategory, string> = {
  main: '#22d3ee',
  side: '#fbbf24',
  daily: '#34d399',
  exploration: '#38bdf8',
  rescue: '#10b981',
  gather: '#a855f7',
  hunt: '#f97316',
  boss: '#f43f5e',
  defense: '#e879f9',
};

export const QUEST_DEFS: QuestDef[] = [
  // Main
  {
    id: 'qm_first_blood',
    title: 'Clear the Perimeter',
    category: 'main',
    difficulty: 'Easy',
    description: 'Eliminate 10 infected or monsters in the Forgotten City.',
    targetType: 'kills_any',
    targetCount: 10,
    rewards: {coins: 120, xp: 80, scrap: 30, shards: 2, score: 300, banner: 'QUEST: +120 COINS · +2 SHARDS'},
  },
  {
    id: 'qm_meet_allies',
    title: 'Unite the Five Survivors',
    category: 'main',
    difficulty: 'Normal',
    description: 'Speak with all 5 story NPCs across the city.',
    targetType: 'talk_npcs',
    targetCount: 5,
    rewards: {coins: 320, xp: 240, scrap: 80, shards: 5, score: 850, banner: 'ALLIES UNITED: +320 COINS · +5 SHARDS'},
  },

  // Side
  {
    id: 'qs_blacksmith',
    title: 'Tempered Steel',
    category: 'side',
    difficulty: 'Easy',
    description: 'Upgrade any weapon at Master Forge Taro (Lv.2+).',
    targetType: 'upgrade_weapon',
    targetCount: 1,
    rewards: {coins: 95, xp: 60, scrap: 35, shards: 2, score: 220, banner: 'SIDE QUEST: +95 COINS · +35 SCRAP'},
  },

  // Daily
  {
    id: 'qd_daily_sweep',
    title: 'Daily Night Purge',
    category: 'daily',
    difficulty: 'Normal',
    description: 'Defeat 25 monsters or zombies in your patrol.',
    targetType: 'kills_any',
    targetCount: 25,
    rewards: {coins: 180, xp: 120, scrap: 45, shards: 3, score: 450, banner: 'DAILY COMPLETE: +180 COINS · +3 SHARDS'},
  },

  // Exploration
  {
    id: 'qe_codex_10',
    title: 'Field Bestiary I',
    category: 'exploration',
    difficulty: 'Easy',
    description: 'Discover 10 unique non-human monster species.',
    targetType: 'discover_monsters',
    targetCount: 10,
    rewards: {coins: 150, xp: 100, scrap: 30, shards: 3, score: 400, banner: 'BESTIARY I: +150 COINS · +3 SHARDS'},
  },
  {
    id: 'qe_codex_30',
    title: 'Field Bestiary II',
    category: 'exploration',
    difficulty: 'Hard',
    description: 'Discover 30 unique non-human monster species.',
    targetType: 'discover_monsters',
    targetCount: 30,
    rewards: {coins: 360, xp: 240, scrap: 75, shards: 6, score: 900, banner: 'BESTIARY II: +360 COINS · +6 SHARDS'},
  },

  // Rescue
  {
    id: 'qr_save_three',
    title: 'Bring Them Home',
    category: 'rescue',
    difficulty: 'Normal',
    description: 'Rescue 3 stranded survivors into Safe Houses.',
    targetType: 'rescue_survivors',
    targetCount: 3,
    rewards: {coins: 200, xp: 140, scrap: 55, shards: 3, score: 500, banner: 'RESCUE: +200 COINS · +55 SCRAP'},
  },

  // Gather
  {
    id: 'qg_shards_5',
    title: 'Elemental Harvest',
    category: 'gather',
    difficulty: 'Normal',
    description: 'Collect 5 Elemental Shards from monsters.',
    targetType: 'collect_shards',
    targetCount: 5,
    rewards: {coins: 160, xp: 110, scrap: 40, shards: 3, score: 380, banner: 'GATHER: +160 COINS · +3 SHARDS'},
  },

  // Hunt Contracts (targeting real 8,000-DB monster categories!)
  {
    id: 'qh_insects',
    title: 'Contract: Chitin Swarm',
    category: 'hunt',
    difficulty: 'Normal',
    description: 'Hunt 3 Giant Insects or Arachnids.',
    targetType: 'kills_category',
    targetCategory: 'insect',
    targetCount: 3,
    rewards: {coins: 175, xp: 115, scrap: 35, shards: 3, score: 420, banner: 'CONTRACT DONE: +175 COINS'},
  },
  {
    id: 'qh_crystal',
    title: 'Contract: Shatter the Prisms',
    category: 'hunt',
    difficulty: 'Hard',
    description: 'Defeat 3 Crystal Creatures.',
    targetType: 'kills_category',
    targetCategory: 'crystal',
    targetCount: 3,
    rewards: {coins: 220, xp: 150, scrap: 45, shards: 4, score: 520, banner: 'CONTRACT DONE: +220 COINS · +4 SHARDS'},
  },
  {
    id: 'qh_shadow',
    title: 'Contract: Banish the Void',
    category: 'hunt',
    difficulty: 'Hard',
    description: 'Defeat 3 Shadow Creatures.',
    targetType: 'kills_category',
    targetCategory: 'shadow',
    targetCount: 3,
    rewards: {coins: 240, xp: 165, scrap: 50, shards: 4, score: 560, banner: 'CONTRACT DONE: +240 COINS · +4 SHARDS'},
  },
  {
    id: 'qh_flying',
    title: 'Contract: Clear the Skies',
    category: 'hunt',
    difficulty: 'Normal',
    description: 'Eliminate 3 Flying Predators.',
    targetType: 'kills_category',
    targetCategory: 'flying',
    targetCount: 3,
    rewards: {coins: 210, xp: 145, scrap: 40, shards: 3, score: 480, banner: 'CONTRACT DONE: +210 COINS'},
  },

  // Boss
  {
    id: 'qb_apex_titan',
    title: 'Slay a Titan Boss',
    category: 'boss',
    difficulty: 'Mythic',
    description: 'Defeat any Massive Monster Boss or the Bio-Lab Boss.',
    targetType: 'kill_boss',
    targetCount: 1,
    districtId: 11,
    rewards: {coins: 550, xp: 400, scrap: 120, shards: 10, score: 1500, banner: 'BOSS BOUNTY: +550 COINS · +10 SHARDS'},
  },

  // Defense
  {
    id: 'qd_liberate_two',
    title: 'Reclaim the City',
    category: 'defense',
    difficulty: 'Hard',
    description: 'Liberate 2 infected city districts.',
    targetType: 'liberate_districts',
    targetCount: 2,
    rewards: {coins: 340, xp: 240, scrap: 90, shards: 6, score: 850, banner: 'DEFENSE: +340 COINS · +6 SHARDS'},
  },
];
