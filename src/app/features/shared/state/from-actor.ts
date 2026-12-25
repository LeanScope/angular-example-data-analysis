import { DestroyRef, inject, signal, type Signal } from '@angular/core';

/** Anything with XState's observable shape: actors, machines' actors and @xstate/store stores. */
export interface Subscribable<T> {
  getSnapshot(): T;
  subscribe(observer: (snapshot: T) => void): { unsubscribe(): void };
}

/**
 * An Angular signal of an actor's or store's snapshot, optionally narrowed by `select`.
 * Our own small adapter instead of @xstate/store-angular (which peers on Angular 19).
 * Call it in an injection context; it unsubscribes when that context is destroyed.
 */
export function fromActor<T, R = T>(
  actor: Subscribable<T>,
  select: (snapshot: T) => R = (s) => s as unknown as R,
  equal: (a: R, b: R) => boolean = Object.is,
): Signal<R> {
  const value = signal(select(actor.getSnapshot()), { equal });
  const sub = actor.subscribe((snapshot) => value.set(select(snapshot)));
  inject(DestroyRef).onDestroy(() => sub.unsubscribe());
  return value.asReadonly();
}
