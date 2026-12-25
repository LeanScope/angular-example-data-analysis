import type { Finding } from '../../shared/finding/finding.types';
import { createBoardStore, exportJson, importJson, listVersions, saveVersion } from './board.store';

const finding = { title: 'T', takeaway: 'K', recommendation: 'R' } as Finding;

describe('board store', () => {
  beforeEach(() => localStorage.clear());

  it('pins once, places side by side and saves to the project key', () => {
    const store = createBoardStore({ title: 'B', tiles: [] }, 'p1');
    store.trigger.pin({ answerId: 'a', question: 'q', finding });
    store.trigger.pin({ answerId: 'a', question: 'q', finding });
    store.trigger.pin({ answerId: 'b', question: 'q', finding });
    const tiles = store.getSnapshot().context.tiles;
    expect(tiles.map((t) => [t.answerId, t.x, t.y])).toEqual([
      ['a', 0, 0],
      ['b', 6, 0],
    ]);
    expect(tiles[0]).toMatchObject({ takeaway: 'K', recommendation: 'R' });
    expect(JSON.parse(localStorage.getItem('analyse.board.v1:p1')!).tiles).toHaveLength(2);
  });

  it('edits and unpins with compaction', () => {
    const store = createBoardStore({ title: 'B', tiles: [] });
    store.trigger.pin({ answerId: 'a', question: 'q', finding });
    store.trigger.pin({ answerId: 'b', question: 'q', finding });
    store.trigger.pin({ answerId: 'c', question: 'q', finding });
    store.trigger.edit({ id: 'tile-c', patch: { takeaway: 'Neu' } });
    store.trigger.unpin({ answerId: 'a' });
    const tiles = store.getSnapshot().context.tiles;
    expect(tiles.find((t) => t.answerId === 'c')).toMatchObject({ takeaway: 'Neu', y: 0 });
  });

  it('keeps one board per project and saves nothing without a project', () => {
    const store = createBoardStore();
    store.trigger.pin({ answerId: 'x', question: 'q', finding });
    expect(localStorage.length).toBe(0);

    store.setScope('a');
    expect(store.getSnapshot().context.tiles).toEqual([]);
    store.trigger.pin({ answerId: 'a1', question: 'q', finding });
    store.setScope('b');
    expect(store.getSnapshot().context.tiles).toEqual([]);
    store.trigger.pin({ answerId: 'b1', question: 'q', finding });
    store.setScope('a');
    expect(store.getSnapshot().context.tiles.map((t) => t.answerId)).toEqual(['a1']);
    store.setScope('b');
    expect(store.getSnapshot().context.tiles.map((t) => t.answerId)).toEqual(['b1']);
  });

  it('moves the board saved before projects existed to the first project', () => {
    localStorage.setItem('analyse.board.v1', JSON.stringify({ title: 'Alt', tiles: [{ answerId: 'old' }] }));
    const store = createBoardStore();
    store.setScope('a');
    expect(store.getSnapshot().context.title).toBe('Alt');
    expect(localStorage.getItem('analyse.board.v1')).toBeNull();
    store.setScope('b');
    expect(store.getSnapshot().context.tiles).toEqual([]);
  });

  it('numbers versions per project and round-trips JSON', async () => {
    const board = { title: 'B', tiles: [] };
    expect(saveVersion(board, 'Erste', 'a').version).toBe(1);
    expect(saveVersion(board, '', 'a').version).toBe(2);
    expect(saveVersion(board, 'Andere', 'b').version).toBe(1);
    expect(listVersions('a').map((v) => v.name)).toEqual(['B', 'Erste']);
    expect(listVersions('b').map((v) => v.name)).toEqual(['Andere']);
    const text = await exportJson(listVersions('a')[0]).text();
    expect(importJson(text)).toEqual(board);
    expect(() => importJson('{"a":1}')).toThrow();
  });
});
