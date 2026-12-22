// tslint:disable
/* eslint-disable */
import {
  Building,
  BuildingKind,
  Bunker,
  CityMapData,
  DistrictState,
  DistrictType,
  Pickup,
  Prop,
  PropKind,
  Puddle,
  SafeHouse,
  Survivor,
  TileKind,
  WeaponId,
} from './types';

export const DIST_COLS = 4;
export const DIST_ROWS = 4;
export const DIST_SIZE = 32;
export const MAP_COLS = DIST_COLS * DIST_SIZE; // 128
export const MAP_ROWS = DIST_ROWS * DIST_SIZE; // 128 (16,384 seamless tiles!)
export const CHUNK_SIZE = 16;
export const CHUNK_COLS = Math.ceil(MAP_COLS / CHUNK_SIZE); // 8
export const CHUNK_ROWS = Math.ceil(MAP_ROWS / CHUNK_SIZE); // 8

// Seamless 6-lane grand cross-highways inside every 32x32 district
export const ROAD_MIN = 13;
export const ROAD_MAX = 18;

export const TILE_INDEX: Record<TileKind, number> = {
  asphalt: 0,
  road_ns: 1,
  road_ew: 2,
  road_cross: 3,
  sidewalk: 4,
  grass: 5,
  moss: 6,
  marble: 7,
  rail: 8,
  platform: 9,
  courtyard: 10,
  concrete: 11,
  dirt: 12,
  bio_floor: 13,
  helipad: 14,
  parking: 15,
  park_grass: 16,
};

export const TILE_NAMES: TileKind[] = [
  'asphalt',
  'road_ns',
  'road_ew',
  'road_cross',
  'sidewalk',
  'grass',
  'moss',
  'marble',
  'rail',
  'platform',
  'courtyard',
  'concrete',
  'dirt',
  'bio_floor',
  'helipad',
  'parking',
  'park_grass',
];

interface DistrictBlueprint {
  type: DistrictType;
  layoutVariant?: 'old_town' | 'warehouses' | 'city_park' | 'east_suburbs';
  name: string;
  shortName: string;
  gridX: number;
  gridY: number;
  baseGround: TileKind;
  accentColor: string;
  groundTint: string;
  killsTarget: number;
  startInfection: number;
  safeHouseName: string;
  survivorNames: string[];
  hasBunker: boolean;
  bunkerName?: string;
  bunkerWeapon?: WeaponId;
  docId?: string;
}

const BLUEPRINTS: DistrictBlueprint[] = [
  // Row 0
  {
    type: 'downtown',
    name: 'Downtown Skyscrapers',
    shortName: 'DOWNTOWN',
    gridX: 0,
    gridY: 0,
    baseGround: 'sidewalk',
    accentColor: '#f59e0b',
    groundTint: '#1f2430',
    killsTarget: 14,
    startInfection: 82,
    safeHouseName: 'Apex Loft Shelter',
    survivorNames: ['Elena'],
    hasBunker: false,
  },
  {
    type: 'residential',
    name: 'Residential Suburbs',
    shortName: 'SUBURBS',
    gridX: 1,
    gridY: 0,
    baseGround: 'grass',
    accentColor: '#10b981',
    groundTint: '#202b24',
    killsTarget: 10,
    startInfection: 55,
    safeHouseName: 'Oakridge Cottage',
    survivorNames: ['Marcus', 'Lina'],
    hasBunker: false,
  },
  {
    type: 'military',
    name: 'Military Base',
    shortName: 'MIL BASE',
    gridX: 2,
    gridY: 0,
    baseGround: 'concrete',
    accentColor: '#84cc16',
    groundTint: '#262b24',
    killsTarget: 16,
    startInfection: 88,
    safeHouseName: 'Bunker Barracks',
    survivorNames: ['Sgt. Cole'],
    hasBunker: true,
    bunkerName: 'Alpha Command Vault',
    bunkerWeapon: 'smg',
    docId: 'doc_mil_01',
  },
  {
    type: 'hospital',
    name: 'Abandoned Hospital',
    shortName: 'HOSPITAL',
    gridX: 3,
    gridY: 0,
    baseGround: 'courtyard',
    accentColor: '#38bdf8',
    groundTint: '#252d36',
    killsTarget: 14,
    startInfection: 84,
    safeHouseName: 'Triage Annex',
    survivorNames: ['Dr. Maya', 'Nora'],
    hasBunker: false,
  },
  // Row 1
  {
    type: 'police',
    name: 'Police Headquarters',
    shortName: 'POLICE HQ',
    gridX: 0,
    gridY: 1,
    baseGround: 'asphalt',
    accentColor: '#60a5fa',
    groundTint: '#1c222e',
    killsTarget: 14,
    startInfection: 78,
    safeHouseName: 'Dispatch Room',
    survivorNames: ['Officer Diaz'],
    hasBunker: true,
    bunkerName: 'Precinct Sub-Vault B',
    bunkerWeapon: 'smg',
    docId: 'doc_pol_02',
  },
  {
    type: 'metro',
    name: 'Underground Metro',
    shortName: 'METRO',
    gridX: 1,
    gridY: 1,
    baseGround: 'platform',
    accentColor: '#ef4444',
    groundTint: '#1c1820',
    killsTarget: 15,
    startInfection: 86,
    safeHouseName: 'Signal Booth 4',
    survivorNames: ['Devon'],
    hasBunker: true,
    bunkerName: 'Transit Maintenance Vault',
    bunkerWeapon: 'shotgun',
    docId: 'doc_met_03',
  },
  {
    type: 'mall',
    name: 'Shopping Mall',
    shortName: 'MALL',
    gridX: 2,
    gridY: 1,
    baseGround: 'marble',
    accentColor: '#fbbf24',
    groundTint: '#2a2833',
    killsTarget: 14,
    startInfection: 80,
    safeHouseName: 'Atrium Security Office',
    survivorNames: ['Tara', 'Ken'],
    hasBunker: false,
  },
  {
    type: 'industrial',
    name: 'Industrial Factories',
    shortName: 'FACTORY',
    gridX: 3,
    gridY: 1,
    baseGround: 'concrete',
    accentColor: '#fb923c',
    groundTint: '#26211e',
    killsTarget: 16,
    startInfection: 88,
    safeHouseName: 'Foundry Control',
    survivorNames: ['Viktor'],
    hasBunker: false,
  },
  // Row 2
  {
    type: 'luxury',
    name: 'Luxury District',
    shortName: 'LUXURY',
    gridX: 0,
    gridY: 2,
    baseGround: 'marble',
    accentColor: '#e879f9',
    groundTint: '#2b2836',
    killsTarget: 12,
    startInfection: 74,
    safeHouseName: 'Verona Villa',
    survivorNames: ['Claire'],
    hasBunker: false,
  },
  {
    type: 'university',
    name: 'Abandoned University',
    shortName: 'UNIVERSITY',
    gridX: 1,
    gridY: 2,
    baseGround: 'courtyard',
    accentColor: '#a78bfa',
    groundTint: '#232630',
    killsTarget: 14,
    startInfection: 82,
    safeHouseName: 'Archive Reading Room',
    survivorNames: ['Prof. Sato'],
    hasBunker: true,
    bunkerName: 'Library Basement Vault',
    bunkerWeapon: 'shotgun',
    docId: 'doc_uni_04',
  },
  {
    type: 'forest',
    name: 'Overgrown Forest',
    shortName: 'FOREST',
    gridX: 2,
    gridY: 2,
    baseGround: 'moss',
    accentColor: '#34d399',
    groundTint: '#16211b',
    killsTarget: 13,
    startInfection: 76,
    safeHouseName: 'Ranger Cabin',
    survivorNames: ['Owen'],
    hasBunker: true,
    bunkerName: 'Pine Ridge Bunker',
    bunkerWeapon: 'shotgun',
    docId: 'doc_for_05',
  },
  {
    type: 'lab',
    name: 'Secret Bio-Lab',
    shortName: 'BIO-LAB',
    gridX: 3,
    gridY: 2,
    baseGround: 'bio_floor',
    accentColor: '#7c3aed',
    groundTint: '#19142b',
    killsTarget: 18,
    startInfection: 100,
    safeHouseName: 'Bio-Lock Chamber',
    survivorNames: ['Dr. Vance'],
    hasBunker: true,
    bunkerName: 'Containment Hatch X-9',
    bunkerWeapon: 'bio_pulse',
    docId: 'doc_lab_06',
  },
  // Row 3 — 4 BRAND-NEW EXPANDED OPEN-WORLD DISTRICTS!
  {
    type: 'residential',
    layoutVariant: 'old_town',
    name: 'Old Town Apartments',
    shortName: 'OLD TOWN',
    gridX: 0,
    gridY: 3,
    baseGround: 'sidewalk',
    accentColor: '#f43f5e',
    groundTint: '#231f2e',
    killsTarget: 14,
    startInfection: 78,
    safeHouseName: 'Cornerstone Loft',
    survivorNames: ['Hana K.'],
    hasBunker: false,
  },
  {
    type: 'industrial',
    layoutVariant: 'warehouses',
    name: 'Cargo Warehouses',
    shortName: 'WAREHOUSE',
    gridX: 1,
    gridY: 3,
    baseGround: 'concrete',
    accentColor: '#fbbf24',
    groundTint: '#242126',
    killsTarget: 15,
    startInfection: 84,
    safeHouseName: 'Dockyard Office',
    survivorNames: ['Tomas'],
    hasBunker: true,
    bunkerName: 'Smuggler Freight Vault',
    bunkerWeapon: 'smg',
  },
  {
    type: 'forest',
    layoutVariant: 'city_park',
    name: 'Central City Park',
    shortName: 'CITY PARK',
    gridX: 2,
    gridY: 3,
    baseGround: 'park_grass',
    accentColor: '#22d3ee',
    groundTint: '#182b24',
    killsTarget: 12,
    startInfection: 66,
    safeHouseName: 'Botanical Pavilion',
    survivorNames: ['Mei'],
    hasBunker: false,
  },
  {
    type: 'residential',
    layoutVariant: 'east_suburbs',
    name: 'Abandoned Suburbs',
    shortName: 'EAST SUB',
    gridX: 3,
    gridY: 3,
    baseGround: 'grass',
    accentColor: '#a855f7',
    groundTint: '#1f2822',
    killsTarget: 13,
    startInfection: 72,
    safeHouseName: 'Cul-de-Sac Garage',
    survivorNames: ['Noah'],
    hasBunker: true,
    bunkerName: 'Fallout Storm Shelter',
    bunkerWeapon: 'shotgun',
  },
];

function createSeededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function getDistrictIdAt(wx: number, wy: number): number {
  const gx = Math.max(0, Math.min(DIST_COLS - 1, Math.floor(wx / DIST_SIZE)));
  const gy = Math.max(0, Math.min(DIST_ROWS - 1, Math.floor(wy / DIST_SIZE)));
  return gy * DIST_COLS + gx;
}

function makeEmptyChunks<T>(): T[][][] {
  const grid: T[][][] = [];
  for (let cy = 0; cy < CHUNK_ROWS; cy++) {
    const row: T[][] = [];
    for (let cx = 0; cx < CHUNK_COLS; cx++) {
      row.push([]);
    }
    grid.push(row);
  }
  return grid;
}

function registerBuildingInChunks(chunks: Building[][][], b: Building): void {
  const minCx = Math.max(0, Math.floor((b.wx - 1) / CHUNK_SIZE));
  const maxCx = Math.min(CHUNK_COLS - 1, Math.floor((b.wx + b.w + 1) / CHUNK_SIZE));
  const minCy = Math.max(0, Math.floor((b.wy - 1) / CHUNK_SIZE));
  const maxCy = Math.min(CHUNK_ROWS - 1, Math.floor((b.wy + b.h + 1) / CHUNK_SIZE));
  for (let cy = minCy; cy <= maxCy; cy++) {
    for (let cx = minCx; cx <= maxCx; cx++) {
      chunks[cy][cx].push(b);
    }
  }
}

function registerPropInChunks(chunks: Prop[][][], pr: Prop): void {
  const cx = Math.max(0, Math.min(CHUNK_COLS - 1, Math.floor(pr.wx / CHUNK_SIZE)));
  const cy = Math.max(0, Math.min(CHUNK_ROWS - 1, Math.floor(pr.wy / CHUNK_SIZE)));
  chunks[cy][cx].push(pr);
}

function registerPuddleInChunks(chunks: Puddle[][][], pd: Puddle): void {
  const cx = Math.max(0, Math.min(CHUNK_COLS - 1, Math.floor(pd.wx / CHUNK_SIZE)));
  const cy = Math.max(0, Math.min(CHUNK_ROWS - 1, Math.floor(pd.wy / CHUNK_SIZE)));
  chunks[cy][cx].push(pd);
}

/**
 * Checks whether a tile coordinate is open and unobstructed by buildings or solid props.
 * Used for safe save migration when loading saves from older map sizes.
 */
export function isTileWalkable(wx: number, wy: number, map: CityMapData, r = 0.45): boolean {
  if (wx < 1.2 || wx > map.cols - 1.2 || wy < 1.2 || wy > map.rows - 1.2) return false;
  const cx = Math.max(0, Math.min(map.chunkCols - 1, Math.floor(wx / map.chunkSize)));
  const cy = Math.max(0, Math.min(map.chunkRows - 1, Math.floor(wy / map.chunkSize)));
  const bList = map.buildingChunks[cy]?.[cx] ?? [];
  for (let i = 0; i < bList.length; i++) {
    const b = bList[i];
    if (wx + r >= b.wx && wx - r <= b.wx + b.w && wy + r >= b.wy && wy - r <= b.wy + b.h) {
      return false;
    }
  }
  const pList = map.propChunks[cy]?.[cx] ?? [];
  for (let i = 0; i < pList.length; i++) {
    const pr = pList[i];
    if (!pr.solid || pr.destroyed) continue;
    if (
      wx + r >= pr.wx - pr.colW * 0.5 &&
      wx - r <= pr.wx + pr.colW * 0.5 &&
      wy + r >= pr.wy - pr.colH * 0.5 &&
      wy - r <= pr.wy + pr.colH * 0.5
    ) {
      return false;
    }
  }
  return true;
}

/**
 * Finds the nearest safe walkable road/plaza coordinate inside the player's district
 * (or fallback starter intersection) for zero-crash legacy save migration.
 */
export function findNearestWalkableTile(
  wx: number,
  wy: number,
  map: CityMapData,
): {wx: number; wy: number} {
  if (isTileWalkable(wx, wy, map)) return {wx, wy};
  // Spiral search nearby first
  for (let rad = 0.8; rad <= 14; rad += 0.8) {
    for (let a = 0; a < 12; a++) {
      const ang = (a / 12) * Math.PI * 2;
      const tx = Math.max(2, Math.min(map.cols - 2, wx + Math.cos(ang) * rad));
      const ty = Math.max(2, Math.min(map.rows - 2, wy + Math.sin(ang) * rad));
      if (isTileWalkable(tx, ty, map)) {
        return {wx: tx, wy: ty};
      }
    }
  }
  // Snap to district intersection center
  const dId = getDistrictIdAt(wx, wy);
  const gx = dId % DIST_COLS;
  const gy = Math.floor(dId / DIST_COLS);
  const ix = gx * DIST_SIZE + 15.5;
  const iy = gy * DIST_SIZE + 15.5;
  if (isTileWalkable(ix, iy, map)) return {wx: ix, wy: iy};
  return {...map.playerSpawn};
}

export function buildForgottenCity(): {
  map: CityMapData;
  districts: DistrictState[];
  initialPickups: Pickup[];
} {
  const tiles = new Uint8Array(MAP_COLS * MAP_ROWS);
  const tileVariants = new Uint8Array(MAP_COLS * MAP_ROWS);
  const buildings: Building[] = [];
  const props: Prop[] = [];
  const puddles: Puddle[] = [];
  const safeHouses: SafeHouse[] = [];
  const bunkers: Bunker[] = [];
  const survivors: Survivor[] = [];
  const initialPickups: Pickup[] = [];
  const districts: DistrictState[] = [];

  const rand = createSeededRand(9077312026);
  let nextPickupId = 100;

  const setTile = (wx: number, wy: number, kind: TileKind, variant = 0) => {
    if (wx < 0 || wx >= MAP_COLS || wy < 0 || wy >= MAP_ROWS) return;
    const idx = wy * MAP_COLS + wx;
    tiles[idx] = TILE_INDEX[kind];
    tileVariants[idx] = variant & 255;
  };

  const paintRect = (
    x0: number,
    y0: number,
    w: number,
    h: number,
    kind: TileKind,
    variantBase?: number,
  ) => {
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) {
        setTile(x, y, kind, variantBase ?? Math.floor(rand() * 16));
      }
    }
  };

  const addBuilding = (
    id: string,
    kind: BuildingKind,
    districtId: number,
    wx: number,
    wy: number,
    w: number,
    h: number,
    heightPx: number,
    wallColor: string,
    roofColor: string,
    accentColor: string,
    opts?: {
      label?: string;
      neonSign?: string;
      isSafeHouse?: boolean;
      glowColor?: string;
      hasVines?: boolean;
      variant?: number;
    },
  ) => {
    buildings.push({
      id,
      kind,
      districtId,
      wx,
      wy,
      w,
      h,
      heightPx,
      variant: opts?.variant ?? Math.floor(rand() * 8),
      wallColor,
      roofColor,
      accentColor,
      label: opts?.label,
      neonSign: opts?.neonSign,
      isSafeHouse: opts?.isSafeHouse,
      glowColor: opts?.glowColor,
      hasVines: opts?.hasVines ?? rand() < 0.45,
    });
  };

  const addProp = (
    id: string,
    kind: PropKind,
    districtId: number,
    wx: number,
    wy: number,
    colW = 0.7,
    colH = 0.7,
    opts?: {
      solid?: boolean;
      blocksBullets?: boolean;
      variant?: number;
      lightColor?: string;
      lightRadius?: number;
      hp?: number;
      maxHp?: number;
    },
  ) => {
    props.push({
      id,
      kind,
      districtId,
      wx,
      wy,
      colW,
      colH,
      variant: opts?.variant ?? Math.floor(rand() * 4),
      blocksBullets: opts?.blocksBullets ?? (kind !== 'barrier' && kind !== 'grass_tuft'),
      solid: opts?.solid ?? kind !== 'grass_tuft',
      phase: rand() * Math.PI * 2,
      lightColor: opts?.lightColor,
      lightRadius: opts?.lightRadius,
      hp: opts?.hp,
      maxHp: opts?.maxHp,
      destroyed: false,
    });
  };

  const addPuddle = (wx: number, wy: number, rx: number, ry: number, tint: string) => {
    puddles.push({wx, wy, rx, ry, tint, phase: rand() * Math.PI * 2});
  };

  // Starter spawn right at the heart of District 1 (Residential Suburbs) grand intersection!
  let playerSpawn = {wx: 47.5, wy: 15.5};
  let bossSpawn = {wx: 111.5, wy: 79.5};

  BLUEPRINTS.forEach((bp, id) => {
    const ox = bp.gridX * DIST_SIZE;
    const oy = bp.gridY * DIST_SIZE;
    const isPark = bp.layoutVariant === 'city_park';
    const isOldTown = bp.layoutVariant === 'old_town';
    const isWarehouse = bp.layoutVariant === 'warehouses';
    const isEastSub = bp.layoutVariant === 'east_suburbs';

    districts.push({
      id,
      type: bp.type,
      name: bp.name,
      shortName: bp.shortName,
      gridX: bp.gridX,
      gridY: bp.gridY,
      startX: ox,
      startY: oy,
      size: DIST_SIZE,
      status: 'infected',
      infection: bp.startInfection,
      kills: 0,
      killsTarget: bp.killsTarget,
      safeHouseClaimed: false,
      survivorsRescued: 0,
      survivorsTotal: bp.survivorNames.length,
      bunkerLooted: false,
      hasBunker: bp.hasBunker,
      docId: bp.docId,
      docCollected: false,
      bossSpawned: false,
      bossDefeated: false,
      accentColor: bp.accentColor,
      groundTint: bp.groundTint,
      raidTimer: 0,
    });

    // 1. Fill base terrain + wide 6-lane cross-highways (13..18) + raised sidewalks (12, 19) + flanking service alleys!
    for (let ly = 0; ly < DIST_SIZE; ly++) {
      for (let lx = 0; lx < DIST_SIZE; lx++) {
        const wx = ox + lx;
        const wy = oy + ly;
        const onNSRoad = lx >= ROAD_MIN && lx <= ROAD_MAX;
        const onEWRoad = ly >= ROAD_MIN && ly <= ROAD_MAX;
        const onSidewalkRing =
          bp.type !== 'forest' &&
          (lx === ROAD_MIN - 1 || lx === ROAD_MAX + 1 || ly === ROAD_MIN - 1 || ly === ROAD_MAX + 1);
        const onAlleyNS = !isPark && bp.type !== 'forest' && (lx === 6 || lx === 25);
        const onAlleyEW = !isPark && bp.type !== 'forest' && (ly === 6 || ly === 25);
        const variant = Math.floor(rand() * 16);

        if (onNSRoad && onEWRoad) {
          setTile(wx, wy, bp.type === 'forest' && !isPark ? 'dirt' : 'road_cross', variant);
        } else if (onNSRoad) {
          setTile(wx, wy, bp.type === 'forest' && !isPark ? 'dirt' : 'road_ns', variant);
        } else if (onEWRoad) {
          setTile(wx, wy, bp.type === 'forest' && !isPark ? 'dirt' : 'road_ew', variant);
        } else if (onSidewalkRing) {
          setTile(
            wx,
            wy,
            bp.type === 'luxury'
              ? 'marble'
              : bp.type === 'lab'
                ? 'bio_floor'
                : isPark
                  ? 'courtyard'
                  : 'sidewalk',
            variant,
          );
        } else if (onAlleyNS || onAlleyEW) {
          setTile(wx, wy, bp.type === 'lab' ? 'bio_floor' : 'asphalt', variant);
        } else {
          setTile(wx, wy, bp.baseGround, variant);
        }
      }
    }

    // Special district ground features (parking lots, parks, rails, helipad, courtyards)
    if (bp.type === 'metro') {
      for (let lx = 1; lx < DIST_SIZE - 1; lx++) {
        if (lx >= ROAD_MIN && lx <= ROAD_MAX) continue;
        setTile(ox + lx, oy + 9, 'rail', 1);
        setTile(ox + lx, oy + 22, 'rail', 1);
      }
    } else if (bp.type === 'military') {
      for (let ly = 21; ly <= 29; ly++) {
        for (let lx = 21; lx <= 29; lx++) {
          setTile(ox + lx, oy + ly, 'helipad', (lx + ly) % 4);
        }
      }
      // Asphalt runway apron along north
      paintRect(ox + 20, oy + 2, 10, 4, 'asphalt');
    } else if (bp.type === 'luxury') {
      paintRect(ox + 9, oy + 9, 14, 14, 'marble', 2);
      for (let ly = ROAD_MIN; ly <= ROAD_MAX; ly++) {
        for (let lx = 9; lx <= 22; lx++) setTile(ox + lx, oy + ly, 'road_ew', 0);
      }
      for (let lx = ROAD_MIN; lx <= ROAD_MAX; lx++) {
        for (let ly = 9; ly <= 22; ly++) setTile(ox + lx, oy + ly, 'road_ns', 0);
      }
      for (let ly = ROAD_MIN; ly <= ROAD_MAX; ly++) {
        for (let lx = ROAD_MIN; lx <= ROAD_MAX; lx++) setTile(ox + lx, oy + ly, 'road_cross', 0);
      }
    } else if (bp.type === 'lab') {
      for (let ly = 3; ly <= 28; ly++) {
        for (let lx = 3; lx <= 28; lx++) {
          if (lx >= ROAD_MIN && lx <= ROAD_MAX && ly >= ROAD_MIN && ly <= ROAD_MAX) continue;
          if (lx >= ROAD_MIN && lx <= ROAD_MAX) continue;
          if (ly >= ROAD_MIN && ly <= ROAD_MAX) continue;
          setTile(ox + lx, oy + ly, 'bio_floor', (lx + ly) % 4);
        }
      }
    } else if (bp.type === 'downtown' || bp.type === 'mall' || bp.type === 'hospital') {
      // Striped paved parking lot in SE outer pocket
      paintRect(ox + 21, oy + 20, 9, 4, 'parking');
    } else if (bp.type === 'residential' && !isOldTown && !isEastSub) {
      // Lush green starter mini-park + parking bay
      paintRect(ox + 2, oy + 20, 9, 4, 'park_grass');
      paintRect(ox + 21, oy + 20, 9, 4, 'parking');
    } else if (isPark) {
      // Wide walking paths circling the central green park
      paintRect(ox + 5, oy + 5, 22, 22, 'park_grass');
      paintRect(ox + 13, oy + 0, 6, 32, 'courtyard');
      paintRect(ox + 0, oy + 13, 32, 6, 'courtyard');
      paintRect(ox + 12, oy + 12, 8, 8, 'marble', 0);
    }

    // Reflective wet puddles across highways & intersections
    for (let i = 0; i < 9; i++) {
      const pwx = ox + ROAD_MIN + 0.4 + rand() * (ROAD_MAX - ROAD_MIN + 0.2);
      const pwy = oy + 2.5 + rand() * 27;
      const tint =
        bp.type === 'lab'
          ? 'rgba(139, 92, 246, 0.42)'
          : bp.type === 'metro'
            ? 'rgba(239, 68, 68, 0.38)'
            : i % 3 === 0
              ? 'rgba(56, 189, 248, 0.32)'
              : i % 3 === 1
                ? 'rgba(168, 85, 247, 0.30)'
                : 'rgba(248, 113, 113, 0.28)';
      addPuddle(pwx, pwy, 0.6 + rand() * 0.52, 0.38 + rand() * 0.28, tint);
    }

    // 2. Safe House (placed clearly near the NW quadrant of the intersection)
    const shWx = ox + 7.2;
    const shWy = oy + 7.2;
    const shDoorWx = shWx + 2.0;
    const shDoorWy = shWy + 4.3;
    addBuilding(
      `sh_${id}`,
      'safehouse',
      id,
      shWx,
      shWy,
      4.0,
      3.7,
      bp.type === 'downtown' ? 116 : bp.type === 'residential' ? 92 : 82,
      '#46506e',
      '#283047',
      '#f59e0b',
      {
        label: 'SAFE HOUSE',
        neonSign: 'SAFE',
        isSafeHouse: true,
        glowColor: '#22d3ee',
        hasVines: false,
      },
    );
    safeHouses.push({
      districtId: id,
      wx: shWx,
      wy: shWy,
      doorWx: shDoorWx,
      doorWy: shDoorWy,
      claimed: false,
      name: bp.safeHouseName,
    });
    addProp(`sh_lamp_${id}`, 'campfire', id, shDoorWx + 0.6, shDoorWy - 0.1, 0.4, 0.4, {
      solid: false,
      blocksBullets: false,
      lightColor: 'rgba(245, 158, 11, 0.44)',
      lightRadius: 170,
    });

    // 3. District-specific sprawling architecture & urban dressing
    if (isOldTown) {
      addBuilding('ot_1', 'skyscraper', id, ox + 20.4, oy + 7.2, 4.4, 4.2, 134, '#3d3955', '#211f30', '#f43f5e', {label: 'LOFT 1', neonSign: 'OPEN', glowColor: '#f43f5e'});
      addBuilding('ot_2', 'skyscraper', id, ox + 26.2, oy + 7.2, 4.2, 4.2, 122, '#3a4258', '#1f2433', '#22d3ee', {label: 'LOFT 2', neonSign: 'CAFE', glowColor: '#22d3ee'});
      addBuilding('ot_3', 'skyscraper', id, ox + 7.2, oy + 20.4, 4.2, 4.0, 116, '#483f54', '#262130', '#fbbf24', {label: 'LAUNDRY', neonSign: 'MED', glowColor: '#fbbf24'});
      addBuilding('ot_4', 'skyscraper', id, ox + 20.4, oy + 20.6, 4.4, 4.2, 128, '#36415c', '#1e2538', '#c084fc', {label: 'APTS C', neonSign: 'SUPPLY', glowColor: '#c084fc'});
      addBuilding('ot_5', 'house', id, ox + 1.4, oy + 7.4, 3.8, 3.6, 86, '#474359', '#252230', '#f59e0b', {label: 'BLOCK W'});
      addProp('ot_c1', 'car', id, ox + 14.2, oy + 9.2, 0.9, 0.55);
      addProp('ot_c2', 'van', id, ox + 22.8, oy + 14.8, 1.0, 0.6);
      addProp('ot_f1', 'fire_barrel', id, ox + 12.2, oy + 12.2, 0.35, 0.35, {lightColor: 'rgba(249,115,22,0.5)', lightRadius: 165});
      addProp('ot_l1', 'lamp', id, ox + 19.4, oy + 12.4, 0.25, 0.25, {solid: false, blocksBullets: false, lightColor: 'rgba(56,189,248,0.44)', lightRadius: 170});
      addProp('ot_t1', 'pine', id, ox + 26.8, oy + 22.8, 0.5, 0.5);
    } else if (isWarehouse) {
      addBuilding('wh_1', 'factory', id, ox + 20.2, oy + 7.0, 5.2, 4.4, 92, '#443c36', '#24201c', '#fbbf24', {label: 'DEPOT 1', neonSign: 'CARGO', glowColor: '#fbbf24'});
      addBuilding('wh_2', 'factory', id, ox + 7.0, oy + 20.4, 4.8, 4.2, 86, '#3d3938', '#211f1e', '#fb923c', {label: 'BAY 2', glowColor: '#fb923c'});
      addBuilding('wh_3', 'factory', id, ox + 20.4, oy + 20.4, 5.0, 4.6, 88, '#3b424c', '#1e242b', '#38bdf8', {label: 'FREIGHT'});
      addProp('wh_cn1', 'container', id, ox + 2.4, oy + 10.2, 1.8, 0.9);
      addProp('wh_cn2', 'container', id, ox + 2.4, oy + 22.2, 1.8, 0.9);
      addProp('wh_cn3', 'container', id, ox + 27.6, oy + 8.6, 0.9, 1.8);
      addProp('wh_cn4', 'container', id, ox + 27.6, oy + 22.4, 0.9, 1.8);
      addProp('wh_sm1', 'smokestack', id, ox + 28.4, oy + 28.2, 0.75, 0.75, {lightColor: 'rgba(251,146,60,0.36)', lightRadius: 150});
      addProp('wh_tr1', 'mil_truck', id, ox + 15.2, oy + 8.8, 1.1, 0.65);
      addProp('wh_f1', 'fire_barrel', id, ox + 12.2, oy + 19.6, 0.35, 0.35, {lightColor: 'rgba(251,146,60,0.48)', lightRadius: 165});
    } else if (isPark) {
      addBuilding('pk_1', 'cabin', id, ox + 20.6, oy + 6.8, 4.0, 3.6, 56, '#46544e', '#242e2a', '#22d3ee', {label: 'GAZEBO'});
      addProp('pk_fn1', 'fountain', id, ox + 15.5, oy + 15.5, 0.9, 0.9, {lightColor: 'rgba(34,211,238,0.44)', lightRadius: 160});
      addProp('pk_monument', 'monument_statue', id, ox + 15.5, oy + 12.6, 1.15, 1.15, {
        solid: true,
        blocksBullets: true,
        lightColor: 'rgba(203, 213, 225, 0.34)',
        lightRadius: 165,
      });
      const treeCoords = [
        [2, 2], [4, 5], [27, 3], [29, 8], [3, 21], [5, 27], [9, 25], [21, 21],
        [25, 24], [28, 28], [23, 28], [2, 11], [10, 2], [22, 2], [11, 29], [28, 12],
      ];
      treeCoords.forEach(([tx, ty], ti) => {
        addProp(`pk_t_${ti}`, ti % 2 === 0 ? 'pine' : 'cypress', id, ox + tx, oy + ty, 0.45, 0.45);
      });
      addProp('pk_h1', 'hedge', id, ox + 11.4, oy + 11.4, 1.4, 0.45);
      addProp('pk_h2', 'hedge', id, ox + 20.4, oy + 11.4, 1.4, 0.45);
      addProp('pk_h3', 'hedge', id, ox + 11.4, oy + 20.4, 1.4, 0.45);
      addProp('pk_h4', 'hedge', id, ox + 20.4, oy + 20.4, 1.4, 0.45);
      addProp('pk_l1', 'lamp', id, ox + 12.2, oy + 12.2, 0.25, 0.25, {solid: false, blocksBullets: false, lightColor: 'rgba(52,211,153,0.42)', lightRadius: 160});
      addProp('pk_l2', 'lamp', id, ox + 19.6, oy + 19.6, 0.25, 0.25, {solid: false, blocksBullets: false, lightColor: 'rgba(56,189,248,0.42)', lightRadius: 160});
    } else if (isEastSub) {
      addBuilding('es_1', 'house', id, ox + 20.4, oy + 7.4, 4.0, 3.6, 74, '#4d465e', '#282433', '#a855f7', {label: 'VILLA 1', glowColor: '#a855f7'});
      addBuilding('es_2', 'house', id, ox + 7.2, oy + 20.6, 4.0, 3.8, 72, '#414f5e', '#222b36', '#22d3ee', {label: 'HOME B'});
      addBuilding('es_3', 'house', id, ox + 20.6, oy + 20.6, 4.2, 3.8, 76, '#52444d', '#2b2228', '#f59e0b', {label: 'HOME C'});
      addBuilding('es_4', 'cabin', id, ox + 26.2, oy + 7.6, 3.6, 3.4, 58, '#4a3f34', '#26201a', '#34d399', {label: 'SHED'});
      addProp('es_c1', 'car', id, ox + 14.2, oy + 24.4, 0.9, 0.55);
      addProp('es_c2', 'car', id, ox + 24.2, oy + 14.4, 0.9, 0.55);
      addProp('es_t1', 'pine', id, ox + 2.8, oy + 4.4, 0.5, 0.5);
      addProp('es_t2', 'cypress', id, ox + 2.8, oy + 22.8, 0.45, 0.45);
      addProp('es_t3', 'pine', id, ox + 28.2, oy + 23.2, 0.5, 0.5);
      addProp('es_f1', 'fire_barrel', id, ox + 12.2, oy + 19.6, 0.35, 0.35, {lightColor: 'rgba(168,85,247,0.44)', lightRadius: 150});
    } else switch (bp.type) {
      case 'downtown':
        addBuilding('dt_1', 'skyscraper', id, ox + 20.4, oy + 6.8, 4.8, 4.8, 186, '#364366', '#1f2840', '#f59e0b', {label: 'TOWER A', neonSign: 'HQ', glowColor: '#fbbf24'});
        addBuilding('dt_2', 'skyscraper', id, ox + 6.8, oy + 20.4, 4.6, 4.4, 166, '#3c4a70', '#212a42', '#38bdf8', {label: 'PLAZA', neonSign: 'CAFE', glowColor: '#22d3ee'});
        addBuilding('dt_3', 'skyscraper', id, ox + 26.2, oy + 20.4, 4.6, 4.8, 154, '#3a3a5e', '#202138', '#a855f7', {label: 'BANK', neonSign: 'SUPPLY', glowColor: '#7c3aed'});
        addBuilding('dt_4', 'skyscraper', id, ox + 1.2, oy + 7.2, 4.2, 4.2, 144, '#324264', '#1b2438', '#22d3ee', {label: 'TOWER B', neonSign: 'MED', glowColor: '#22d3ee'});
        addBuilding('dt_5', 'skyscraper', id, ox + 26.4, oy + 6.8, 4.4, 4.4, 160, '#3e3d62', '#222238', '#e11d48', {label: 'HOTEL', neonSign: 'OPEN', glowColor: '#e11d48'});
        addProp('dt_c1', 'car', id, ox + 14.5, oy + 7.5, 0.9, 0.55);
        addProp('dt_c2', 'van', id, ox + 23.2, oy + 21.8, 1.0, 0.6);
        addProp('dt_c3', 'car', id, ox + 27.2, oy + 21.8, 0.9, 0.55);
        addProp('dt_l1', 'lamp', id, ox + 12.2, oy + 12.2, 0.25, 0.25, {solid: false, blocksBullets: false, lightColor: 'rgba(56,189,248,0.46)', lightRadius: 175});
        addProp('dt_b1', 'barrier', id, ox + 11.4, oy + 15.5, 0.4, 1.4, {blocksBullets: false});
        addProp('dt_f1', 'fire_barrel', id, ox + 19.6, oy + 12.2, 0.35, 0.35, {lightColor: 'rgba(251,146,60,0.48)', lightRadius: 165});
        break;

      case 'residential':
        // STARTER HUB (District 1, ox=32, oy=0, panoramic framing facing Central Plaza monument!)
        playerSpawn = {wx: ox + 15.2, wy: oy + 16.4};
        addBuilding('rs_1', 'skyscraper', id, ox + 20.4, oy + 7.0, 4.4, 4.2, 146, '#38466b', '#202942', '#22d3ee', {
          label: 'APTS B',
          neonSign: 'MED',
          glowColor: '#22d3ee',
          hasVines: true,
        });
        addBuilding('rs_2', 'skyscraper', id, ox + 7.2, oy + 20.6, 4.2, 3.8, 114, '#364160', '#1f263b', '#f59e0b', {
          label: 'MARKET',
          neonSign: 'CAFE',
          glowColor: '#f59e0b',
          hasVines: true,
        });
        addBuilding('rs_3', 'skyscraper', id, ox + 20.6, oy + 26.2, 4.4, 4.0, 108, '#3d395e', '#23203b', '#e11d48', {
          label: 'SECTOR 2',
          neonSign: 'SUPPLY',
          glowColor: '#e11d48',
          hasVines: true,
        });
        addBuilding('rs_4', 'house', id, ox + 1.2, oy + 7.6, 4.0, 3.8, 84, '#3b4a62', '#1f2836', '#10b981', {label: 'UNIT 4'});
        addBuilding('rs_5', 'house', id, ox + 26.4, oy + 7.4, 4.2, 3.8, 92, '#414764', '#222638', '#38bdf8', {label: 'CLINIC'});
        // Intersection iconic vehicles & parking lot sedans (cruiser positioned north to leave monument worship arc open)
        addProp('rs_pd1', 'cruiser', id, ox + 14.0, oy + 9.6, 0.96, 0.56, {
          lightColor: 'rgba(59,130,246,0.48)',
          lightRadius: 165,
        });
        addProp('rs_c1', 'car', id, ox + 17.6, oy + 19.8, 0.9, 0.55);
        addProp('rs_c2', 'car', id, ox + 22.8, oy + 21.8, 0.9, 0.55);
        addProp('rs_c3', 'van', id, ox + 26.8, oy + 21.8, 1.0, 0.6);
        addProp('rs_tr1', 'mil_truck', id, ox + 16.4, oy + 8.0, 1.05, 0.6);
        // Streetlamps, anomaly crystal, burning oil drum, mini-park trees & fountain
        addProp('rs_l1', 'lamp', id, ox + 12.0, oy + 12.2, 0.25, 0.25, {
          solid: false,
          blocksBullets: false,
          lightColor: 'rgba(56,189,248,0.50)',
          lightRadius: 185,
        });
        addProp('rs_l2', 'lamp', id, ox + 19.8, oy + 12.2, 0.25, 0.25, {
          solid: false,
          blocksBullets: false,
          lightColor: 'rgba(56,189,248,0.48)',
          lightRadius: 180,
        });
        addProp('rs_cr1', 'crystal', id, ox + 20.0, oy + 18.8, 0.48, 0.48, {
          lightColor: 'rgba(139,92,246,0.58)',
          lightRadius: 170,
        });
        addProp('rs_f1', 'fire_barrel', id, ox + 12.2, oy + 18.6, 0.35, 0.35, {
          lightColor: 'rgba(249,115,22,0.56)',
          lightRadius: 175,
        });
        addProp('rs_fn1', 'fountain', id, ox + 4.5, oy + 22.0, 0.85, 0.85, {
          lightColor: 'rgba(34,211,238,0.34)',
          lightRadius: 130,
        });
        addProp('rs_monument', 'monument_statue', id, ox + 15.8, oy + 13.1, 1.15, 1.15, {
          solid: true,
          blocksBullets: true,
          lightColor: 'rgba(203, 213, 225, 0.34)',
          lightRadius: 165,
        });
        addProp('rs_b1', 'barrier', id, ox + 15.2, oy + 20.2, 1.3, 0.4, {blocksBullets: false});
        addProp('rs_t1', 'cypress', id, ox + 20.0, oy + 11.2, 0.45, 0.45);
        addProp('rs_t2', 'pine', id, ox + 2.8, oy + 21.8, 0.5, 0.5);
        addProp('rs_t3', 'pine', id, ox + 28.0, oy + 11.8, 0.5, 0.5);
        addProp('rs_d1', 'dumpster', id, ox + 11.4, oy + 10.6, 0.7, 0.52);
        // Hero intersection reflective rain puddles
        addPuddle(ox + 14.8, oy + 14.4, 0.78, 0.52, 'rgba(56, 189, 248, 0.44)');
        addPuddle(ox + 16.9, oy + 16.8, 0.72, 0.48, 'rgba(168, 85, 247, 0.44)');
        addPuddle(ox + 14.2, oy + 17.0, 0.65, 0.44, 'rgba(239, 68, 68, 0.38)');
        break;

      case 'military':
        addBuilding('ml_1', 'watchtower', id, ox + 20.6, oy + 7.2, 3.0, 3.0, 124, '#3f4a3c', '#262e24', '#84cc16', {label: 'TOWER', neonSign: 'HQ', glowColor: '#f59e0b'});
        addBuilding('ml_2', 'barracks', id, ox + 7.0, oy + 20.6, 5.2, 4.0, 62, '#3d4438', '#252b22', '#a3e635', {label: 'ARMORY', neonSign: 'ARMORY', glowColor: '#84cc16'});
        addBuilding('ml_3', 'barracks', id, ox + 25.4, oy + 7.2, 4.8, 4.0, 64, '#3a4235', '#22281f', '#84cc16', {label: 'HANGAR'});
        addProp('ml_rad', 'radar', id, ox + 28.0, oy + 12.2, 0.7, 0.7, {lightColor: 'rgba(132,204,22,0.34)', lightRadius: 130});
        addProp('ml_tr1', 'mil_truck', id, ox + 15.6, oy + 8.2, 1.1, 0.65);
        addProp('ml_tr2', 'mil_truck', id, ox + 23.0, oy + 16.2, 1.1, 0.65);
        addProp('ml_b1', 'barrier', id, ox + 12.2, oy + 14.2, 0.45, 1.4, {blocksBullets: false});
        addProp('ml_b2', 'barrier', id, ox + 19.6, oy + 16.8, 0.45, 1.4, {blocksBullets: false});
        addProp('ml_f1', 'fire_barrel', id, ox + 19.8, oy + 12.2, 0.35, 0.35, {lightColor: 'rgba(251,146,60,0.40)', lightRadius: 160});
        break;

      case 'hospital':
        addBuilding('hs_1', 'hospital_block', id, ox + 20.4, oy + 7.0, 5.2, 4.6, 114, '#55606e', '#2d3540', '#22d3ee', {label: 'CLINIC', neonSign: 'MED', glowColor: '#22d3ee'});
        addBuilding('hs_2', 'hospital_block', id, ox + 7.0, oy + 20.4, 4.8, 4.2, 96, '#4f5966', '#29303b', '#e11d48', {label: 'ER WING', neonSign: 'ER', glowColor: '#e11d48'});
        addBuilding('hs_3', 'hospital_block', id, ox + 20.6, oy + 26.2, 4.8, 4.0, 90, '#505c6b', '#2b333d', '#10b981', {label: 'MEDS'});
        addBuilding('hs_4', 'hospital_block', id, ox + 1.2, oy + 7.2, 4.0, 4.0, 88, '#4e5868', '#272f3a', '#38bdf8', {label: 'LABS'});
        addProp('hs_a1', 'ambulance', id, ox + 16.0, oy + 10.2, 1.0, 0.6);
        addProp('hs_a2', 'ambulance', id, ox + 23.2, oy + 21.8, 1.0, 0.6);
        addProp('hs_a3', 'ambulance', id, ox + 27.2, oy + 21.8, 1.0, 0.6);
        addProp('hs_d1', 'dumpster', id, ox + 11.4, oy + 21.0, 0.7, 0.55);
        addProp('hs_f1', 'fire_barrel', id, ox + 12.2, oy + 12.2, 0.35, 0.35, {lightColor: 'rgba(239,68,68,0.36)', lightRadius: 150});
        break;

      case 'police':
        addBuilding('pd_1', 'precinct', id, ox + 20.4, oy + 7.0, 5.2, 4.6, 118, '#364a6d', '#1f2b42', '#60a5fa', {label: 'PRECINCT', neonSign: 'HQ', glowColor: '#22d3ee'});
        addBuilding('pd_2', 'barracks', id, ox + 7.0, oy + 20.6, 4.8, 4.0, 88, '#3a4b68', '#222d40', '#ef4444', {label: 'JAIL', glowColor: '#ef4444'});
        addBuilding('pd_3', 'barracks', id, ox + 20.6, oy + 20.6, 4.6, 4.0, 84, '#384866', '#212b3d', '#60a5fa', {label: 'MOTOR', glowColor: '#60a5fa'});
        addProp('pd_c1', 'cruiser', id, ox + 15.2, oy + 9.4, 0.95, 0.58, {lightColor: 'rgba(59,130,246,0.38)', lightRadius: 130});
        addProp('pd_c2', 'cruiser', id, ox + 22.8, oy + 15.2, 0.95, 0.58, {lightColor: 'rgba(239,68,68,0.38)', lightRadius: 130});
        addProp('pd_b1', 'barrier', id, ox + 12.2, oy + 16.4, 0.45, 1.4, {blocksBullets: false});
        addProp('pd_f1', 'fire_barrel', id, ox + 19.6, oy + 19.6, 0.35, 0.35, {lightColor: 'rgba(251,146,60,0.40)', lightRadius: 150});
        break;

      case 'metro':
        addBuilding('mt_1', 'metro_entry', id, ox + 20.4, oy + 7.0, 4.8, 3.2, 64, '#2d2630', '#18141c', '#e11d48', {label: 'LINE 4', neonSign: 'METRO', glowColor: '#e11d48'});
        addBuilding('mt_2', 'metro_entry', id, ox + 7.0, oy + 24.4, 4.8, 3.0, 60, '#2b242e', '#17131a', '#e11d48', {label: 'SUBWAY', neonSign: 'METRO', glowColor: '#e11d48'});
        addBuilding('mt_3', 'skyscraper', id, ox + 20.8, oy + 25.4, 4.6, 3.6, 94, '#2a2833', '#16151f', '#a855f7', {label: 'DEPOT'});
        addProp('mt_l1', 'lamp', id, ox + 12.2, oy + 9.2, 0.25, 0.25, {solid: false, blocksBullets: false, lightColor: 'rgba(239,68,68,0.46)', lightRadius: 155});
        addProp('mt_l2', 'lamp', id, ox + 19.8, oy + 21.8, 0.25, 0.25, {solid: false, blocksBullets: false, lightColor: 'rgba(239,68,68,0.46)', lightRadius: 155});
        addProp('mt_b1', 'barrier', id, ox + 15.2, oy + 11.4, 1.4, 0.4, {blocksBullets: false});
        addProp('mt_d1', 'dumpster', id, ox + 20.6, oy + 11.2, 0.7, 0.55);
        break;

      case 'mall':
        addBuilding('ma_1', 'mall_atrium', id, ox + 20.4, oy + 7.0, 5.4, 4.8, 90, '#484354', '#26222e', '#fbbf24', {label: 'ATRIUM', neonSign: 'MALL', glowColor: '#f59e0b'});
        addBuilding('ma_2', 'mall_atrium', id, ox + 7.0, oy + 20.6, 4.8, 4.2, 76, '#433e4d', '#221f29', '#e879f9', {label: 'SHOPS', neonSign: 'OPEN', glowColor: '#e879f9'});
        addBuilding('ma_3', 'mall_atrium', id, ox + 20.6, oy + 26.0, 4.8, 4.2, 80, '#453e4a', '#242029', '#38bdf8', {label: 'ARCADE', neonSign: 'CAFE', glowColor: '#38bdf8'});
        addProp('ma_c1', 'van', id, ox + 15.6, oy + 8.6, 1.0, 0.6);
        addProp('ma_c2', 'car', id, ox + 22.8, oy + 21.8, 0.9, 0.55);
        addProp('ma_c3', 'car', id, ox + 27.2, oy + 21.8, 0.9, 0.55);
        addProp('ma_f1', 'fire_barrel', id, ox + 19.6, oy + 19.2, 0.35, 0.35, {lightColor: 'rgba(251,191,36,0.40)', lightRadius: 150});
        addProp('ma_b1', 'barrier', id, ox + 12.2, oy + 15.5, 0.4, 1.3, {blocksBullets: false});
        break;

      case 'industrial':
        addBuilding('in_1', 'factory', id, ox + 20.4, oy + 7.0, 5.2, 4.6, 88, '#453a34', '#241f1c', '#fb923c', {label: 'PLANT A', glowColor: '#fb923c'});
        addBuilding('in_2', 'factory', id, ox + 7.0, oy + 20.6, 5.0, 4.2, 82, '#3f3631', '#211c19', '#f97316', {label: 'SMELTER'});
        addProp('in_sm1', 'smokestack', id, ox + 28.0, oy + 20.6, 0.75, 0.75, {lightColor: 'rgba(251,146,60,0.36)', lightRadius: 150});
        addProp('in_sm2', 'smokestack', id, ox + 24.4, oy + 26.8, 0.75, 0.75);
        addProp('in_cn1', 'container', id, ox + 20.8, oy + 20.6, 1.8, 0.9);
        addProp('in_cn2', 'container', id, ox + 26.6, oy + 14.8, 0.9, 1.8);
        addProp('in_f1', 'fire_barrel', id, ox + 12.2, oy + 12.2, 0.35, 0.35, {lightColor: 'rgba(251,146,60,0.45)', lightRadius: 165});
        addProp('in_f2', 'fire_barrel', id, ox + 19.6, oy + 19.6, 0.35, 0.35, {lightColor: 'rgba(251,146,60,0.45)', lightRadius: 155});
        break;

      case 'luxury':
        addBuilding('lx_1', 'estate', id, ox + 20.4, oy + 7.0, 5.0, 4.4, 92, '#5a5364', '#332e3b', '#e879f9', {label: 'ESTATE', glowColor: '#f59e0b'});
        addBuilding('lx_2', 'estate', id, ox + 7.0, oy + 20.6, 4.8, 4.0, 86, '#544e5e', '#2f2b36', '#fbbf24', {label: 'MANOR'});
        addBuilding('lx_3', 'estate', id, ox + 20.6, oy + 20.6, 4.8, 4.2, 80, '#565061', '#312c38', '#38bdf8', {label: 'GALLERY'});
        addProp('lx_fn', 'fountain', id, ox + 10.6, oy + 15.8, 0.9, 0.9, {lightColor: 'rgba(167,139,250,0.36)', lightRadius: 140});
        addProp('lx_h1', 'hedge', id, ox + 20.4, oy + 11.8, 1.5, 0.45);
        addProp('lx_h2', 'hedge', id, ox + 23.6, oy + 11.8, 1.5, 0.45);
        addProp('lx_t1', 'cypress', id, ox + 19.8, oy + 19.8, 0.45, 0.45);
        addProp('lx_t2', 'cypress', id, ox + 11.8, oy + 19.8, 0.45, 0.45);
        addProp('lx_c1', 'car', id, ox + 15.8, oy + 24.4, 0.9, 0.55);
        break;

      case 'university':
        addBuilding('un_1', 'clocktower', id, ox + 20.6, oy + 6.8, 3.8, 3.8, 158, '#474352', '#26232e', '#a78bfa', {label: 'CLOCK', glowColor: '#a78bfa'});
        addBuilding('un_2', 'estate', id, ox + 7.0, oy + 20.6, 5.0, 4.2, 84, '#444150', '#25222c', '#818cf8', {label: 'LIBRARY'});
        addBuilding('un_3', 'estate', id, ox + 20.6, oy + 20.6, 4.8, 4.0, 76, '#42404d', '#24222b', '#f59e0b', {label: 'HALL'});
        addProp('un_t1', 'cypress', id, ox + 19.8, oy + 11.6, 0.45, 0.45);
        addProp('un_t2', 'pine', id, ox + 26.8, oy + 11.6, 0.5, 0.5);
        addProp('un_f1', 'fire_barrel', id, ox + 19.6, oy + 19.4, 0.35, 0.35, {lightColor: 'rgba(167,139,250,0.38)', lightRadius: 150});
        addProp('un_b1', 'barrier', id, ox + 12.2, oy + 15.2, 0.4, 1.3, {blocksBullets: false});
        break;

      case 'forest':
        addBuilding('fr_1', 'cabin', id, ox + 21.4, oy + 7.4, 4.0, 3.6, 56, '#4c382a', '#291e17', '#34d399', {label: 'CABIN'});
        [
          [20, 12], [27, 9], [4, 21], [8, 26], [11, 22], [22, 22], [27, 26], [20, 28],
          [3, 4], [5, 11], [28, 3], [10, 4], [25, 21], [3, 28],
        ].forEach(([tx, ty], ti) => {
          addProp(`fr_t_${ti}`, ti % 2 === 0 ? 'pine' : 'cypress', id, ox + tx, oy + ty, 0.5, 0.5);
        });
        addProp('fr_cr1', 'crystal', id, ox + 24.4, oy + 20.6, 0.45, 0.45, {lightColor: 'rgba(124,58,237,0.44)', lightRadius: 125});
        addProp('fr_f1', 'campfire', id, ox + 19.6, oy + 18.8, 0.35, 0.35, {solid: false, blocksBullets: false, lightColor: 'rgba(245,158,11,0.44)', lightRadius: 160});
        break;

      case 'lab':
        bossSpawn = {wx: ox + 15.5, wy: oy + 15.5};
        addBuilding('lb_1', 'bio_dome', id, ox + 20.6, oy + 6.8, 5.0, 4.6, 116, '#3c3163', '#221c3d', '#7c3aed', {label: 'DOME A', neonSign: 'LAB', glowColor: '#7c3aed', hasVines: false});
        addBuilding('lb_2', 'bio_dome', id, ox + 7.0, oy + 20.6, 4.6, 4.4, 108, '#342c5c', '#1e1938', '#22d3ee', {label: 'DOME B', neonSign: 'LAB', glowColor: '#22d3ee', hasVines: false});
        addBuilding('lb_3', 'bio_dome', id, ox + 20.8, oy + 20.8, 4.8, 4.6, 112, '#422c5e', '#261838', '#e11d48', {label: 'APEX', neonSign: 'APEX', glowColor: '#e11d48', hasVines: false});
        addProp('lb_tk1', 'tank', id, ox + 11.8, oy + 11.8, 0.5, 0.5, {lightColor: 'rgba(34,211,238,0.48)', lightRadius: 155});
        addProp('lb_tk2', 'tank', id, ox + 19.8, oy + 11.8, 0.5, 0.5, {lightColor: 'rgba(124,58,237,0.50)', lightRadius: 155});
        addProp('lb_cr1', 'crystal', id, ox + 11.6, oy + 20.0, 0.45, 0.45, {lightColor: 'rgba(124,58,237,0.54)', lightRadius: 145});
        addProp('lb_cr2', 'crystal', id, ox + 20.0, oy + 20.0, 0.45, 0.45, {lightColor: 'rgba(201,42,42,0.48)', lightRadius: 145});
        break;
    }

    // 4. Hidden Military Bunker / Secret Vault
    if (bp.hasBunker) {
      const bWx = ox + (bp.type === 'lab' ? 10.6 : 26.8);
      const bWy = oy + (bp.type === 'metro' ? 19.5 : bp.type === 'lab' ? 18.8 : 12.2);
      bunkers.push({
        id: `bunker_${id}`,
        districtId: id,
        wx: bWx,
        wy: bWy,
        name: bp.bunkerName ?? 'Secret Bunker',
        discovered: bp.type === 'military' || bp.type === 'lab',
        looted: false,
        rewardWeapon: bp.bunkerWeapon,
        docId: bp.docId,
      });
      addProp(`bk_light_${id}`, 'lamp', id, bWx, bWy - 0.5, 0.25, 0.25, {
        solid: false,
        blocksBullets: false,
        lightColor: bp.type === 'lab' ? 'rgba(34,211,238,0.45)' : 'rgba(245,158,11,0.42)',
        lightRadius: 120,
      });
    }

    // 5. Rescuable Survivors
    bp.survivorNames.forEach((sName, si) => {
      const sx = ox + (si === 0 ? 12.4 : 19.6);
      const sy = oy + (si === 0 ? 19.2 : 12.2);
      survivors.push({
        id: `surv_${id}_${si}`,
        districtId: id,
        wx: sx,
        wy: sy,
        homeWx: shDoorWx - 0.7 + si * 0.9,
        homeWy: shDoorWy + 0.5,
        name: sName,
        rescued: false,
        variant: (id + si) % 4,
        phase: rand() * Math.PI * 2,
      });
    });

    // 6. Destructible Supply Crates, Volatile Red Fuel Drums & Swaying Grass Tufts
    addProp(`crate_${id}_a`, 'crate', id, ox + 13.4, oy + 19.6, 0.56, 0.56, {
      hp: 34,
      maxHp: 34,
      solid: true,
      blocksBullets: true,
    });
    addProp(`crate_${id}_b`, 'crate', id, ox + 19.6, oy + 13.4, 0.56, 0.56, {
      hp: 34,
      maxHp: 34,
      solid: true,
      blocksBullets: true,
    });
    addProp(`crate_${id}_c`, 'crate', id, ox + 22.8, oy + 12.2, 0.56, 0.56, {
      hp: 34,
      maxHp: 34,
      solid: true,
      blocksBullets: true,
    });
    addProp(`drum_${id}_a`, 'fuel_drum', id, ox + 18.2, oy + 20.6, 0.44, 0.44, {
      hp: 26,
      maxHp: 26,
      solid: true,
      blocksBullets: true,
      lightColor: 'rgba(225, 29, 72, 0.25)',
      lightRadius: 72,
    });
    if (bp.type === 'industrial' || bp.type === 'military' || bp.type === 'residential') {
      addProp(`drum_${id}_b`, 'fuel_drum', id, ox + 20.8, oy + 16.4, 0.44, 0.44, {
        hp: 26,
        maxHp: 26,
        solid: true,
        blocksBullets: true,
        lightColor: 'rgba(225, 29, 72, 0.25)',
        lightRadius: 72,
      });
    }
    for (let g = 0; g < 6; g++) {
      addProp(
        `tuft_${id}_${g}`,
        'grass_tuft',
        id,
        ox + 8.0 + g * 3.4,
        oy + (g % 2 === 0 ? 12.1 : 19.8),
        0,
        0,
        {solid: false, blocksBullets: false},
      );
    }

    // 7. Ground pickups scattered along avenues & plazas
    initialPickups.push({
      id: nextPickupId++,
      kind: 'ammo',
      districtId: id,
      wx: ox + 15.2 + (rand() - 0.5) * 2.0,
      wy: oy + 22.8 + (rand() - 0.5) * 1.4,
      amount: 18,
      phase: rand() * Math.PI * 2,
    });
    initialPickups.push({
      id: nextPickupId++,
      kind:
        bp.type === 'hospital'
          ? 'medkit'
          : bp.type === 'forest'
            ? 'herb'
            : rand() < 0.5
              ? 'medkit'
              : 'scrap',
      districtId: id,
      wx: ox + 23.4 + (rand() - 0.5) * 1.8,
      wy: oy + 13.8 + (rand() - 0.5) * 1.4,
      amount: bp.type === 'hospital' ? 1 : bp.type === 'forest' ? 2 : 18,
      phase: rand() * Math.PI * 2,
    });
  });

  // Extra starter loot right near player spawn in District 1
  initialPickups.push({
    id: nextPickupId++,
    kind: 'ammo',
    districtId: 1,
    wx: playerSpawn.wx + 1.6,
    wy: playerSpawn.wy + 1.1,
    amount: 24,
    phase: 0.4,
  });

  // Perimeter fence posts along outer city borders
  for (let wx = 1; wx < MAP_COLS; wx += 6) {
    addProp(`fp_n_${wx}`, 'fence_post', getDistrictIdAt(wx, 0), wx, 0.35, 0.35, 0.35, {blocksBullets: true});
    addProp(`fp_s_${wx}`, 'fence_post', getDistrictIdAt(wx, MAP_ROWS - 1), wx, MAP_ROWS - 0.4, 0.35, 0.35, {blocksBullets: true});
  }
  for (let wy = 1; wy < MAP_ROWS; wy += 6) {
    addProp(`fp_w_${wy}`, 'fence_post', getDistrictIdAt(0, wy), 0.35, wy, 0.35, 0.35, {blocksBullets: true});
    addProp(`fp_e_${wy}`, 'fence_post', getDistrictIdAt(MAP_COLS - 1, wy), MAP_COLS - 0.4, wy, 0.35, 0.35, {blocksBullets: true});
  }

  // Build spatial chunk indexes (8x8 = 64 chunks, 16x16 tiles each) for blazing Android 60 FPS!
  const buildingChunks = makeEmptyChunks<Building>();
  const propChunks = makeEmptyChunks<Prop>();
  const puddleChunks = makeEmptyChunks<Puddle>();

  for (let i = 0; i < buildings.length; i++) registerBuildingInChunks(buildingChunks, buildings[i]);
  for (let i = 0; i < props.length; i++) registerPropInChunks(propChunks, props[i]);
  for (let i = 0; i < puddles.length; i++) registerPuddleInChunks(puddleChunks, puddles[i]);

  return {
    map: {
      cols: MAP_COLS,
      rows: MAP_ROWS,
      distCols: DIST_COLS,
      distRows: DIST_ROWS,
      distSize: DIST_SIZE,
      chunkSize: CHUNK_SIZE,
      chunkCols: CHUNK_COLS,
      chunkRows: CHUNK_ROWS,
      tiles,
      tileVariants,
      buildings,
      props,
      puddles,
      buildingChunks,
      propChunks,
      puddleChunks,
      safeHouses,
      bunkers,
      survivors,
      playerSpawn,
      bossSpawn,
    },
    districts,
    initialPickups,
  };
}
