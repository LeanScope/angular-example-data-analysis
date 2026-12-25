import { Injectable, computed, effect, inject } from '@angular/core';
import { ProjectScopeService } from '../../shared/data/project-scope.service';
import { fromActor } from '../../shared/state/from-actor';
import { createLensStore } from './lens.store';

/** Saved segments of the current project, shared across the app run. */
@Injectable({ providedIn: 'root' })
export class LensService {
  private readonly project = inject(ProjectScopeService);

  readonly store = createLensStore();
  readonly segments = fromActor(this.store, (s) => s.context.segments);
  readonly count = computed(() => this.segments().length);

  constructor() {
    effect(() => this.store.setScope(this.project.scope()));
  }
}
