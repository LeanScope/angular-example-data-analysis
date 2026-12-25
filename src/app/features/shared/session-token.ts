import { Injectable, computed, inject } from '@angular/core';
import { LeanScopeLaunch, LeanScopeSessionService, SESSION_TOKEN_PARAM } from '@leanscope/app-kit-angular';

/**
 * The token of the session this tab shows: the session the app follows, else the one it was opened
 * for (a host or LeanScope hands it over with `?sessionToken=…`, known before the app attaches).
 * Empty when there is none. Saved dashboards, segments and the data server are keyed by it.
 */
@Injectable({ providedIn: 'root' })
export class SessionToken {
  private readonly session = inject(LeanScopeSessionService);
  private readonly launch = inject(LeanScopeLaunch);

  readonly token = computed(() => this.session.session()?.sessionToken || this.launch.sessionToken() || '');
}

/** The token itself, or the `sessionToken` query parameter of a pasted session URL. */
export function tokenFromInput(input: string): string {
  const value = input.trim();
  try {
    return new URL(value).searchParams.get(SESSION_TOKEN_PARAM)?.trim() || '';
  } catch {
    return value;
  }
}
