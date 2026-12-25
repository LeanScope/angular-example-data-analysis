import { createStore } from '@xstate/store';
import type { Finding } from '../../shared/finding/finding.types';
import { readScoped, writeScoped } from '../../shared/state/scoped-storage';
import { compact, findSpot, updateRect, type Placed, type Rect } from '../board/layout';

// The dashboard: pinned findings as tiles on a 12-column grid, with Marlene's own wording for the
// key finding and recommendation. Saved in localStorage per project (scope); versions are named
// snapshots, also per project.

export interface Tile extends Placed {
  answerId: string;
  question: string;
  finding: Finding;
  /** Edited by the user; falls back to the finding's own text. */
  takeaway: string;
  recommendation: string;
  /** One of the result blocks (Ergebnisblöcke), free text. */
  block: string;
}

export interface BoardContext {
  title: string;
  tiles: Tile[];
}

export interface BoardVersion {
  id: string;
  name: string;
  version: number;
  savedAt: number;
  board: BoardContext;
}

const STORAGE = 'analyse.board.v1';
const VERSIONS = 'analyse.board.versions.v1';

const empty = (): BoardContext => ({ title: 'Erkenntnisse aus der Befragung', tiles: [] });

/** The saved board of a project; an empty one without a scope. */
export function loadBoard(scope: string | null): BoardContext {
  if (!scope) return empty();
  try {
    const raw = readScoped(STORAGE, scope);
    const parsed = raw ? (JSON.parse(raw) as BoardContext) : null;
    return parsed && Array.isArray(parsed.tiles) ? parsed : empty();
  } catch {
    return empty();
  }
}

/** Saves to the project `scope`; without one, the board lives for this visit only. */
export function createBoardStore(initial: BoardContext = empty(), initialScope: string | null = null) {
  let scope = initialScope;
  const store = createStore({
    context: initial,
    on: {
      pin: (ctx, e: { answerId: string; question: string; finding: Finding }) => {
        if (ctx.tiles.some((t) => t.answerId === e.answerId)) return ctx;
        const size = { w: 6, h: 7 };
        const rect = findSpot(ctx.tiles, size.w, size.h);
        const tile: Tile = {
          id: `tile-${e.answerId}`,
          ...rect,
          answerId: e.answerId,
          question: e.question,
          finding: e.finding,
          takeaway: e.finding.takeaway,
          recommendation: e.finding.recommendation ?? '',
          block: '',
        };
        return { ...ctx, tiles: [...ctx.tiles, tile] };
      },
      unpin: (ctx, e: { answerId: string }) => ({
        ...ctx,
        tiles: compact(ctx.tiles.filter((t) => t.answerId !== e.answerId)),
      }),
      place: (ctx, e: { id: string; rect: Partial<Rect> }) => ({ ...ctx, tiles: updateRect(ctx.tiles, e.id, e.rect) }),
      edit: (ctx, e: { id: string; patch: Partial<Pick<Tile, 'takeaway' | 'recommendation' | 'block'>> }) => ({
        ...ctx,
        tiles: ctx.tiles.map((t) => (t.id === e.id ? { ...t, ...e.patch } : t)),
      }),
      rename: (ctx, e: { title: string }) => ({ ...ctx, title: e.title }),
      restore: (_ctx, e: { board: BoardContext }) => ({ ...e.board, tiles: compact(e.board.tiles) }),
      clear: () => empty(),
      switchScope: (_ctx, e: { board: BoardContext }) => e.board,
    },
  });
  store.subscribe((s) => {
    if (scope) writeScoped(STORAGE, scope, JSON.stringify(s.context));
  });
  return Object.assign(store, {
    /** Shows the board of another project (or an empty one without a scope). */
    setScope(next: string | null): void {
      if (next === scope) return;
      scope = next;
      store.trigger.switchScope({ board: loadBoard(next) });
    },
  });
}

export type BoardStore = ReturnType<typeof createBoardStore>;

export function listVersions(scope: string): BoardVersion[] {
  try {
    return JSON.parse(readScoped(VERSIONS, scope) ?? '[]') as BoardVersion[];
  } catch {
    return [];
  }
}

/** Saves the board as the next version (v1, v2, …) and returns it. */
export function saveVersion(board: BoardContext, name: string, scope: string): BoardVersion {
  const versions = listVersions(scope);
  const version: BoardVersion = {
    id: `v-${Date.now()}`,
    name: name.trim() || board.title,
    version: versions.reduce((max, v) => Math.max(max, v.version), 0) + 1,
    savedAt: Date.now(),
    board: structuredClone(board),
  };
  writeScoped(VERSIONS, scope, JSON.stringify([version, ...versions].slice(0, 30)));
  return version;
}

/** A version as a JSON file to share. */
export function exportJson(version: Pick<BoardVersion, 'name' | 'version' | 'savedAt' | 'board'>): Blob {
  return new Blob([JSON.stringify({ format: 'analyse-board', ...version }, null, 2)], { type: 'application/json' });
}

/** Reads a shared JSON file. Throws on files that aren't a board. */
export function importJson(text: string): BoardContext {
  const data = JSON.parse(text) as { format?: string; board?: BoardContext };
  if (data.format !== 'analyse-board' || !data.board || !Array.isArray(data.board.tiles)) {
    throw new Error('Diese Datei ist kein gespeichertes Dashboard.');
  }
  return data.board;
}
