import { compact, findSpot, updateRect, type Placed } from './layout';

const t = (id: string, x: number, y: number, w = 6, h = 4): Placed => ({ id, x, y, w, h });
const noOverlap = (tiles: Placed[]) =>
  tiles.every((a, i) => tiles.every((b, j) => i === j || a.x >= b.x + b.w || b.x >= a.x + a.w || a.y >= b.y + b.h || b.y >= a.y + a.h));

describe('board layout', () => {
  it('finds the first free spot', () => {
    expect(findSpot([t('a', 0, 0)], 6, 4)).toEqual({ x: 6, y: 0, w: 6, h: 4 });
    expect(findSpot([t('a', 0, 0), t('b', 6, 0)], 6, 4)).toEqual({ x: 0, y: 4, w: 6, h: 4 });
  });

  it('floats tiles up into gaps', () => {
    expect(compact([t('a', 0, 9)])).toEqual([t('a', 0, 0)]);
  });

  it('keeps the moved tile in place and pushes the others away', () => {
    const tiles = updateRect([t('a', 0, 0), t('b', 6, 0)], 'b', { x: 0, y: 0 });
    expect(tiles.find((x) => x.id === 'b')).toMatchObject({ x: 0, y: 0 });
    expect(tiles.find((x) => x.id === 'a')).toMatchObject({ x: 0, y: 4 });
    expect(noOverlap(tiles)).toBe(true);
  });

  it('clamps sizes to the grid', () => {
    const [a] = updateRect([t('a', 0, 0)], 'a', { w: 40, h: 1, x: 5 });
    expect(a).toMatchObject({ w: 12, h: 3, x: 0 });
  });
});
