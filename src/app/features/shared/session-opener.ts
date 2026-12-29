import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import {
  AppLauncher,
  LeanScopeAuthService,
  LeanScopeLaunch,
  LeanScopeSessionService,
} from '@leanscope/app-kit-angular';

/**
 * Opens the session the app shows, whichever way the app was opened:
 * - a host application (or LeanScope) spawned the session and handed over `?sessionToken=…`:
 *   the app attaches to it and opens its start gate (opening the page is the user's "start");
 * - an app address (`?repo=…&app=…`): the signed-in user launches that app resource's session;
 * - neither (local development): a session of the choreo in `.env`.
 */
@Injectable({ providedIn: 'root' })
export class SessionOpener {
  private readonly session = inject(LeanScopeSessionService);
  private readonly launch = inject(LeanScopeLaunch);
  private readonly launcher = inject(AppLauncher);
  private readonly auth = inject(LeanScopeAuthService);
  private readonly router = inject(Router);

  async open(): Promise<void> {
    await this.launch.ready();
    const token = this.launch.sessionToken();
    if (token) {
      if (await this.session.attach(token)) await this.session.begin();
    } else if (this.launch.address()) {
      if (this.auth.signedIn()) await this.launcher.open();
      // Nobody is signed in, or the login ran out on the way.
      if (!this.auth.signedIn()) void this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
    } else {
      await this.session.start();
    }
  }
}
