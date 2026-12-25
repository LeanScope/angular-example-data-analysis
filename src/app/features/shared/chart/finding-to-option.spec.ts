import type { Finding, FindingChart } from '../finding/finding.types';
import { findingToOption, formatValue } from './finding-to-option';

const make = (chart: Partial<FindingChart> | null): Finding => ({
  v: 1,
  title: 't',
  takeaway: 'k',
  recommendation: null,
  chart: chart && {
    kind: 'bar',
    unit: 'percent',
    x: { variable: 'x', label: 'X', categories: ['A', 'B'] },
    series: [{ name: 's', values: [10, 20] }],
    ...chart,
  },
  table: null,
  population: { description: '', n: null, filters: [] },
  variables: [],
  source: { tables: [], columns: [], query: '' },
  weight: { column: null, mean: null, note: '' },
});

const series = (o: Record<string, unknown> | null) => (o?.['series'] as Record<string, unknown>[]) ?? [];

describe('findingToOption', () => {
  it('returns null without a chart', () => {
    expect(findingToOption(make(null))).toBeNull();
  });

  it('builds bars without setting colours', () => {
    const option = findingToOption(make({}));
    expect(series(option)[0]['type']).toBe('bar');
    expect(JSON.stringify(option)).not.toMatch(/#[0-9a-f]{3,6}|rgb\(/i);
  });

  it('stacks to 100 for stackedBar100', () => {
    const option = findingToOption(
      make({ kind: 'stackedBar100', series: [{ name: 'a', values: [40, 50] }, { name: 'b', values: [60, 50] }] }),
    );
    expect(series(option).every((s) => s['stack'] === 'total')).toBe(true);
    expect((option?.['yAxis'] as Record<string, unknown>)['max']).toBe(100);
  });

  it('turns long labels into horizontal bars', () => {
    const option = findingToOption(make({ x: { variable: 'x', label: 'X', categories: ['Klassisches Fernsehen', 'B'] } }));
    expect((option?.['yAxis'] as Record<string, unknown>)['type']).toBe('category');
  });

  it('maps pie and heatmap data', () => {
    expect(series(findingToOption(make({ kind: 'pie' })))[0]['data']).toEqual([
      { name: 'A', value: 10 },
      { name: 'B', value: 20 },
    ]);
    expect(series(findingToOption(make({ kind: 'heatmap' })))[0]['data']).toEqual([
      [0, 0, 10],
      [1, 0, 20],
    ]);
  });

  it('formats German numbers', () => {
    expect(formatValue(41.25, 'percent')).toBe('41,3 %');
    expect(formatValue(1997, 'count')).toBe('1.997');
  });
});
