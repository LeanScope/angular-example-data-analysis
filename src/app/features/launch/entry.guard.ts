import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import { LEANSCOPE_CONFIG, LeanScopeLaunch, authGuard } from '@leanscope/app-kit-angular';

/**
 * The start page `/`. It shows the session when there is one to show without picking an app:
 * - an app address (`?repo=…&app=…`): that app resource's session,
 * - a session LeanScope opened the app for (`?sessionToken=`),
 * - a build-time choreo or repository (LEANSCOPE_CHOREO_SCENARIO_GUID, LEANSCOPE_REPOSITORY_ID:
 *   local development, or a deployment for one repository).
 *
 * Otherwise (a deployed app opened directly) it goes to `/?variant=token`, where the token of a
 * running session opens it. Apps are normally opened from LeanScope; the list of all apps the user
 * reaches (`/apps`) is no page of one app, so nothing leads there.
 */
export const entryGuard: CanActivateFn = (route, state) => {
  const launch = inject(LeanScopeLaunch);
  // The address may have changed inside the app (e.g. a tile on `/apps`): a token for another
  // app is forgotten then.
  launch.locate(new URL(state.url, 'http://app.local').search);
  const direct =
    !!launch.address() ||
    !!launch.sessionToken() ||
    !!route.queryParamMap.get('sessionToken')?.trim() ||
    builtFor(inject(LEANSCOPE_CONFIG));
  return direct ? authGuard(route, state) : inject(Router).createUrlTree(['/'], { queryParams: { variant: 'token' } });
};

function builtFor(config: { choreoScenarioGuid?: string; repositoryId?: string }): boolean {
  return !!config.choreoScenarioGuid?.trim() || !!config.repositoryId?.trim();
}
