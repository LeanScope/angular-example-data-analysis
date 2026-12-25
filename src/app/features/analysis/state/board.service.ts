import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { ProjectScopeService } from '../../shared/data/project-scope.service';
import { fromActor } from '../../shared/state/from-actor';
import { createBoardStore, listVersions, saveVersion, type BoardVersion } from './board.store';

/** The dashboard of the current project, shared by the analysis screen and the report. */
@Injectable({ providedIn: 'root' })
export class BoardService {
  private readonly project = inject(ProjectScopeService);
  private readonly versionsChanged = signal(0);

  readonly store = createBoardStore();
  readonly board = fromActor(this.store, (s) => s.context);
  readonly tiles = computed(() => this.board().tiles);
  readonly pinnedIds = computed(() => new Set(this.tiles().map((t) => t.answerId)));
  /** Saved versions of this project's dashboard, newest first. */
  readonly versions = computed<BoardVersion[]>(() => {
    this.versionsChanged();
    const scope = this.project.scope();
    return scope ? listVersions(scope) : [];
  });

  constructor() {
    effect(() => this.store.setScope(this.project.scope()));
  }

  /** Waits until the project is known, so a change isn't saved for the wrong one. */
  async ready(): Promise<void> {
    this.store.setScope(await this.project.ready());
  }

  /** Saves the board as the next version; null while the project is unknown. */
  saveVersion(name: string): BoardVersion | null {
    const scope = this.project.scope();
    if (!scope) return null;
    const version = saveVersion(this.board(), name, scope);
    this.versionsChanged.update((n) => n + 1);
    return version;
  }
}
