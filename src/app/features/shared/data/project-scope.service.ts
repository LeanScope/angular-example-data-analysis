import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import { SessionToken } from '../session-token';
import { DataMcpClient } from './data-mcp.client';

/**
 * Which project the session belongs to, so saved dashboards and segments stay per project.
 * The key is the data server's table name: the host sets it once per project
 * (`<customer>_<project>`). Null while it is unknown (no token yet, still loading, or the data
 * server didn't answer).
 */
@Injectable({ providedIn: 'root' })
export class ProjectScopeService {
  private readonly mcp = inject(DataMcpClient);
  private readonly tokenStore = inject(SessionToken);
  private readonly _scope = signal<string | null>(null);
  private pending?: { token: string; done: Promise<string | null> };

  readonly scope = this._scope.asReadonly();

  constructor() {
    effect(() => {
      const token = this.tokenStore.token();
      untracked(() => void this.resolve(token));
    });
  }

  /** The scope of the current session; asks the data server again after a failure. */
  ready(): Promise<string | null> {
    return this.resolve(this.tokenStore.token());
  }

  private resolve(token: string): Promise<string | null> {
    if (this.pending?.token === token) return this.pending.done;
    this._scope.set(null);
    if (!token) {
      this.pending = undefined;
      return Promise.resolve(null);
    }
    const done: Promise<string | null> = this.mcp.getTableName().then(
      (name) => {
        if (this.pending?.done !== done) return null; // the token changed meanwhile
        this._scope.set(name);
        return name;
      },
      () => {
        if (this.pending?.done === done) this.pending = undefined;
        return null;
      },
    );
    this.pending = { token, done };
    return done;
  }
}
