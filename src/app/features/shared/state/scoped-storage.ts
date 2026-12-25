// localStorage per project: each key gets the project's scope appended (`analyse.board.v1:<scope>`).
// Data saved before keys had a scope (under the bare key) moves to the first project that reads it.

export function scopedKey(base: string, scope: string): string {
  return `${base}:${scope}`;
}

/** The stored text for this project, or null. Takes over data under the old unscoped key once. */
export function readScoped(base: string, scope: string, storage: Storage | undefined = globalThis.localStorage): string | null {
  try {
    const key = scopedKey(base, scope);
    const own = storage?.getItem(key) ?? null;
    if (own !== null || !storage) return own;
    const legacy = storage.getItem(base);
    if (legacy === null) return null;
    storage.setItem(key, legacy);
    storage.removeItem(base);
    return legacy;
  } catch {
    return null;
  }
}

export function writeScoped(base: string, scope: string, value: string, storage: Storage | undefined = globalThis.localStorage): void {
  try {
    storage?.setItem(scopedKey(base, scope), value);
  } catch {
    // storage full or blocked: the data still works for this visit
  }
}
