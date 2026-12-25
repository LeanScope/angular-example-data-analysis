import { createLensStore } from './lens.store';

describe('lens store', () => {
  beforeEach(() => localStorage.clear());

  it('saves named segments, replaces same names, ignores empty ones', () => {
    const store = createLensStore({ segments: [] }, 'p1');
    store.trigger.save({ name: 'Junge Streamer', filters: [{ dimensionId: 'A1_1', codes: ['16-29'] }] });
    store.trigger.save({ name: 'Junge Streamer', filters: [{ dimensionId: 'A1_1', codes: ['30-39'] }] });
    store.trigger.save({ name: 'Leer', filters: [] });
    const { segments } = store.getSnapshot().context;
    expect(segments).toHaveLength(1);
    expect(segments[0].filters[0].codes).toEqual(['30-39']);
    expect(JSON.parse(localStorage.getItem('analyse.segments.v1:p1')!).segments).toHaveLength(1);
    store.trigger.remove({ id: segments[0].id });
    expect(store.getSnapshot().context.segments).toEqual([]);
  });

  it('keeps segments per project and takes over the old ones once', () => {
    localStorage.setItem('analyse.segments.v1', JSON.stringify({ segments: [{ id: 's', name: 'Alt', filters: [] }] }));
    const store = createLensStore();
    store.setScope('a');
    expect(store.getSnapshot().context.segments.map((s) => s.name)).toEqual(['Alt']);
    store.setScope('b');
    expect(store.getSnapshot().context.segments).toEqual([]);
    store.trigger.save({ name: 'Neu', filters: [{ dimensionId: 'S1', codes: ['1'] }] });
    store.setScope('a');
    expect(store.getSnapshot().context.segments.map((s) => s.name)).toEqual(['Alt']);
  });
});
