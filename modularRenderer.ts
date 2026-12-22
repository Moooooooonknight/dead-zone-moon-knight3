// tslint:disable
/* eslint-disable */
import {CharacterBlueprint} from './characterDatabase';

export type ModularAnimState = 'idle' | 'walk' | 'attack';

export interface SpriteSheetEntry {
  id: string;
  canvas: HTMLCanvasElement;
  cellW: number;
  cellH: number;
  pivotX: number;
  pivotY: number;
  baseDrawScale: number;
  lastUsed: number;
}

const INK = '#090c14';
const CELL_W = 80;
const CELL_H = 104;
const PIVOT_X = 40;
const PIVOT_Y = 84;
const COLS = 6; // [idle0, idle1, walk0, walk1, walk2, attack]
const ROWS = 5; // [S, SW, W, NW, N] (SE, E, NE mirror SW, W, NW)
const MAX_CACHED_SHEETS = 72;

/** LRU Cache backed by Map insertion order */
const sheetCache = new Map<string, SpriteSheetEntry>();
let lastSheetId = '';
let lastSheetEntry: SpriteSheetEntry | null = null;
let useCounter = 0;
let sheetCacheHits = 0;
let sheetCacheMisses = 0;
let sheetEstBytes = 0;

function shadeHex(hex: string, factor: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const num = parseInt(m[1], 16);
  const r = Math.min(255, Math.max(0, Math.round(((num >> 16) & 255) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((num >> 8) & 255) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((num & 255) * factor)));
  return `rgb(${r},${g},${b})`;
}

/**
 * 8-direction index mapping:
 * 0:S (down), 1:SW, 2:W (left), 3:NW, 4:N (up), 5:NE (mirror NW), 6:E (mirror W), 7:SE (mirror SW)
 */
export const DIR_LABELS_8 = ['S', 'SW', 'W', 'NW', 'N', 'NE', 'E', 'SE'] as const;

export function screenAngleToDirIndex(angle: number): number {
  // angle=0 is East (right), +PI/2 is South (down), PI is West (left), -PI/2 is North (up)
  const norm = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  // Map to octants starting from S (PI/2) clockwise: S, SW, W, NW, N, NE, E, SE
  const deg = (norm * 180) / Math.PI;
  // Convert to clockwise from S (90deg)
  const rel = ((deg - 90) % 360 + 360) % 360;
  return Math.round(rel / 45) % 8;
}

function resolveRowAndFlip(dirIndex: number): {row: number; flipX: boolean; isBack: boolean; isProfile: boolean} {
  const d = ((dirIndex % 8) + 8) % 8;
  switch (d) {
    case 0: return {row: 0, flipX: false, isBack: false, isProfile: false}; // S
    case 1: return {row: 1, flipX: false, isBack: false, isProfile: false}; // SW
    case 2: return {row: 2, flipX: false, isBack: false, isProfile: true};  // W
    case 3: return {row: 3, flipX: false, isBack: true, isProfile: false};  // NW
    case 4: return {row: 4, flipX: false, isBack: true, isProfile: false};  // N
    case 5: return {row: 3, flipX: true, isBack: true, isProfile: false};   // NE
    case 6: return {row: 2, flipX: true, isBack: false, isProfile: true};   // E
    default: return {row: 1, flipX: true, isBack: false, isProfile: false}; // SE
  }
}

function buildWidthFactor(bp: CharacterBlueprint): number {
  switch (bp.build) {
    case 'slim': return 0.86;
    case 'athletic': return 1.0;
    case 'stocky': return 1.12;
    case 'broad': return 1.18;
    case 'hunched': return 1.04;
    case 'lanky': return 0.88;
    case 'hulking': return 1.28;
    case 'colossal': return 1.38;
  }
}

function drawMutationLimbsBack(
  ctx: CanvasRenderingContext2D,
  bp: CharacterBlueprint,
  t: number,
  bw: number,
  flash: boolean,
): void {
  if (bp.mutationLimbs === 'none') return;
  const col = flash ? '#ffffff' : bp.accentColor;
  const darkCol = flash ? '#ffffff' : shadeHex(bp.accentColor, 0.62);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;

  switch (bp.mutationLimbs) {
    case 'dorsal_spines': {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(-bw * 0.45, -35);
      ctx.lineTo(-bw * 0.85, -49 + Math.sin(t * 5) * 1.5);
      ctx.lineTo(-bw * 0.12, -37);
      ctx.moveTo(bw * 0.45, -35);
      ctx.lineTo(bw * 0.85, -49 - Math.sin(t * 5) * 1.5);
      ctx.lineTo(bw * 0.12, -37);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'shoulder_crystals': {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(-bw * 0.5, -34);
      ctx.lineTo(-bw * 1.05, -46);
      ctx.lineTo(-bw * 0.65, -24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = darkCol;
      ctx.beginPath();
      ctx.moveTo(bw * 0.5, -34);
      ctx.lineTo(bw * 1.05, -46);
      ctx.lineTo(bw * 0.65, -24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'tendril_back': {
      const sway = Math.sin(t * 4.2) * 5;
      ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.moveTo(side * 4, -30);
        ctx.quadraticCurveTo(side * 19, -38 + sway * side, side * 22, -20 - sway * side * 0.5);
        ctx.stroke();
        ctx.strokeStyle = col;
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      ctx.lineCap = 'butt';
      break;
    }
    case 'bone_wings': {
      const flap = Math.sin(t * 3.8) * 3;
      for (const side of [-1, 1]) {
        ctx.fillStyle = flash ? '#ffffff' : '#cbd5e1';
        ctx.beginPath();
        ctx.moveTo(side * 5, -33);
        ctx.lineTo(side * 24, -48 + flap);
        ctx.lineTo(side * 19, -29 + flap * 0.6);
        ctx.lineTo(side * 11, -31);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case 'bio_sac': {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.ellipse(-bw * 0.48, -28, 6.5, 8.5, -0.25, 0, Math.PI * 2);
      ctx.ellipse(bw * 0.48, -28, 6.5, 8.5, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (!flash) {
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.arc(-bw * 0.52, -31, 2, 0, Math.PI * 2);
        ctx.arc(bw * 0.44, -31, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'shield_carapace': {
      ctx.fillStyle = flash ? '#ffffff' : bp.secondaryColor;
      ctx.beginPath();
      ctx.roundRect(-bw * 0.72, -38, bw * 1.44, 18, 5);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'halo_cores': {
      const spin = t * 2.2;
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, -48, 16, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 3; i++) {
        const a = spin + (i * Math.PI * 2) / 3;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 16, -48 + Math.sin(a) * 6, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'arm_blade':
      // Drawn alongside weapon arm
      break;
  }
}

function drawBackpack(
  ctx: CanvasRenderingContext2D,
  bp: CharacterBlueprint,
  isBack: boolean,
  isProfile: boolean,
  flash: boolean,
): void {
  if (bp.backpack === 'none') return;
  const xOff = isBack ? 0 : isProfile ? 7 : 8.5;
  const col = flash ? '#ffffff' : bp.secondaryColor;
  const acc = flash ? '#ffffff' : bp.accentColor;

  ctx.save();
  ctx.translate(xOff, -27);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;

  switch (bp.backpack) {
    case 'radio_pack':
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.roundRect(-5, -8, 10, 16, 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(2, -8);
      ctx.lineTo(2, -21);
      ctx.stroke();
      if (!flash) {
        ctx.fillStyle = acc;
        ctx.beginPath();
        ctx.arc(2, -22, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 'med_pack':
      ctx.fillStyle = flash ? '#ffffff' : '#f1f5f9';
      ctx.beginPath();
      ctx.roundRect(-6, -7, 12, 14, 2.5);
      ctx.fill();
      ctx.stroke();
      if (!flash) {
        ctx.fillStyle = '#e11d48';
        ctx.fillRect(-1.4, -4, 2.8, 8);
        ctx.fillRect(-4, -1.4, 8, 2.8);
      }
      break;
    case 'ammo_drum':
      ctx.fillStyle = flash ? '#ffffff' : '#3f4f3c';
      ctx.beginPath();
      ctx.roundRect(-6, -8, 12, 16, 3);
      ctx.fill();
      ctx.stroke();
      if (!flash) {
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(-4.5, -3, 9, 2.5);
      }
      break;
    case 'jet_vent':
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.roundRect(-6.5, -9, 13, 16, 2);
      ctx.fill();
      ctx.stroke();
      if (!flash) {
        ctx.fillStyle = acc;
        ctx.fillRect(-5, 5, 4, 4);
        ctx.fillRect(1, 5, 4, 4);
      }
      break;
    case 'spore_tank':
      ctx.fillStyle = flash ? '#ffffff' : shadeHex(bp.accentColor, 0.72);
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.8, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (!flash) {
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = 0.4;
        ctx.fillRect(-2.5, -6, 2, 10);
        ctx.globalAlpha = 1;
      }
      break;
    case 'cape_rig':
      ctx.fillStyle = flash ? '#ffffff' : bp.primaryColor;
      ctx.beginPath();
      ctx.moveTo(-7, -9);
      ctx.lineTo(7, -9);
      ctx.lineTo(10, 17);
      ctx.lineTo(0, 13);
      ctx.lineTo(-10, 17);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (!flash) {
        ctx.strokeStyle = acc;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-9, 15);
        ctx.lineTo(0, 11.5);
        ctx.lineTo(9, 15);
        ctx.stroke();
      }
      break;
  }
  ctx.restore();
}

function drawBackHair(
  ctx: CanvasRenderingContext2D,
  bp: CharacterBlueprint,
  t: number,
  flash: boolean,
): void {
  const sway = Math.sin(t * 2.5 * bp.bobFreq) * 2.2 * bp.swayAmp;
  const col = flash ? '#ffffff' : shadeHex(bp.hairColor, 0.85);
  ctx.fillStyle = col;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;

  if (bp.hairStyle === 'long_flowing' || bp.hairStyle === 'tattered_locks') {
    ctx.beginPath();
    ctx.moveTo(-8, -46);
    ctx.lineTo(-11 + sway, -19);
    ctx.lineTo(-4 + sway, -24);
    ctx.lineTo(0 + sway * 0.7, -17);
    ctx.lineTo(6 + sway, -23);
    ctx.lineTo(11 + sway, -20);
    ctx.lineTo(8, -46);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (bp.hairStyle === 'ponytail') {
    ctx.beginPath();
    ctx.moveTo(4, -50);
    ctx.quadraticCurveTo(14 + sway, -44, 13 + sway * 1.4, -29);
    ctx.lineTo(7 + sway, -33);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (bp.hairStyle === 'twin_tail') {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 6, -49);
      ctx.quadraticCurveTo(side * 15 + sway * 0.7, -42, side * 14 + sway, -26);
      ctx.lineTo(side * 8 + sway * 0.5, -31);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (bp.hairStyle === 'braided') {
    ctx.beginPath();
    ctx.moveTo(-4, -44);
    ctx.lineTo(-6 + sway, -21);
    ctx.lineTo(-1 + sway, -17);
    ctx.lineTo(2 + sway * 0.6, -24);
    ctx.lineTo(1, -44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

function drawOutfit(
  ctx: CanvasRenderingContext2D,
  bp: CharacterBlueprint,
  bw: number,
  torsoH: number,
  isBack: boolean,
  flash: boolean,
): void {
  const half = bw * 0.5;
  const topY = -14 - torsoH;
  const pCol = flash ? '#ffffff' : bp.primaryColor;
  const sCol = flash ? '#ffffff' : bp.secondaryColor;
  const aCol = flash ? '#ffffff' : bp.accentColor;

  // Coat tails / lower skirt for trench/medic/labcoat
  if (
    bp.outfitStyle === 'officer_trench' ||
    bp.outfitStyle === 'medic_coat' ||
    bp.outfitStyle === 'research_labcoat' ||
    bp.outfitStyle === 'industrial_apron'
  ) {
    ctx.fillStyle = shadeHex(pCol, 0.88);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-half + 1, -18);
    ctx.lineTo(-half - 2.6, -6);
    ctx.lineTo(half + 2.6, -6);
    ctx.lineTo(half - 1, -18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Main torso gradient (skip gradient allocation on crisp white hit-flash frames!)
  if (flash) {
    ctx.fillStyle = '#ffffff';
  } else {
    const tg = ctx.createLinearGradient(-half, topY, half, -14);
    tg.addColorStop(0, shadeHex(bp.primaryColor, 1.32));
    tg.addColorStop(0.32, shadeHex(bp.primaryColor, 1.1));
    tg.addColorStop(0.68, pCol);
    tg.addColorStop(1, shadeHex(bp.primaryColor, 0.6));
    ctx.fillStyle = tg;
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.0;
  // Slightly tapered heroic anime waist silhouette
  ctx.beginPath();
  ctx.moveTo(-half, topY + 2);
  ctx.quadraticCurveTo(0, topY - 1, half, topY + 2);
  ctx.lineTo(half * 0.86, -14);
  ctx.lineTo(-half * 0.86, -14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (flash) return;

  // Subtle fabric fold & lapel shadow lines for crisp anime tactical read
  ctx.strokeStyle = 'rgba(9, 12, 20, 0.28)';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(-half * 0.62, topY + torsoH * 0.55);
  ctx.lineTo(-half * 0.3, topY + torsoH * 0.72);
  ctx.moveTo(half * 0.62, topY + torsoH * 0.55);
  ctx.lineTo(half * 0.3, topY + torsoH * 0.72);
  ctx.stroke();

  // Outfit-specific layered geometric details
  if (!isBack) {
    switch (bp.outfitStyle) {
      case 'tactical_jacket':
      case 'riot_armor':
      case 'military_fatigues':
        ctx.fillStyle = sCol;
        ctx.fillRect(-half + 2.2, topY + 2, bw - 4.4, torsoH - 7);
        ctx.strokeRect(-half + 2.2, topY + 2, bw - 4.4, torsoH - 7);
        ctx.fillStyle = aCol;
        ctx.fillRect(-half + 3, topY + 5, bw - 6, 2.2);
        // Chest pouches
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-half + 3, topY + torsoH - 9, 4, 4.5);
        ctx.fillRect(half - 7, topY + torsoH - 9, 4, 4.5);
        break;
      case 'medic_coat':
      case 'research_labcoat':
        ctx.fillStyle = sCol;
        ctx.fillRect(-3.2, topY + 1, 6.4, torsoH - 2);
        if (bp.outfitStyle === 'medic_coat') {
          ctx.fillStyle = '#e11d48';
          ctx.fillRect(half - 6, topY + 6, 4.2, 1.6);
          ctx.fillRect(half - 4.7, topY + 4.7, 1.6, 4.2);
        } else {
          ctx.fillStyle = aCol;
          ctx.fillRect(-2, topY + 6, 4, 6);
        }
        break;
      case 'officer_trench':
        ctx.fillStyle = sCol;
        ctx.fillRect(-4.2, topY + 1, 3.2, torsoH - 4);
        ctx.fillRect(1, topY + 1, 3.2, torsoH - 4);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(-half - 1.5, topY + 0.5, 4.5, 2.8);
        ctx.fillRect(half - 3, topY + 0.5, 4.5, 2.8);
        break;
      case 'torn_office_suit':
      case 'ragged_commuter':
        ctx.fillStyle = sCol;
        ctx.beginPath();
        ctx.moveTo(-4, topY + 1);
        ctx.lineTo(0, topY + 11);
        ctx.lineTo(4, topY + 1);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = aCol;
        ctx.fillRect(-1.4, topY + 6, 2.8, 9);
        break;
      case 'mechanic_vest':
      case 'industrial_apron':
        ctx.fillStyle = sCol;
        ctx.fillRect(-3.5, topY + 1, 7, torsoH - 1);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(-half + 1, -18, bw - 2, 3.5);
        break;
      case 'exosuit_frame':
        ctx.strokeStyle = aCol;
        ctx.lineWidth = 2;
        ctx.strokeRect(-half + 2, topY + 2, bw - 4, torsoH - 4);
        ctx.fillStyle = aCol;
        ctx.beginPath();
        ctx.arc(0, topY + torsoH * 0.45, 3.4, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'chitin_plate':
        ctx.fillStyle = sCol;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.moveTo(-half + 1.5, topY + 3 + i * 6);
          ctx.lineTo(0, topY + 6.5 + i * 6);
          ctx.lineTo(half - 1.5, topY + 3 + i * 6);
          ctx.strokeStyle = aCol;
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
        break;
      case 'hazmat_suit':
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(-half + 1, topY + torsoH - 7, bw - 2, 3);
        ctx.fillStyle = sCol;
        ctx.fillRect(-3.5, topY + 4, 7, 7);
        break;
      default:
        ctx.fillStyle = sCol;
        ctx.fillRect(-3, topY + 2, 6, torsoH - 4);
        ctx.fillStyle = aCol;
        ctx.fillRect(-half + 1.5, topY + 3, bw - 3, 2);
        break;
    }
  } else {
    // Clean back panel seam
    ctx.strokeStyle = aCol;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-half + 3, topY + 4);
    ctx.lineTo(half - 3, topY + 4);
    ctx.stroke();
  }

  // Armor Tier shoulder pauldrons
  if (bp.armorTier >= 1) {
    const pr = 3.2 + bp.armorTier * 0.75;
    ctx.fillStyle = sCol;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(-half - 0.8, topY + 3.5, pr, 0, Math.PI * 2);
    ctx.arc(half + 0.8, topY + 3.5, pr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (bp.armorTier >= 2) {
      ctx.fillStyle = aCol;
      ctx.fillRect(-half - 2.6, topY + 2.2, 3.6, 2);
      ctx.fillRect(half - 1.0, topY + 2.2, 3.6, 2);
    }
  }

  // Crisp vibrant cel-shaded rim highlight along right silhouette edge so characters pop over dark streets
  ctx.strokeStyle = aCol;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(half - 0.6, topY + 3);
  ctx.lineTo(half * 0.84, -16);
  ctx.stroke();
  // Soft top-left moonlit shoulder rim accent
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-half + 1, topY + 2.5);
  ctx.lineTo(-half * 0.2, topY + 0.5);
  ctx.stroke();
}

function drawHead(
  ctx: CanvasRenderingContext2D,
  bp: CharacterBlueprint,
  headY: number,
  isBack: boolean,
  isProfile: boolean,
  flash: boolean,
): void {
  const skinCol = flash ? '#ffffff' : bp.skinColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;

  // Neck
  ctx.fillStyle = flash ? '#ffffff' : shadeHex(bp.skinColor, 0.84);
  ctx.fillRect(-2.4, headY + 9, 4.8, 5);

  // 12 Distinct Face & Head Geometric Silhouettes
  ctx.fillStyle = skinCol;
  ctx.beginPath();
  switch (bp.faceShape) {
    case 'sharp':
      ctx.moveTo(-6.5, headY - 1);
      ctx.lineTo(6.5, headY - 1);
      ctx.lineTo(6.2, headY + 7);
      ctx.lineTo(0, headY + 12.2);
      ctx.lineTo(-6.2, headY + 7);
      ctx.closePath();
      break;
    case 'oval':
      ctx.ellipse(0, headY + 5, 6.4, 7.2, 0, 0, Math.PI * 2);
      break;
    case 'square':
      ctx.roundRect(-6.8, headY - 1, 13.6, 12.4, 2.2);
      break;
    case 'gaunt':
      ctx.moveTo(-5.8, headY - 1);
      ctx.lineTo(5.8, headY - 1);
      ctx.lineTo(4.6, headY + 10.5);
      ctx.lineTo(0, headY + 12.6);
      ctx.lineTo(-4.6, headY + 10.5);
      ctx.closePath();
      break;
    case 'monstrous':
      ctx.moveTo(-7.8, headY - 1.5);
      ctx.lineTo(7.8, headY - 1.5);
      ctx.lineTo(8.2, headY + 8);
      ctx.lineTo(3.5, headY + 12.8);
      ctx.lineTo(-3.5, headY + 12.8);
      ctx.lineTo(-8.2, headY + 8);
      ctx.closePath();
      break;
    case 'armored_skull':
    case 'plate_helm':
      ctx.fillStyle = flash ? '#ffffff' : bp.secondaryColor;
      ctx.roundRect(-7.4, headY - 2, 14.8, 13.2, bp.faceShape === 'plate_helm' ? 5 : 2.5);
      break;
    case 'split_jaw':
      ctx.moveTo(-6.8, headY - 1);
      ctx.lineTo(6.8, headY - 1);
      ctx.lineTo(7.6, headY + 6.5);
      ctx.lineTo(4.2, headY + 13.2);
      ctx.lineTo(0, headY + 8.6);
      ctx.lineTo(-4.2, headY + 13.2);
      ctx.lineTo(-7.6, headY + 6.5);
      ctx.closePath();
      break;
    case 'cratered':
      ctx.moveTo(-6.5, headY - 1.5);
      ctx.lineTo(2, headY - 2);
      ctx.lineTo(6.8, headY + 1);
      ctx.lineTo(5.8, headY + 11.2);
      ctx.lineTo(-5.8, headY + 11.2);
      ctx.closePath();
      break;
    case 'horned':
    case 'crystalline':
      ctx.moveTo(-7, headY);
      ctx.lineTo(0, headY - 3);
      ctx.lineTo(7, headY);
      ctx.lineTo(6.4, headY + 8.5);
      ctx.lineTo(0, headY + 12.8);
      ctx.lineTo(-6.4, headY + 8.5);
      ctx.closePath();
      break;
    case 'cyclops':
      ctx.roundRect(-7.2, headY - 1.2, 14.4, 12.6, 5.6);
      break;
  }
  ctx.fill();
  ctx.stroke();

  if (flash || isBack) return;

  const eyeOff = isProfile ? -2.2 : 0;

  // Distinct Eye Styles
  const ey = headY + 5.2;
  ctx.fillStyle = INK;
  switch (bp.eyeStyle) {
    case 'determined':
      ctx.fillRect(-4.4 + eyeOff, ey - 0.6, 3.0, 2.9);
      ctx.fillRect(1.5 + eyeOff, ey - 0.6, 3.0, 2.9);
      ctx.fillStyle = bp.eyeColor;
      ctx.fillRect(-4.0 + eyeOff, ey + 0.2, 2.2, 1.8);
      ctx.fillRect(1.9 + eyeOff, ey + 0.2, 2.2, 1.8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-4.1 + eyeOff, ey - 0.4, 1.1, 1.1);
      ctx.fillRect(1.8 + eyeOff, ey - 0.4, 1.1, 1.1);
      break;
    case 'narrow':
    case 'glow_slit':
      ctx.fillStyle = bp.eyeColor;
      ctx.fillRect(-4.8 + eyeOff, ey + 0.2, 3.4, 1.7);
      ctx.fillRect(1.4 + eyeOff, ey + 0.2, 3.4, 1.7);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-3.8 + eyeOff, ey + 0.4, 1.4, 1.0);
      ctx.fillRect(2.4 + eyeOff, ey + 0.4, 1.4, 1.0);
      break;
    case 'wide':
      ctx.fillRect(-4.6 + eyeOff, ey - 1.1, 3.3, 3.6);
      ctx.fillRect(1.3 + eyeOff, ey - 1.1, 3.3, 3.6);
      ctx.fillStyle = bp.eyeColor;
      ctx.fillRect(-4.1 + eyeOff, ey - 0.4, 2.3, 2.4);
      ctx.fillRect(1.8 + eyeOff, ey - 0.4, 2.3, 2.4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-4.1 + eyeOff, ey - 0.8, 1.3, 1.3);
      ctx.fillRect(1.8 + eyeOff, ey - 0.8, 1.3, 1.3);
      break;
    case 'twin_predator':
      ctx.fillStyle = bp.eyeColor;
      ctx.beginPath();
      ctx.moveTo(-5.2 + eyeOff, ey - 0.8);
      ctx.lineTo(-1.2 + eyeOff, ey + 0.8);
      ctx.lineTo(-4.4 + eyeOff, ey + 2.0);
      ctx.closePath();
      ctx.moveTo(5.2 + eyeOff, ey - 0.8);
      ctx.lineTo(1.2 + eyeOff, ey + 0.8);
      ctx.lineTo(4.4 + eyeOff, ey + 2.0);
      ctx.closePath();
      ctx.fill();
      break;
    case 'empty_socket':
      ctx.beginPath();
      ctx.arc(-2.8 + eyeOff, ey + 0.6, 2.1, 0, Math.PI * 2);
      ctx.arc(2.8 + eyeOff, ey + 0.6, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = bp.eyeColor;
      ctx.beginPath();
      ctx.arc(-2.8 + eyeOff, ey + 0.6, 1.0, 0, Math.PI * 2);
      ctx.arc(2.8 + eyeOff, ey + 0.6, 1.0, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'visor_bar':
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-5.6 + eyeOff, ey - 0.8, 11.2, 3.2);
      ctx.fillStyle = bp.eyeColor;
      ctx.fillRect(-4.8 + eyeOff, ey - 0.1, 9.6, 1.8);
      break;
    case 'compound':
      ctx.fillStyle = bp.eyeColor;
      for (const sx of [-3.6, -1.6, 1.6, 3.6]) {
        ctx.beginPath();
        ctx.arc(sx + eyeOff, ey + 0.3, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(eyeOff, ey - 1.4, 1.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'asymmetric':
      ctx.fillStyle = bp.eyeColor;
      ctx.beginPath();
      ctx.arc(-2.8 + eyeOff, ey + 0.4, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(1.6 + eyeOff, ey + 0.2, 3.0, 1.4);
      break;
  }

  // Face Feature Details
  ctx.strokeStyle = bp.faceFeature === 'cyber_line' ? bp.accentColor : '#7f1d1d';
  ctx.lineWidth = 1.2;
  switch (bp.faceFeature) {
    case 'scar_eye':
      ctx.beginPath();
      ctx.moveTo(2.4 + eyeOff, ey - 2.6);
      ctx.lineTo(1.2 + eyeOff, ey + 3.8);
      ctx.stroke();
      break;
    case 'scar_cheek':
      ctx.beginPath();
      ctx.moveTo(-4.8 + eyeOff, ey + 3.6);
      ctx.lineTo(-1.2 + eyeOff, ey + 4.4);
      ctx.stroke();
      break;
    case 'stitches':
      ctx.strokeStyle = INK;
      ctx.beginPath();
      ctx.moveTo(-3.5 + eyeOff, ey + 4.4);
      ctx.lineTo(3.5 + eyeOff, ey + 4.4);
      for (const x of [-2, 0, 2]) {
        ctx.moveTo(x + eyeOff, ey + 3.2);
        ctx.lineTo(x + eyeOff, ey + 5.6);
      }
      ctx.stroke();
      break;
    case 'fangs':
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.moveTo(-2.8 + eyeOff, ey + 4.2);
      ctx.lineTo(-1.6 + eyeOff, ey + 6.6);
      ctx.lineTo(-0.4 + eyeOff, ey + 4.2);
      ctx.moveTo(0.4 + eyeOff, ey + 4.2);
      ctx.lineTo(1.6 + eyeOff, ey + 6.6);
      ctx.lineTo(2.8 + eyeOff, ey + 4.2);
      ctx.fill();
      break;
    case 'cracks':
      ctx.strokeStyle = bp.accentColor;
      ctx.beginPath();
      ctx.moveTo(-5, headY + 1);
      ctx.lineTo(-2, headY + 4);
      ctx.lineTo(-4, headY + 8);
      ctx.stroke();
      break;
    case 'cyber_line':
      ctx.beginPath();
      ctx.moveTo(-6, ey + 3.2);
      ctx.lineTo(-2, ey + 3.2);
      ctx.lineTo(0, ey + 4.5);
      ctx.stroke();
      break;
    case 'war_paint':
      ctx.fillStyle = bp.accentColor;
      ctx.fillRect(-5.2 + eyeOff, ey + 2.6, 3.2, 1.3);
      ctx.fillRect(2.0 + eyeOff, ey + 2.6, 3.2, 1.3);
      break;
    case 'veins':
      ctx.strokeStyle = '#7c3aed';
      ctx.beginPath();
      ctx.moveTo(4.2 + eyeOff, headY + 1);
      ctx.lineTo(2.8 + eyeOff, ey + 2);
      ctx.lineTo(4.8 + eyeOff, ey + 5);
      ctx.stroke();
      break;
    case 'mandibles':
      ctx.fillStyle = '#fef3c7';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-6, ey + 3.4);
      ctx.lineTo(-3.2, ey + 7.2);
      ctx.lineTo(-2, ey + 4.4);
      ctx.moveTo(6, ey + 3.4);
      ctx.lineTo(3.2, ey + 7.2);
      ctx.lineTo(2, ey + 4.4);
      ctx.fill();
      ctx.stroke();
      break;
    case 'none':
      break;
  }
}

function drawFrontHairAndCrest(
  ctx: CanvasRenderingContext2D,
  bp: CharacterBlueprint,
  headY: number,
  t: number,
  flash: boolean,
): void {
  const sway = Math.sin(t * 2.5 * bp.bobFreq) * 1.4 * bp.swayAmp;
  const hCol = flash ? '#ffffff' : bp.hairColor;
  const hiCol = flash ? '#ffffff' : bp.hairHighlight;

  if (flash) {
    ctx.fillStyle = '#ffffff';
  } else {
    const hg = ctx.createLinearGradient(-10, headY - 12, 10, headY + 4);
    hg.addColorStop(0, shadeHex(bp.hairColor, 1.28));
    hg.addColorStop(1, hCol);
    ctx.fillStyle = hg;
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.7;

  switch (bp.hairStyle) {
    case 'spiky_swept':
      ctx.beginPath();
      ctx.moveTo(-8.5, headY + 2.5);
      ctx.lineTo(-12.5 + sway, headY - 3.5);
      ctx.lineTo(-5.8, headY - 7.5);
      ctx.lineTo(0, headY - 11.5);
      ctx.lineTo(6.2, headY - 7.5);
      ctx.lineTo(12.2 + sway, headY - 2.5);
      ctx.lineTo(8.5, headY + 2.5);
      ctx.lineTo(3.5, headY - 0.5);
      ctx.lineTo(0, headY + 2.8);
      ctx.lineTo(-3.5, headY - 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'bob_cut':
      ctx.beginPath();
      ctx.moveTo(-8.8, headY + 7);
      ctx.quadraticCurveTo(-9, headY - 8, 0, headY - 8.5);
      ctx.quadraticCurveTo(9, headY - 8, 8.8, headY + 7);
      ctx.lineTo(6, headY + 2);
      ctx.lineTo(0, headY - 0.5);
      ctx.lineTo(-6, headY + 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'mohawk':
      ctx.beginPath();
      ctx.moveTo(-4, headY + 1);
      ctx.lineTo(-3, headY - 11.5);
      ctx.lineTo(0, headY - 14.5);
      ctx.lineTo(3, headY - 11.5);
      ctx.lineTo(4, headY + 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'hooded':
      ctx.fillStyle = flash ? '#ffffff' : bp.primaryColor;
      ctx.beginPath();
      ctx.arc(0, headY + 2.5, 9.6, Math.PI * 0.9, Math.PI * 2.1);
      ctx.lineTo(8, headY + 11);
      ctx.lineTo(-8, headY + 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'helmet_crest':
      ctx.fillStyle = flash ? '#ffffff' : bp.secondaryColor;
      ctx.beginPath();
      ctx.roundRect(-8.6, headY - 5, 17.2, 8, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = hiCol;
      ctx.beginPath();
      ctx.moveTo(-2, headY - 5);
      ctx.lineTo(0, headY - 12.5);
      ctx.lineTo(2, headY - 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'bone_crown':
      ctx.fillStyle = flash ? '#ffffff' : '#fef3c7';
      ctx.beginPath();
      ctx.moveTo(-7.5, headY + 1);
      ctx.lineTo(-9, headY - 10);
      ctx.lineTo(-4, headY - 4);
      ctx.lineTo(0, headY - 13);
      ctx.lineTo(4, headY - 4);
      ctx.lineTo(9, headY - 10);
      ctx.lineTo(7.5, headY + 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'dual_horns':
      ctx.fillStyle = flash ? '#ffffff' : hiCol;
      ctx.beginPath();
      ctx.moveTo(-6, headY + 1);
      ctx.quadraticCurveTo(-13, headY - 7, -11, headY - 15);
      ctx.lineTo(-2.2, headY - 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(6, headY + 1);
      ctx.quadraticCurveTo(13, headY - 7, 11, headY - 15);
      ctx.lineTo(2.2, headY - 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'spore_halo':
      ctx.fillStyle = flash ? '#ffffff' : hiCol;
      ctx.beginPath();
      ctx.ellipse(0, headY - 4, 11.5, 4.5, 0, Math.PI, Math.PI * 2);
      ctx.lineTo(8, headY + 1);
      ctx.lineTo(-8, headY + 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'undercut':
    case 'slick_back':
      ctx.beginPath();
      ctx.moveTo(-7.5, headY + 2);
      ctx.lineTo(-6.5, headY - 6.5);
      ctx.lineTo(6.5, headY - 7.5);
      ctx.lineTo(7.8, headY + 2);
      ctx.lineTo(2, headY - 1);
      ctx.lineTo(-2, headY + 1.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    default:
      // ponytail, twin_tail, long_flowing, braided, messy_shaggy, tattered_locks crown
      ctx.beginPath();
      ctx.moveTo(-8.5, headY + 3);
      ctx.lineTo(-9, headY - 5);
      ctx.lineTo(-3, headY - 9);
      ctx.lineTo(3, headY - 8.5);
      ctx.lineTo(9.2, headY - 4);
      ctx.lineTo(8.5, headY + 3);
      ctx.lineTo(4, headY - 1);
      ctx.lineTo(0, headY + 2.5);
      ctx.lineTo(-4, headY - 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
  }

  // Layered specular anime hair highlight arc + fine strand glints
  if (!flash && bp.hairStyle !== 'hooded' && bp.hairStyle !== 'bone_crown') {
    ctx.strokeStyle = hiCol;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(-5.2, headY - 4.4);
    ctx.quadraticCurveTo(0, headY - 7.8, 5.2, headY - 4.2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-2.6, headY - 5.2);
    ctx.lineTo(-1.0, headY - 2.6);
    ctx.moveTo(1.8, headY - 5.4);
    ctx.lineTo(3.0, headY - 2.8);
    ctx.stroke();
  }
}

function drawAccessory(
  ctx: CanvasRenderingContext2D,
  bp: CharacterBlueprint,
  headY: number,
  isBack: boolean,
  flash: boolean,
): void {
  if (flash || bp.accessory === 'none') return;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.3;

  switch (bp.accessory) {
    case 'flowing_scarf':
    case 'halo_collar':
      ctx.fillStyle = bp.accentColor;
      ctx.beginPath();
      ctx.roundRect(-8.8, headY + 10.5, 17.6, 4.5, 2);
      ctx.fill();
      ctx.stroke();
      break;
    case 'gas_mask':
    case 'bio_respirator':
      if (isBack) break;
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(-5.2, headY + 6.5, 10.4, 5.2, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = bp.accentColor;
      ctx.beginPath();
      ctx.arc(-3.5, headY + 9.2, 1.8, 0, Math.PI * 2);
      ctx.arc(3.5, headY + 9.2, 1.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'tactical_visor':
    case 'cracked_visor':
      if (isBack) break;
      ctx.fillStyle = bp.accentColor;
      ctx.globalAlpha = 0.85;
      ctx.fillRect(-6.4, headY + 3.6, 12.8, 3.0);
      ctx.globalAlpha = 1;
      ctx.strokeRect(-6.4, headY + 3.6, 12.8, 3.0);
      break;
    case 'brass_goggles':
      if (isBack) break;
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(-3.2, headY - 1.5, 2.7, 0, Math.PI * 2);
      ctx.arc(3.2, headY - 1.5, 2.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    case 'eyepatch':
      if (isBack) break;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0.8, headY + 3.5, 3.8, 3.2);
      ctx.beginPath();
      ctx.moveTo(-6, headY + 2);
      ctx.lineTo(6, headY + 6);
      ctx.stroke();
      break;
    case 'bandana_mask':
      if (isBack) break;
      ctx.fillStyle = bp.accentColor;
      ctx.beginPath();
      ctx.moveTo(-6.2, headY + 6.8);
      ctx.lineTo(6.2, headY + 6.8);
      ctx.lineTo(0, headY + 12.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'peaked_cap':
      ctx.fillStyle = '#1e1b29';
      ctx.fillRect(-8.8, headY - 5, 17.6, 4.6);
      ctx.strokeRect(-8.8, headY - 5, 17.6, 4.6);
      ctx.fillStyle = bp.accentColor;
      ctx.fillRect(-8, headY - 1.4, 16, 1.8);
      break;
    case 'ballistic_helmet':
      ctx.fillStyle = '#33422d';
      ctx.beginPath();
      ctx.roundRect(-8.4, headY - 5, 16.8, 7.6, 3);
      ctx.fill();
      ctx.stroke();
      break;
    case 'headset':
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-8.4, headY + 3, 2.4, 5);
      ctx.fillRect(6, headY + 3, 2.4, 5);
      ctx.fillStyle = bp.accentColor;
      ctx.fillRect(6.4, headY + 4.2, 1.6, 2.4);
      break;
    case 'shoulder_lantern':
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(-9.5, headY + 14, 3.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    case 'back_turret_pack':
      ctx.fillStyle = '#475569';
      ctx.fillRect(7, headY + 2, 7, 4.5);
      ctx.strokeRect(7, headY + 2, 7, 4.5);
      ctx.fillStyle = bp.accentColor;
      ctx.fillRect(11, headY + 3.2, 2.5, 2.2);
      break;
    case 'torn_cape':
      ctx.fillStyle = shadeHex(bp.accentColor, 0.72);
      ctx.beginPath();
      ctx.moveTo(-9, headY + 11);
      ctx.lineTo(9, headY + 11);
      ctx.lineTo(12, headY + 24);
      ctx.lineTo(0, headY + 18);
      ctx.lineTo(-12, headY + 24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
  }
}

function drawWeaponSilhouettes(
  ctx: CanvasRenderingContext2D,
  bp: CharacterBlueprint,
  bw: number,
  isAttack: boolean,
  flash: boolean,
): void {
  const col = flash ? '#ffffff' : bp.weaponColor;
  const acc = flash ? '#ffffff' : bp.accentColor;
  const ext = isAttack ? 8 : 0;

  ctx.save();
  ctx.translate(-bw * 0.45, -24);
  if (isAttack) ctx.rotate(-0.48);
  else ctx.rotate(0.18);

  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;

  switch (bp.weaponType) {
    case 'pistol':
      ctx.fillStyle = col;
      ctx.fillRect(-13 - ext * 0.4, -2.5, 13, 4.6);
      ctx.strokeRect(-13 - ext * 0.4, -2.5, 13, 4.6);
      break;
    case 'smg':
      ctx.fillStyle = col;
      ctx.fillRect(-16 - ext * 0.4, -3, 17, 5.2);
      ctx.strokeRect(-16 - ext * 0.4, -3, 17, 5.2);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-9 - ext * 0.4, 2, 3.2, 5.2);
      break;
    case 'shotgun':
      ctx.fillStyle = '#92400e';
      ctx.fillRect(-5, -2, 8, 4.4);
      ctx.fillStyle = col;
      ctx.fillRect(-23 - ext * 0.4, -2.8, 19, 4.8);
      ctx.strokeRect(-23 - ext * 0.4, -2.8, 19, 4.8);
      break;
    case 'bio_rifle':
    case 'bio_cannon':
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.roundRect(-24 - ext * 0.4, -3.8, 25, bp.weaponType === 'bio_cannon' ? 8.5 : 6.4, 2);
      ctx.fill();
      ctx.stroke();
      if (!flash) {
        ctx.fillStyle = acc;
        ctx.fillRect(-19 - ext * 0.4, -1.6, 12, 2.8);
      }
      break;
    case 'katana':
    case 'twin_blades':
      ctx.fillStyle = flash ? '#ffffff' : '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(0, -1.5);
      ctx.lineTo(-24 - ext, -5);
      ctx.lineTo(-22 - ext, 0.5);
      ctx.lineTo(0, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (!flash) {
        ctx.strokeStyle = acc;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(-2, -1);
        ctx.lineTo(-21 - ext, -3.8);
        ctx.stroke();
      }
      break;
    case 'stun_baton':
      ctx.fillStyle = '#334155';
      ctx.fillRect(-18 - ext * 0.5, -2, 18, 3.6);
      ctx.strokeRect(-18 - ext * 0.5, -2, 18, 3.6);
      if (!flash) {
        ctx.fillStyle = acc;
        ctx.fillRect(-21 - ext * 0.5, -2.5, 4, 4.6);
      }
      break;
    case 'claws':
      ctx.fillStyle = flash ? '#ffffff' : bp.accentColor;
      for (const oy of [-3, 0, 3]) {
        ctx.beginPath();
        ctx.moveTo(0, oy);
        ctx.lineTo(-14 - ext, oy + 1.5);
        ctx.lineTo(-2, oy + 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;
    case 'bone_club':
    case 'hammer_arm':
      ctx.fillStyle = flash ? '#ffffff' : col;
      ctx.beginPath();
      ctx.roundRect(-22 - ext * 0.4, -5.5, 13, 11, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = bp.skinColor;
      ctx.fillRect(-9, -2.4, 10, 4.8);
      break;
    case 'tendril_whip':
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-13, -10, -24 - ext, 4);
      ctx.stroke();
      ctx.strokeStyle = acc;
      ctx.lineWidth = 2.6;
      ctx.stroke();
      break;
  }
  ctx.restore();
}

/**
 * Core cel-shaded anime modular character vector draw routine.
 * Renders cleanly centered at feet pivot (0, 0).
 */
export function drawModularBlueprintAtOrigin(
  ctx: CanvasRenderingContext2D,
  bp: CharacterBlueprint,
  dirIndex: number,
  animState: ModularAnimState,
  animPhase: number,
  flash = false,
): void {
  const {flipX, isBack, isProfile} = resolveRowAndFlip(dirIndex);
  const wFactor = buildWidthFactor(bp) * (isProfile ? 0.88 : 1.0);
  const bw = 18 * wFactor * Math.min(1.14, Math.max(0.9, bp.shoulderWidth * 0.94));
  const torsoH = bp.build === 'lanky' ? 23 : bp.build === 'stocky' ? 20 : 21;
  const headY = -14 - torsoH - 12.5;

  const isWalk = animState === 'walk';
  const isAttack = animState === 'attack';
  const stride = isWalk ? Math.sin(animPhase * Math.PI * 2) * 5.8 : 0;
  const liftL = isWalk ? Math.max(0, Math.sin(animPhase * Math.PI * 2)) * 3.5 : 0;
  const liftR = isWalk ? Math.max(0, -Math.sin(animPhase * Math.PI * 2)) * 3.5 : 0;
  const bob = isWalk
    ? Math.abs(Math.sin(animPhase * Math.PI * 2)) * -3.0
    : isAttack
      ? -1.6
      : Math.sin(animPhase * Math.PI * 2) * 1.4;

  const leanBase =
    bp.posture === 'forward_lean'
      ? 0.08
      : bp.posture === 'crouched'
        ? 0.14
        : bp.posture === 'lurch'
          ? Math.sin(animPhase * Math.PI * 2) * 0.08 + 0.06
          : 0;
  const rot = isAttack ? leanBase + 0.12 : leanBase;

  ctx.save();
  if (flipX) ctx.scale(-1, 1);
  ctx.translate(0, bob);
  if (isProfile) ctx.rotate(-rot);
  else ctx.rotate(rot * 0.45);

  const t = animPhase * Math.PI * 2;

  // Back layers
  if (!isBack) {
    drawMutationLimbsBack(ctx, bp, t, bw, flash);
    drawBackpack(ctx, bp, false, isProfile, flash);
    drawBackHair(ctx, bp, t, flash);
  } else {
    drawMutationLimbsBack(ctx, bp, t, bw, flash);
  }

  // Legs & boots
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.7;
  const legW = 4.6 * Math.min(1.22, wFactor);
  ctx.fillStyle = flash ? '#ffffff' : '#111827';
  ctx.beginPath();
  ctx.roundRect(-legW - 1.1, -15 + stride * 0.35 - liftL, legW, 15.5, 2);
  ctx.roundRect(1.1, -15 - stride * 0.35 - liftR, legW, 15.5, 2);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    ctx.fillStyle = shadeHex(bp.secondaryColor, 0.9);
    ctx.fillRect(-legW - 0.8, -4.5 + stride * 0.35 - liftL, legW - 0.6, 3.8);
    ctx.fillRect(1.4, -4.5 - stride * 0.35 - liftR, legW - 0.6, 3.8);
  }

  // Torso / Layered Outfit
  drawOutfit(ctx, bp, bw, torsoH, isBack, flash);

  // Back-view hair & backpack layer over torso
  if (isBack) {
    drawBackHair(ctx, bp, t, flash);
    drawBackpack(ctx, bp, true, isProfile, flash);
  }

  // Head + Hair/Crest + Accessories
  drawHead(ctx, bp, headY, isBack, isProfile, flash);
  if (isBack) {
    // Solid hair coverage on back of head
    ctx.fillStyle = flash ? '#ffffff' : bp.hairColor;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-7.5, headY - 3, 15, 13.5, 4);
    ctx.fill();
    ctx.stroke();
    drawFrontHairAndCrest(ctx, bp, headY, t, flash);
  } else {
    drawFrontHairAndCrest(ctx, bp, headY, t, flash);
  }
  drawAccessory(ctx, bp, headY, isBack, flash);

  // Front weapon arm & silhouette
  drawWeaponSilhouettes(ctx, bp, bw, isAttack, flash);

  ctx.restore();
}

/**
 * Generates (or retrieves from LRU cache) a compact multi-frame, 8-direction
 * offscreen isometric sprite-sheet atlas for any CharacterBlueprint.
 */
export function buildCharacterSpriteSheet(bp: CharacterBlueprint): SpriteSheetEntry {
  if (bp.id === lastSheetId && lastSheetEntry) {
    sheetCacheHits++;
    lastSheetEntry.lastUsed = ++useCounter;
    return lastSheetEntry;
  }
  const existing = sheetCache.get(bp.id);
  if (existing) {
    sheetCacheHits++;
    existing.lastUsed = ++useCounter;
    // Refresh LRU order
    sheetCache.delete(bp.id);
    sheetCache.set(bp.id, existing);
    lastSheetId = bp.id;
    lastSheetEntry = existing;
    return existing;
  }

  sheetCacheMisses++;
  // Evict least-recently-used sprite sheet when over budget (eagerly free VRAM!)
  while (sheetCache.size >= MAX_CACHED_SHEETS) {
    const oldestKey = sheetCache.keys().next().value;
    if (oldestKey === undefined) break;
    const oldEntry = sheetCache.get(oldestKey);
    if (oldEntry) {
      sheetEstBytes = Math.max(0, sheetEstBytes - oldEntry.canvas.width * oldEntry.canvas.height * 4);
      oldEntry.canvas.width = 0;
      oldEntry.canvas.height = 0;
    }
    if (oldestKey === lastSheetId) {
      lastSheetId = '';
      lastSheetEntry = null;
    }
    sheetCache.delete(oldestKey);
  }

  const canvas = document.createElement('canvas');
  canvas.width = CELL_W * COLS;
  canvas.height = CELL_H * ROWS;
  const ctx = canvas.getContext('2d');

  // Normalize silhouette scale cleanly inside the atlas cell so bosses never clip
  const cellScale = 1.05;
  const baseDrawScale = bp.heightScale / cellScale;

  if (ctx) {
    const frameSpecs: Array<{state: ModularAnimState; phase: number}> = [
      {state: 'idle', phase: 0.0},
      {state: 'idle', phase: 0.5},
      {state: 'walk', phase: 0.0},
      {state: 'walk', phase: 0.25},
      {state: 'walk', phase: 0.75},
      {state: 'attack', phase: 0.5},
    ];

    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        const fs = frameSpecs[col];
        ctx.save();
        ctx.translate(col * CELL_W + PIVOT_X, row * CELL_H + PIVOT_Y);
        ctx.scale(cellScale, cellScale);
        drawModularBlueprintAtOrigin(ctx, bp, row, fs.state, fs.phase, false);
        ctx.restore();
      }
    }
  }

  const entry: SpriteSheetEntry = {
    id: bp.id,
    canvas,
    cellW: CELL_W,
    cellH: CELL_H,
    pivotX: PIVOT_X,
    pivotY: PIVOT_Y,
    baseDrawScale,
    lastUsed: ++useCounter,
  };
  sheetCache.set(bp.id, entry);
  sheetEstBytes += canvas.width * canvas.height * 4;
  lastSheetId = bp.id;
  lastSheetEntry = entry;
  return entry;
}

export function getSpriteCacheStats(): {
  cached: number;
  max: number;
  hits: number;
  misses: number;
  estBytes: number;
} {
  return {
    cached: sheetCache.size,
    max: MAX_CACHED_SHEETS,
    hits: sheetCacheHits,
    misses: sheetCacheMisses,
    estBytes: sheetEstBytes,
  };
}

export function resetModularSpriteCacheCounters(): void {
  sheetCacheHits = 0;
  sheetCacheMisses = 0;
}

export function clearModularSpriteCache(): void {
  sheetCache.forEach((entry) => {
    entry.canvas.width = 0;
    entry.canvas.height = 0;
  });
  sheetCache.clear();
  sheetEstBytes = 0;
  lastSheetId = '';
  lastSheetEntry = null;
  useCounter = 0;
}

/**
 * Fast in-world draw helper sampling the LRU-cached sprite sheet atlas.
 */
export function drawModularEntity(
  ctx: CanvasRenderingContext2D,
  bp: CharacterBlueprint,
  x: number,
  y: number,
  screenAngle: number,
  state: ModularAnimState,
  animTime: number,
  flash = false,
  alpha = 1,
  scaleOverride = 1,
): void {
  const dirIndex = screenAngleToDirIndex(screenAngle);
  if (flash) {
    // Draw live crisp white hit-flash silhouette so flash feels razor sharp
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    const s = bp.heightScale * scaleOverride;
    ctx.scale(s, s);
    drawModularBlueprintAtOrigin(
      ctx,
      bp,
      dirIndex,
      state,
      (animTime * bp.bobFreq) % 1,
      true,
    );
    ctx.restore();
    return;
  }

  const sheet = buildCharacterSpriteSheet(bp);
  if (!sheet.canvas || sheet.canvas.width === 0) return;
  const {row, flipX} = resolveRowAndFlip(dirIndex);

  let col = 0;
  if (state === 'attack') {
    col = 5;
  } else if (state === 'walk') {
    const f = Math.floor(animTime * 5.2 * bp.bobFreq) % 3;
    col = 2 + f;
  } else {
    col = Math.floor(animTime * 1.8 * bp.bobFreq) % 2;
  }

  const drawScale = sheet.baseDrawScale * scaleOverride;
  const dw = sheet.cellW * drawScale;
  const dh = sheet.cellH * drawScale;
  const dx = -sheet.pivotX * drawScale;
  const dy = -sheet.pivotY * drawScale;

  const prevA = alpha !== 1 ? ctx.globalAlpha : 1;
  if (alpha !== 1) ctx.globalAlpha = alpha;
  if (!flipX) {
    ctx.drawImage(
      sheet.canvas,
      col * sheet.cellW,
      row * sheet.cellH,
      sheet.cellW,
      sheet.cellH,
      x + dx,
      y + dy,
      dw,
      dh,
    );
  } else {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(-1, 1);
    ctx.drawImage(
      sheet.canvas,
      col * sheet.cellW,
      row * sheet.cellH,
      sheet.cellW,
      sheet.cellH,
      dx,
      dy,
      dw,
      dh,
    );
    ctx.restore();
  }
  if (alpha !== 1) ctx.globalAlpha = prevA;
}

/**
 * Crisp high-res animated Canvas preview renderer for the Roster / Codex UI & inspector.
 */
export function drawModularCharacterPreview(
  ctx: CanvasRenderingContext2D,
  bp: CharacterBlueprint,
  w: number,
  h: number,
  dirIndex: number,
  animState: ModularAnimState,
  time: number,
): void {
  ctx.clearRect(0, 0, w, h);

  // Subtle dark isometric pedestal diamond
  const cx = w * 0.5;
  const footY = h * 0.84;
  const radX = Math.max(12, Math.min(w * 0.34, 48));
  const radY = Math.max(6, radX * 0.42);

  // Rarity / accent radial pedestal glow
  const glow = ctx.createRadialGradient(cx, footY - h * 0.25, 4, cx, footY - h * 0.25, Math.max(20, h * 0.55));
  glow.addColorStop(0, `${bp.accentColor}44`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Isometric diamond platform base
  ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
  ctx.strokeStyle = bp.accentColor;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx, footY - radY);
  ctx.lineTo(cx + radX, footY);
  ctx.lineTo(cx, footY + radY);
  ctx.lineTo(cx - radX, footY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Soft contact shadow
  ctx.fillStyle = 'rgba(4, 7, 16, 0.65)';
  ctx.beginPath();
  ctx.ellipse(cx, footY, radX * 0.52, radY * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Auto-scale nicely so bosses and survivors both frame crisply!
  const targetHeightPx = h * 0.68;
  const rawScale = targetHeightPx / 62;
  const scale = rawScale * (bp.category === 'boss' ? 0.94 : 1.0);
  const phase = (time * (animState === 'walk' ? 1.1 : animState === 'attack' ? 1.6 : 0.45) * bp.bobFreq) % 1;

  ctx.save();
  ctx.translate(cx, footY);
  ctx.scale(scale, scale);
  drawModularBlueprintAtOrigin(ctx, bp, dirIndex, animState, phase, false);
  ctx.restore();
}
