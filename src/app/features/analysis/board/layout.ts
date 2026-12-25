// Board layout: a 12-column grid of tiles, kept free of overlaps by vertical compaction
// (tiles float up as far as they can). Pure functions, so they're easy to test and animate.

export const COLUMNS = 12;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Placed extends Rect {
  id: string;
}

const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

export function clampRect(r: Rect): Rect {
  const w = Math.max(3, Math.min(COLUMNS, Math.round(r.w)));
  const h = Math.max(3, Math.min(12, Math.round(r.h)));
  return { w, h, x: Math.max(0, Math.min(COLUMNS - w, Math.round(r.x))), y: Math.max(0, Math.round(r.y)) };
}

/** The first free spot (top-left first) for a tile of w×h. */
export function findSpot<T extends Placed>(tiles: T[], w: number, h: number): Rect {
  for (let y = 0; ; y++) {
    for (let x = 0; x + w <= COLUMNS; x++) {
      const rect = { x, y, w, h };
      if (!tiles.some((t) => overlaps(t, rect))) return rect;
    }
  }
}

/**
 * Removes overlaps and gaps. `pinned` (the tile being moved or resized) keeps its place;
 * every other tile, top to bottom, takes the highest free row in its column span.
 */
export function compact<T extends Placed>(tiles: T[], pinned?: string): T[] {
  const fixed = tiles.filter((t) => t.id === pinned);
  const rest = tiles.filter((t) => t.id !== pinned).sort((a, b) => a.y - b.y || a.x - b.x);
  const placed: T[] = [...fixed];
  for (const tile of rest) {
    let rect: Rect = { ...tile, y: 0 };
    while (placed.some((p) => overlaps(p, rect))) rect = { ...rect, y: rect.y + 1 };
    placed.push({ ...tile, ...rect });
  }
  // Keep the input order, so tiles don't swap places in the DOM.
  return tiles.map((t) => placed.find((p) => p.id === t.id)!);
}

/** Moves or resizes one tile and compacts the rest around it. */
export function updateRect<T extends Placed>(tiles: T[], id: string, rect: Partial<Rect>): T[] {
  return compact(
    tiles.map((t) => (t.id === id ? { ...t, ...clampRect({ ...t, ...rect }) } : t)),
    id,
  );
}

/** Rows the board needs. */
export const boardRows = (tiles: Rect[]) => tiles.reduce((max, t) => Math.max(max, t.y + t.h), 0);
