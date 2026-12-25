import { TestBed } from '@angular/core/testing';
import { createStore } from '@xstate/store';
import { createActor, createMachine } from 'xstate';
import { fromActor } from './from-actor';

describe('fromActor', () => {
  it('follows a machine actor', () => {
    const actor = createActor(createMachine({ initial: 'a', states: { a: { on: { GO: 'b' } }, b: {} } })).start();
    const value = TestBed.runInInjectionContext(() => fromActor(actor, (s) => s.value));
    expect(value()).toBe('a');
    actor.send({ type: 'GO' });
    expect(value()).toBe('b');
  });

  it('follows a store and unsubscribes on destroy', () => {
    const store = createStore({ context: { n: 0 }, on: { inc: (ctx) => ({ n: ctx.n + 1 }) } });
    const value = TestBed.runInInjectionContext(() => fromActor(store, (s) => s.context.n));
    store.trigger.inc();
    expect(value()).toBe(1);
    TestBed.resetTestingModule();
    store.trigger.inc();
    expect(value()).toBe(1);
  });
});
