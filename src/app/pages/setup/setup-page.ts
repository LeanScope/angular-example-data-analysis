import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LEANSCOPE_CONFIG, missingConfig } from '@leanscope/app-kit-angular';
import { BrandService, DsButton } from '@leanscope/app-kit-angular/design-system';

/**
 * Setup page: lists what is missing in the configuration, and links to `/connect`, where the token
 * of a session started elsewhere opens the app without a host.
 */
@Component({
  selector: 'app-setup-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, DsButton],
  template: `
    <main class="setup">
      <img class="logo" [src]="brand().wordmark ?? brand().logo" [alt]="brand().name" />
      <h1>{{ brand().name }}</h1>
      @if (!agentServerUrl) {
        <p class="error" role="alert">
          Es fehlt <code>agentServerUrl</code> in <code>src/environments/environment.ts</code>.
        </p>
      } @else {
        @if (missing.length === 0) {
          <p>Die Konfiguration ist vollständig.</p>
          <a ds-button routerLink="/">Zur Analyse</a>
        } @else {
          <p>Für eine eigene Sitzung (ohne Host-Anwendung) fehlt noch:</p>
          <ul>
            @for (item of missing; track item) {
              <li>{{ item }}</li>
            }
          </ul>
        }
        <p>Eine Host-Anwendung oder LeanScope öffnet diese App mit einer laufenden Session.</p>
        <p><a routerLink="/" [queryParams]="{ variant: 'token' }">Mit laufender Session verbinden</a></p>
      }
      <p class="links"><a routerLink="/session">Debug-Ansicht der Sitzung</a></p>
    </main>
  `,
  styles: `
    .setup {
      display: grid;
      justify-items: start;
      gap: var(--space-3);
      max-width: 36rem;
      margin: 12vh auto;
      padding: var(--space-6);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      background: var(--color-surface);
      box-shadow: var(--elevation-2);
      color: var(--color-accent);
    }
    h1 {
      margin: 0;
      color: var(--color-text);
      font-size: var(--text-xl);
    }
    .logo {
      width: 12rem;
      height: auto;
    }
    ul {
      margin: 0;
      padding-left: var(--space-4);
      color: var(--color-text);
    }
    p {
      margin: 0;
      color: var(--color-text);
    }
    .error {
      color: var(--color-danger);
    }
    .links {
      color: var(--color-muted);
      font-size: var(--text-sm);
    }
  `,
})
export class SetupPage {
  private readonly config = inject(LEANSCOPE_CONFIG);
  protected readonly brand = inject(BrandService).brand;
  protected readonly agentServerUrl = this.config.agentServerUrl.trim();
  protected readonly missing = missingConfig(this.config);
}
