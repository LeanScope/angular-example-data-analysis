import { createStore } from '@xstate/store';
import { readScoped, writeScoped } from '../../shared/state/scoped-storage';

// The lens: named segments (saved filter combinations) Marlene compares findings across.
// Filters are stored by dimension id and category codes, so they survive a reload and stay
// independent of the catalog objects. Saved per project (scope), since dimensions differ per dataset.

export interface StoredFilter {
  dimensionId: string;
  codes: string[];
}

export interface Segment {
  id: string;
  name: string;
  filters: StoredFilter[];
}

export interface LensContext {
  segments: Segment[];
}

const STORAGE = 'analyse.segments.v1';

/** The saved segments of a project; none without a scope. */
export function loadLens(scope: string | null): LensContext {
  if (!scope) return { segments: [] };
  try {
    const parsed = JSON.parse(readScoped(STORAGE, scope) ?? 'null') as LensContext | null;
    return parsed && Array.isArray(parsed.segments) ? parsed : { segments: [] };
  } catch {
    return { segments: [] };
  }
}

/** Saves to the project `scope`; without one, segments live for this visit only. */
export function createLensStore(initial: LensContext = { segments: [] }, initialScope: string | null = null) {
  let scope = initialScope;
  const store = createStore({
    context: initial,
    on: {
      save: (ctx, e: { name: string; filters: StoredFilter[] }) => {
        const name = e.name.trim();
        if (!name || !e.filters.length) return ctx;
        const others = ctx.segments.filter((s) => s.name !== name);
        return { segments: [...others, { id: `seg-${Date.now()}-${others.length}`, name, filters: e.filters }] };
      },
      remove: (ctx, e: { id: string }) => ({ segments: ctx.segments.filter((s) => s.id !== e.id) }),
      switchScope: (_ctx, e: { lens: LensContext }) => e.lens,
    },
  });
  store.subscribe((s) => {
    if (scope) writeScoped(STORAGE, scope, JSON.stringify(s.context));
  });
  return Object.assign(store, {
    /** Shows the segments of another project (or none without a scope). */
    setScope(next: string | null): void {
      if (next === scope) return;
      scope = next;
      store.trigger.switchScope({ lens: loadLens(next) });
    },
  });
}
