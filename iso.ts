/**
 * 2:1 Diamond Isometric projection math for Dead Zone: The Forgotten City.
 * Single source of truth connecting tile world coordinates (wx, wy)
 * to screen isometric coordinates (sx, sy) and collision space.
 */

export const TILE_W = 104;
export const TILE_H = 52;
export const HALF_TW = TILE_W * 0.5;
export const HALF_TH = TILE_H * 0.5;

export interface IsoPoint {
  sx: number;
  sy: number;
}

export interface WorldPoint {
  wx: number;
  wy: number;
}

/** Convert continuous world tile coordinates (wx, wy) to isometric pixels (sx, sy). */
export function worldToIso(wx: number, wy: number): IsoPoint {
  return {
    sx: (wx - wy) * HALF_TW,
    sy: (wx + wy) * HALF_TH,
  };
}

/** Convert isometric pixel coordinates (sx, sy) back to world tile coordinates (wx, wy). */
export function isoToWorld(sx: number, sy: number): WorldPoint {
  return {
    wx: (sx / HALF_TW + sy / HALF_TH) * 0.5,
    wy: (sy / HALF_TH - sx / HALF_TW) * 0.5,
  };
}

/**
 * Convert screen-relative directional input (ix right, iy down) into
 * normalized world tile movement (wx, wy) so pressing Right moves visually right (+x, -y),
 * pressing Down moves visually down (+x, +y), and diagonals never move faster!
 */
export function screenInputToWorldDir(
  ix: number,
  iy: number,
): {wx: number; wy: number; mag: number} {
  const rawMag = Math.hypot(ix, iy);
  if (rawMag < 0.001) return {wx: 0, wy: 0, mag: 0};
  const clampedMag = Math.min(1, rawMag);
  const nx = ix / rawMag;
  const ny = iy / rawMag;
  // Exact 2:1 isometric screen-to-world basis:
  // right (+1, 0) -> (+1, -1) / sqrt(2)
  // down  (0, +1) -> (+1, +1) * (TILE_W / TILE_H) / sqrt(2)
  const wx = nx + ny * 2.0;
  const wy = -nx + ny * 2.0;
  const wLen = Math.hypot(wx, wy) || 1;
  return {
    wx: (wx / wLen) * clampedMag,
    wy: (wy / wLen) * clampedMag,
    mag: clampedMag,
  };
}

/** Convert a world vector (dwx, dwy) to isometric screen angle (radians). */
export function worldVecToScreenAngle(dwx: number, dwy: number): number {
  const sx = (dwx - dwy) * HALF_TW;
  const sy = (dwx + dwy) * HALF_TH;
  return Math.atan2(sy, sx);
}

/** Convert a screen pixel delta (dsx, dsy) to a normalized world tile unit vector. */
export function screenVecToWorldDir(
  dsx: number,
  dsy: number,
): {wx: number; wy: number} {
  const p = isoToWorld(dsx, dsy);
  const len = Math.hypot(p.wx, p.wy) || 1;
  return {wx: p.wx / len, wy: p.wy / len};
}

/** Painter's algorithm depth key (with slight layer bias). */
export function isoDepth(wx: number, wy: number, bias = 0): number {
  return wx + wy + bias;
}

/** Compute adaptive zoom factor combining responsive framing with user-chosen zoom (0.55x - 1.45x). */
export function getViewportZoom(
  canvasW: number,
  canvasH: number,
  userZoom = 0.82,
): number {
  const clampedUser = Math.max(0.55, Math.min(1.45, Number.isFinite(userZoom) ? userZoom : 0.82));
  const minDim = Math.min(canvasW, canvasH);
  const responsiveScale = minDim <= 420 ? 0.82 : minDim <= 560 ? 0.91 : 1.0;
  return Math.max(0.45, Math.min(1.55, clampedUser * responsiveScale));
}

/**
 * Circle vs AABB collision resolution in continuous world tile space.
 * Returns pushed-out center with smooth wall sliding.
 */
export function resolveCircleAABB(
  cx: number,
  cy: number,
  r: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
): {wx: number; wy: number; hit: boolean} {
  const nearestX = Math.max(rx, Math.min(cx, rx + rw));
  const nearestY = Math.max(ry, Math.min(cy, ry + rh));
  const dx = cx - nearestX;
  const dy = cy - nearestY;
  const distSq = dx * dx + dy * dy;

  if (distSq >= r * r) {
    return {wx: cx, wy: cy, hit: false};
  }

  if (distSq > 0.00001) {
    const dist = Math.sqrt(distSq);
    const push = r - dist;
    return {
      wx: cx + (dx / dist) * push,
      wy: cy + (dy / dist) * push,
      hit: true,
    };
  }

  const left = cx - rx;
  const right = rx + rw - cx;
  const top = cy - ry;
  const bottom = ry + rh - cy;
  const minEdge = Math.min(left, right, top, bottom);
  if (minEdge === left) return {wx: rx - r, wy: cy, hit: true};
  if (minEdge === right) return {wx: rx + rw + r, wy: cy, hit: true};
  if (minEdge === top) return {wx: cx, wy: ry - r, hit: true};
  return {wx: cx, wy: ry + rh + r, hit: true};
}

/**
 * Zero-allocation in-place Circle vs AABB collision resolution.
 * Mutates `entity.wx` and `entity.wy` directly with smooth wall sliding.
 */
export function resolveCircleAABBInPlace(
  entity: {wx: number; wy: number},
  r: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
): boolean {
  const cx = entity.wx;
  const cy = entity.wy;
  const maxX = rx + rw;
  const maxY = ry + rh;
  const nearestX = cx < rx ? rx : cx > maxX ? maxX : cx;
  const nearestY = cy < ry ? ry : cy > maxY ? maxY : cy;
  const dx = cx - nearestX;
  const dy = cy - nearestY;
  const distSq = dx * dx + dy * dy;

  if (distSq >= r * r) {
    return false;
  }

  if (distSq > 0.00001) {
    const dist = Math.sqrt(distSq);
    const push = (r - dist) / dist;
    entity.wx = cx + dx * push;
    entity.wy = cy + dy * push;
    return true;
  }

  const left = cx - rx;
  const right = maxX - cx;
  const top = cy - ry;
  const bottom = maxY - cy;
  const minEdge = Math.min(left, right, top, bottom);
  if (minEdge === left) entity.wx = rx - r;
  else if (minEdge === right) entity.wx = maxX + r;
  else if (minEdge === top) entity.wy = ry - r;
  else entity.wy = maxY + r;
  return true;
}

/** Compute conservative world-tile bounds covering an isometric screen camera rect. */
export function getVisibleTileBounds(
  camIsoX: number,
  camIsoY: number,
  viewW: number,
  viewH: number,
  mapCols: number,
  mapRows: number,
  padTiles = 3,
): {minX: number; maxX: number; minY: number; maxY: number} {
  const c0 = isoToWorld(camIsoX, camIsoY);
  const c1 = isoToWorld(camIsoX + viewW, camIsoY);
  const c2 = isoToWorld(camIsoX, camIsoY + viewH);
  const c3 = isoToWorld(camIsoX + viewW, camIsoY + viewH);
  const minX = Math.max(0, Math.floor(Math.min(c0.wx, c1.wx, c2.wx, c3.wx)) - padTiles);
  const maxX = Math.min(mapCols - 1, Math.ceil(Math.max(c0.wx, c1.wx, c2.wx, c3.wx)) + padTiles);
  const minY = Math.max(0, Math.floor(Math.min(c0.wy, c1.wy, c2.wy, c3.wy)) - padTiles);
  const maxY = Math.min(mapRows - 1, Math.ceil(Math.max(c0.wy, c1.wy, c2.wy, c3.wy)) + padTiles);
  return {minX, maxX, minY, maxY};
}
