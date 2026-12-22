// tslint:disable
/* eslint-disable */
import {AnimeNpcId, WeaponId} from './types';

export interface DialogueReward {
  ammo?: number;
  medkits?: number;
  scrap?: number;
  armor?: number;
  bioHerbs?: number;
  bioCores?: number;
  pulseCharges?: number;
  xp?: number;
  score?: number;
  unlockWeapon?: WeaponId;
  docId?: string;
  bossWeaknessBonus?: boolean;
  medbayDiscount?: boolean;
  ammoDiscount?: boolean;
  storyStageAdvanceTo?: number;
  completeQuestId?: string;
  banner: string;
}

export interface DialogueChoiceDef {
  id: string;
  label: string;
  tone: 'compassionate' | 'pragmatic' | 'tactical' | 'intel';
  replyLine: string;
  reward: DialogueReward;
}

export interface AnimeNpcDef {
  id: AnimeNpcId;
  name: string;
  shortName: string;
  role: string;
  districtId: number;
  wx: number;
  wy: number;
  coatColor: string;
  hairColor: string;
  accentColor: string;
  questId: string;
  questTitle: string;
  questDesc: string;
  introLine: string;
  repeatLine: string;
  choices: [DialogueChoiceDef, DialogueChoiceDef];
}

/**
 * 5 unique original anime-inspired allied NPCs placed across reachable districts.
 * Dr. Hana Mori stands near the starting Safe House intersection so players meet her within seconds!
 */
export const ANIME_NPCS: AnimeNpcDef[] = [
  {
    id: 'hana',
    name: 'Dr. Hana Mori',
    shortName: 'HANA',
    role: 'Military Medic',
    districtId: 1, // Residential Suburbs (right near player start, clear of monument worship arc!)
    wx: 44.2,
    wy: 13.8,
    coatColor: '#e2f2f1',
    hairColor: '#cbd5e1',
    accentColor: '#2dd4bf',
    questId: 'q_hana_triage',
    questTitle: 'Triage Protocol',
    questDesc: 'Speak with Dr. Hana, smash supply crates, and claim the Safe House.',
    introLine:
      'Sgt. Vance! You made it through the fog. Infected are swarming the curb — I packed emergency field serum. How are we moving?',
    repeatLine:
      'Stay in the floodlights if Night Hunters show up. Patch your armor before pushing south toward the Bio-Lab.',
    choices: [
      {
        id: 'hana_compassion',
        label: 'Share field rations & protect the triage',
        tone: 'compassionate',
        replyLine:
          'Thank you, Kai. That restores my faith in this squad. Take my spare Medkits and Med Bay access — healing costs less from now on.',
        reward: {
          medkits: 2,
          bioHerbs: 3,
          xp: 55,
          score: 250,
          medbayDiscount: true,
          storyStageAdvanceTo: 1,
          completeQuestId: 'q_hana_triage',
          banner: 'DR. HANA: +2 MEDKITS · +3 HERBS · MED BAY DISCOUNT',
        },
      },
      {
        id: 'hana_pragmatic',
        label: 'Prioritize combat readiness & armor',
        tone: 'pragmatic',
        replyLine:
          'Smart call. If you drop, nobody here makes it. Take this ceramic Armor Plate, extra sidearm rounds, and a pulse sample.',
        reward: {
          armor: 60,
          ammo: 24,
          bioCores: 1,
          xp: 55,
          score: 250,
          storyStageAdvanceTo: 1,
          completeQuestId: 'q_hana_triage',
          banner: 'DR. HANA: +60 ARMOR · +24 AMMO · +1 BIO-CORE',
        },
      },
    ],
  },
  {
    id: 'ren',
    name: 'Sgt. Ren Takahashi',
    shortName: 'REN',
    role: 'Veteran Soldier',
    districtId: 4, // Police Headquarters
    wx: 15.0,
    wy: 45.2,
    coatColor: '#3f4f3c',
    hairColor: '#1e242b',
    accentColor: '#f59e0b',
    questId: 'q_ren_sector',
    questTitle: 'Hold the Precinct',
    questDesc: 'Rendezvous with Sgt. Ren at Police HQ to secure heavy firepower.',
    introLine:
      'Vance! Good eyes still spotting clean silhouettes in this mist. Armored units broke our barricades at Police HQ. Pick your loadout.',
    repeatLine:
      'Aim center mass and dodge through their lunges. Knife strikes stun fast ones and save brass.',
    choices: [
      {
        id: 'ren_tactical',
        label: 'Request the MP5-K SMG for suppression',
        tone: 'tactical',
        replyLine:
          'Take it — keep bursts tight and aim for the visor seam. I left extra magazines in the grip.',
        reward: {
          unlockWeapon: 'smg',
          ammo: 30,
          scrap: 25,
          xp: 80,
          score: 350,
          storyStageAdvanceTo: 2,
          completeQuestId: 'q_ren_sector',
          banner: 'SGT. REN: MP5-K SMG UNLOCKED · +30 AMMO',
        },
      },
      {
        id: 'ren_support',
        label: 'Salvage armor plates & frag pulse charge',
        tone: 'pragmatic',
        replyLine:
          'Solid grit. Strap this plate carrier tight and toss that Pulse Charge when Night Hunters box you in.',
        reward: {
          armor: 80,
          pulseCharges: 2,
          scrap: 40,
          xp: 80,
          score: 350,
          storyStageAdvanceTo: 2,
          completeQuestId: 'q_ren_sector',
          banner: 'SGT. REN: +80 ARMOR · +2 PULSE CHARGES',
        },
      },
    ],
  },
  {
    id: 'mira',
    name: 'Mira Sato',
    shortName: 'MIRA',
    role: 'Mysterious Survivor',
    districtId: 9, // Abandoned University
    wx: 46.8,
    wy: 77.2,
    coatColor: '#241436',
    hairColor: '#3b0764',
    accentColor: '#c084fc',
    questId: 'q_mira_intel',
    questTitle: 'Violet Signal',
    questDesc: 'Meet Mira Sato at the University to decode the Bio-Colossus weakness.',
    introLine:
      'You hear that low piano echo in the mist too, don’t you? The violet core inside the Bio-Lab reacts to resonance. I decoded their lab logs.',
    repeatLine:
      'Strike the glowing violet chest core when it slams. Keep your Pulse Charges for phase two.',
    choices: [
      {
        id: 'mira_intel',
        label: 'Demand full Bio-Colossus weakness intel',
        tone: 'intel',
        replyLine:
          'Direct as always. Fine — target the exposed crest after each shockwave. Your rounds now deal +20% bonus damage to the Boss.',
        reward: {
          bossWeaknessBonus: true,
          docId: 'doc_uni_04',
          bioCores: 1,
          xp: 100,
          score: 450,
          storyStageAdvanceTo: 3,
          completeQuestId: 'q_mira_intel',
          banner: 'MIRA SATO: +20% BOSS DAMAGE · INTEL LOGGED',
        },
      },
      {
        id: 'mira_compassion',
        label: 'Offer safe passage to the northern Safe House',
        tone: 'compassionate',
        replyLine:
          'Nobody offered me a roof since day one. Here — take these Bio-Cores and rare herbs from the greenhouse vault.',
        reward: {
          bioCores: 2,
          bioHerbs: 4,
          pulseCharges: 1,
          medkits: 1,
          xp: 100,
          score: 450,
          storyStageAdvanceTo: 3,
          completeQuestId: 'q_mira_intel',
          banner: 'MIRA SATO: +2 BIO-CORES · +4 HERBS · +1 PULSE',
        },
      },
    ],
  },
  {
    id: 'leo',
    name: 'Leo Park',
    shortName: 'LEO',
    role: 'Tactical Engineer',
    districtId: 7, // Industrial Factories
    wx: 110.8,
    wy: 45.8,
    coatColor: '#f59e0b',
    hairColor: '#9a4420',
    accentColor: '#fbbf24',
    questId: 'q_leo_workshop',
    questTitle: 'Spark & Turret',
    questDesc: 'Visit Leo Park in the Industrial sector to unlock engineering supplies.',
    introLine:
      'Whoa, Sergeant! Good timing — I just finished soldering a motion-tracking laser turret! Help me keep these alleys clear and your Safe Houses can glow like daylight.',
    repeatLine:
      'Open BAG → BUILD anytime to deploy Floodlights, Med Bays, Ammo Workshops, or an Auto-Turret right outside Safe Houses!',
    choices: [
      {
        id: 'leo_scrap',
        label: 'Take workshop scrap & crafting discount',
        tone: 'pragmatic',
        replyLine:
          'Boom! Cheaper ammo crafting online, plus a fresh crate of machined scrap right here.',
        reward: {
          scrap: 75,
          ammoDiscount: true,
          xp: 90,
          score: 400,
          storyStageAdvanceTo: 4,
          completeQuestId: 'q_leo_workshop',
          banner: 'LEO PARK: +75 SCRAP · AMMO CRAFT DISCOUNT',
        },
      },
      {
        id: 'leo_gadgets',
        label: 'Load up Pulse Charges & combat shotgun shells',
        tone: 'tactical',
        replyLine:
          'My favorite answer! Two fresh EMP Pulse Charges and a tactical stock of scrap for field repairs.',
        reward: {
          pulseCharges: 2,
          scrap: 45,
          armor: 45,
          xp: 90,
          score: 400,
          storyStageAdvanceTo: 4,
          completeQuestId: 'q_leo_workshop',
          banner: 'LEO PARK: +2 PULSE CHARGES · +45 SCRAP · +45 ARMOR',
        },
      },
    ],
  },
  {
    id: 'victor',
    name: 'Cmdr. Victor Reyes',
    shortName: 'REYES',
    role: 'Sector Commander',
    districtId: 2, // Military Base
    wx: 78.6,
    wy: 14.0,
    coatColor: '#261e2e',
    hairColor: '#475569',
    accentColor: '#f43f5e',
    questId: 'q_victor_apex',
    questTitle: 'Operation Eclipse',
    questDesc: 'Meet Cmdr. Reyes, then assault the SE Bio-Lab and defeat the Bio-Colossus.',
    introLine:
      'Sgt. Vance. Command is counting on one last push. The Bio-Colossus sits in the southeast Research Facility. When that titan falls, extraction opens for every survivor.',
    repeatLine:
      'The Bio-Lab lies southeast. Clear the threat and liberate the Forgotten City.',
    choices: [
      {
        id: 'victor_command',
        label: 'Accept command strike authorization',
        tone: 'tactical',
        replyLine:
          'Authorization granted. Take full tactical armor, a Pulse Charge, and the X-9 containment intel. Bring the dawn back, Sergeant.',
        reward: {
          armor: 100,
          pulseCharges: 2,
          ammo: 40,
          docId: 'doc_mil_01',
          xp: 120,
          score: 500,
          storyStageAdvanceTo: 5,
          completeQuestId: 'q_victor_apex',
          banner: 'CMDR. REYES: +100 ARMOR · +2 PULSES · +40 AMMO',
        },
      },
      {
        id: 'victor_supply',
        label: 'Prioritize survivor evac medkits & scrap',
        tone: 'compassionate',
        replyLine:
          'Spoken like a true officer. Take every spare Medkit and Scrap kit we locked down. Protect them.',
        reward: {
          medkits: 3,
          scrap: 90,
          bioCores: 1,
          docId: 'doc_mil_01',
          xp: 120,
          score: 500,
          storyStageAdvanceTo: 5,
          completeQuestId: 'q_victor_apex',
          banner: 'CMDR. REYES: +3 MEDKITS · +90 SCRAP · +1 CORE',
        },
      },
    ],
  },
];

export interface StoryMissionStage {
  stage: number;
  title: string;
  hint: string;
}

export const STORY_STAGES: StoryMissionStage[] = [
  {stage: 0, title: 'Speak with Dr. Hana Mori', hint: 'Meet Hana near the starting Safe House [E]'},
  {stage: 1, title: 'Rendezvous with Sgt. Ren', hint: 'Head SW to Police HQ for heavy arms'},
  {stage: 2, title: 'Decode Mira’s Lab Intel', hint: 'Find Mira Sato at Abandoned University'},
  {stage: 3, title: 'Power Leo’s Workshop', hint: 'Meet Leo Park in the Industrial Factories'},
  {stage: 4, title: 'Report to Cmdr. Reyes', hint: 'Visit Military Base (N) for Operation Eclipse'},
  {stage: 5, title: 'Defeat the Bio-Colossus', hint: 'Assault SE Secret Bio-Lab & slay the Boss'},
];

export type CraftRecipeId = 'ammo' | 'medkit' | 'armor' | 'pulse';

export interface CraftRecipe {
  id: CraftRecipeId;
  name: string;
  desc: string;
  scrapCost: number;
  herbsCost: number;
  coresCost: number;
  accent: string;
}

export const CRAFT_RECIPES: CraftRecipe[] = [
  {
    id: 'ammo',
    name: 'Ammo Bundle',
    desc: '+28 reserve rounds for equipped weapon',
    scrapCost: 18,
    herbsCost: 0,
    coresCost: 0,
    accent: '#fbbf24',
  },
  {
    id: 'medkit',
    name: 'Field Medkit',
    desc: '+1 Medkit (+45 HP heal)',
    scrapCost: 12,
    herbsCost: 2,
    coresCost: 0,
    accent: '#34d399',
  },
  {
    id: 'armor',
    name: 'Ceramic Armor Plate',
    desc: '+50 Armor shield protection',
    scrapCost: 24,
    herbsCost: 0,
    coresCost: 0,
    accent: '#38bdf8',
  },
  {
    id: 'pulse',
    name: 'Bio-Pulse Charge',
    desc: '+1 EMP blast charge [G] for hordes/boss',
    scrapCost: 22,
    herbsCost: 0,
    coresCost: 1,
    accent: '#c084fc',
  },
];

export type SafeHouseUpgradeKey = 'lights' | 'medbay' | 'workshop' | 'turret';

export interface SafeHouseUpgradeDef {
  key: SafeHouseUpgradeKey;
  name: string;
  desc: string;
  scrapCost: number;
  coresCost: number;
  accent: string;
}

export const SAFE_HOUSE_UPGRADES: SafeHouseUpgradeDef[] = [
  {
    key: 'lights',
    name: 'Perimeter Floodlights',
    desc: 'Brightens Safe House zone & slows nearby zombies',
    scrapCost: 35,
    coresCost: 0,
    accent: '#fde047',
  },
  {
    key: 'medbay',
    name: 'Field Med Bay',
    desc: 'Auto-regenerates HP swiftly near claimed Safe Houses',
    scrapCost: 45,
    coresCost: 0,
    accent: '#34d399',
  },
  {
    key: 'workshop',
    name: 'Ammo Workshop',
    desc: 'Discounts ammo crafting & refills reserve near Safe Houses',
    scrapCost: 50,
    coresCost: 0,
    accent: '#38bdf8',
  },
  {
    key: 'turret',
    name: 'Auto-Turret Beacon',
    desc: 'Deploys visible laser turrets at claimed Safe Houses',
    scrapCost: 65,
    coresCost: 1,
    accent: '#f43f5e',
  },
];
