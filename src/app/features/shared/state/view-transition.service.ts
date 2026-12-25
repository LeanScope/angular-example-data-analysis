import { DOCUMENT } from '@angular/common';
import { Injectable, Injector, afterNextRender, inject } from '@angular/core';

/**
 * Runs a state change inside `document.startViewTransition()`, so the DOM before and after
 * morphs. Elements with the same `view-transition-name` (e.g. `finding-<id>`) animate from their
 * old to their new place. Without support, or with reduced motion, the change just happens.
 */
@Injectable({ providedIn: 'root' })
export class ViewTransitionService {
  private readonly doc = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private running: Promise<void> = Promise.resolve();

  get enabled(): boolean {
    const reduced = this.doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    return typeof this.doc.startViewTransition === 'function' && !reduced;
  }

  /** Applies `update` (e.g. `actor.send(event)`) and resolves when the transition is done. */
  run(update: () => void): Promise<void> {
    if (!this.enabled) {
      update();
      return Promise.resolve();
    }
    // One transition at a time: a new one would skip the running one.
    this.running = this.running.then(
      () =>
        this.doc.startViewTransition(async () => {
          update();
          await this.nextRender();
        }).finished,
    );
    return this.running;
  }

  private nextRender(): Promise<void> {
    return new Promise((resolve) => afterNextRender(() => resolve(), { injector: this.injector }));
  }
}
