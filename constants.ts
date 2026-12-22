import {SpriteConfig} from './utils/helper';

/**
 * Dark-fantasy semi-realistic isometric palette & typography for
 * Dead Zone: The Forgotten City.
 */
export const THEME = {
  fontDisplay: "'Silkscreen', 'Press Start 2P', monospace",
  fontBody: "'JetBrains Mono', 'Courier New', monospace",
  bgVoid: '#0e1120',
  asphalt: '#1e2436',
  asphaltAlt: '#171c2b',
  sidewalk: '#384158',
  sidewalkEdge: '#4d5875',
  laneMark: '#d9a441',
  buildingRoof: '#1b2236',
  buildingWall: '#22293e',
  buildingTrim: '#4c5b82',
  windowDark: '#101627',
  windowBroken: '#222c42',
  hazardAmber: '#f59e0b',
  hazardRed: '#e11d48',
  bioViolet: '#7c3aed',
  bioCyan: '#22d3ee',
  extractGreen: '#10b981',
  ammoGold: '#fbbf24',
  medkitMint: '#34d399',
  keyCyan: '#38bdf8',
  panelBg: '#0e1120',
  panelBorder: '#334155',
  textPrimary: '#f3f4f6',
  textMuted: '#9ca3af',
  hpFull: '#22c55e',
  hpWarn: '#f59e0b',
  hpCrit: '#e11d48',
  staminaBar: '#22d3ee',
  darknessColor: 'rgba(14, 17, 32, 0.34)',
  flashlightWarm: 'rgba(255, 244, 214, 0.28)',
  fireGlow: 'rgba(255, 130, 35, 0.42)',
  muzzleFlash: '#fef08a',
  bloodSplat: '#7f1d1d',
  smokePuff: '#4b5563',
} as const;

export const CONFIG = {
  playerSprite: {
    value: undefined as SpriteConfig | undefined,
    type: 'sprite',
    label: 'Player Sprite',
    group: 'Visuals',
  },

  // --- GAME ---
  title: {
    value: 'Dead Zone: Anime Apocalypse',
    type: 'string',
    label: 'Game Title',
    group: 'GAME',
  },
  baseCanvasWidth: {
    value: 1280,
    type: 'number',
    label: 'Base Canvas Width',
    group: 'GAME',
  },
  baseCanvasHeight: {
    value: 720,
    type: 'number',
    label: 'Base Canvas Height',
    group: 'GAME',
  },

  // --- SYSTEM ---
  targetFPS: {
    value: 60,
    type: 'number',
    label: 'Target FPS',
    group: 'SYSTEM',
  },
  stepMs: {
    value: 1000 / 60,
    type: 'number',
    label: 'Step MS',
    group: 'SYSTEM',
  },
  maxSubSteps: {
    value: 5,
    type: 'number',
    label: 'Max Sub Steps',
    group: 'SYSTEM',
  },

  // --- THEME ---
  backgroundColor: {
    value: THEME.bgVoid,
    type: 'color',
    label: 'Background Color',
    group: 'THEME',
  },
  primaryColor: {
    value: THEME.hazardAmber,
    type: 'color',
    label: 'Primary Color',
    group: 'THEME',
  },
  fontFamily: {
    value: THEME.fontDisplay,
    type: 'string',
    label: 'Font Family',
    group: 'THEME',
  },

  // --- AUDIO ---
  defaultMusicVolume: {
    value: 0.14,
    type: 'number',
    label: 'Default Music Volume',
    group: 'AUDIO',
  },
  defaultSfxVolume: {
    value: 0.65,
    type: 'number',
    label: 'Default SFX Volume',
    group: 'AUDIO',
  },

  // --- WORLD (Isometric tile units: 128x128 = 4x4 grid of 32x32 districts) ---
  worldCols: {
    value: 128,
    type: 'number',
    label: 'World Tile Columns',
    group: 'WORLD',
  },
  worldRows: {
    value: 128,
    type: 'number',
    label: 'World Tile Rows',
    group: 'WORLD',
  },
  defaultCameraZoom: {
    value: 0.82,
    type: 'number',
    label: 'Default Camera Zoom',
    group: 'WORLD',
  },
  minCameraZoom: {
    value: 0.55,
    type: 'number',
    label: 'Min Camera Zoom',
    group: 'WORLD',
  },
  maxCameraZoom: {
    value: 1.45,
    type: 'number',
    label: 'Max Camera Zoom',
    group: 'WORLD',
  },
  cameraFollowRate: {
    value: 8.5,
    type: 'number',
    label: 'Camera Follow Rate',
    group: 'WORLD',
  },
  cameraLookAheadPx: {
    value: 56,
    type: 'number',
    label: 'Camera Look Ahead',
    group: 'WORLD',
  },
  flashlightRange: {
    value: 410,
    type: 'number',
    label: 'Flashlight Range',
    group: 'WORLD',
  },
  flashlightHalfAngleDeg: {
    value: 33,
    type: 'number',
    label: 'Flashlight Half Angle',
    group: 'WORLD',
  },
  ambientGlowRadius: {
    value: 118,
    type: 'number',
    label: 'Ambient Glow Radius',
    group: 'WORLD',
  },
  dayCycleSeconds: {
    value: 180,
    type: 'number',
    label: 'Day/Night Cycle Seconds',
    group: 'WORLD',
  },
  weatherCycleSeconds: {
    value: 65,
    type: 'number',
    label: 'Weather Cycle Seconds',
    group: 'WORLD',
  },

  // --- PLAYER & COMBAT (in world tile units / sec) ---
  playerMaxHealth: {
    value: 100,
    type: 'number',
    label: 'Player Max Health',
    group: 'Rules',
  },
  playerWalkSpeed: {
    value: 140,
    type: 'number',
    label: 'Player Walk Speed',
    group: 'Physics',
  },
  playerSprintMultiplier: {
    value: 1.52,
    type: 'number',
    label: 'Sprint Multiplier',
    group: 'Physics',
  },
  playerRadiusTiles: {
    value: 0.34,
    type: 'number',
    label: 'Player Tile Radius',
    group: 'Physics',
  },
  playerInvulnSeconds: {
    value: 0.58,
    type: 'number',
    label: 'Hit Invuln Seconds',
    group: 'Rules',
  },
  maxStamina: {
    value: 100,
    type: 'number',
    label: 'Max Stamina',
    group: 'Rules',
  },
  staminaDrainPerSec: {
    value: 32,
    type: 'number',
    label: 'Stamina Drain Rate',
    group: 'Rules',
  },
  staminaRegenPerSec: {
    value: 28,
    type: 'number',
    label: 'Stamina Regen Rate',
    group: 'Rules',
  },
  staminaRegenDelay: {
    value: 0.5,
    type: 'number',
    label: 'Stamina Regen Delay',
    group: 'Rules',
  },
  magazineSize: {
    value: 12,
    type: 'number',
    label: 'Magazine Size',
    group: 'Rules',
  },
  bulletDamage: {
    value: 24,
    type: 'number',
    label: 'Bullet Damage',
    group: 'Rules',
  },
  baseSpawnInterval: {
    value: 2.35,
    type: 'number',
    label: 'Base Spawn Interval',
    group: 'Enemies',
  },
  maxZombiePool: {
    value: 90,
    type: 'number',
    label: 'Max Zombie Pool',
    group: 'Enemies',
  },
  activeZombieCap: {
    value: 38,
    type: 'number',
    label: 'Active Zombie Cap',
    group: 'Enemies',
  },
  dropChance: {
    value: 0.42,
    type: 'number',
    label: 'Drop Chance',
    group: 'Rules',
  },
  medkitHealAmount: {
    value: 45,
    type: 'number',
    label: 'Medkit Heal Amount',
    group: 'Rules',
  },
  pickupRadiusTiles: {
    value: 0.72,
    type: 'number',
    label: 'Pickup Tile Radius',
    group: 'Rules',
  },
  interactRadiusTiles: {
    value: 1.85,
    type: 'number',
    label: 'Interact Tile Radius',
    group: 'Rules',
  },
  launchReadySeconds: {
    value: 1.2,
    type: 'number',
    label: 'Launch Ready Seconds',
    group: 'Rules',
  },

  // --- CONTROLS ---
  touchDeadZone: {
    value: 0.09,
    type: 'number',
    label: 'Touch Dead Zone',
    group: 'CONTROLS',
  },
  touchSteerExpo: {
    value: 1.15,
    type: 'number',
    label: 'Touch Response Curve',
    group: 'CONTROLS',
  },
  steerRate: {
    value: 15,
    type: 'number',
    label: 'Movement Response Rate',
    group: 'CONTROLS',
  },
  steerReturnRate: {
    value: 12,
    type: 'number',
    label: 'Movement Stop Rate',
    group: 'CONTROLS',
  },
  counterSteerBoost: {
    value: 1.45,
    type: 'number',
    label: 'Counter-Steer Turnaround Boost',
    group: 'CONTROLS',
  },
  stickRadiusPx: {
    value: 58,
    type: 'number',
    label: 'Stick Travel Radius',
    group: 'CONTROLS',
  },
  aimAssistDegrees: {
    value: 16,
    type: 'number',
    label: 'Touch Aim Assist Deg',
    group: 'CONTROLS',
  },
};

const {playgroundConfig} = globalThis as {
  playgroundConfig?: Record<string, unknown>;
};
if (playgroundConfig) {
  for (const [key, value] of Object.entries(playgroundConfig)) {
    if (key in CONFIG) {
      Object.assign(CONFIG[key as keyof typeof CONFIG], {value});
    }
  }
}

export type ConfigKey = keyof typeof CONFIG;

export function getConfig<K extends ConfigKey>(
  key: K,
): (typeof CONFIG)[K]['value'] {
  return CONFIG[key].value;
}

export const PRESETS = {};

export const STORAGE_KEYS = {
  bestScore: 'dead_zone_best_score_v1',
  bestTime: 'dead_zone_best_time_v1',
  saveData: 'dead_zone_forgotten_city_save_v1',
  audioPrefs: 'dead_zone_audio_prefs_v1',
  cameraZoom: 'dead_zone_camera_zoom_v1',
  perfMonitorEnabled: 'dead_zone_perf_monitor_enabled_v1',
  perfMonitorExpanded: 'dead_zone_perf_monitor_expanded_v1',
} as const;

export const TOTAL_LEVELS = 1;
