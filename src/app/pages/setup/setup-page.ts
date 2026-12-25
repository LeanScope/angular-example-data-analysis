import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LEANSCOPE_CONFIG, SESSION_TOKEN_PARAM, missingConfig } from '@leanscope/app-kit-angular';
import { BrandService, DsButton } from '@leanscope/app-kit-angular/design-system';
import { tokenFromInput } from '../../features/shared/session-token';

/**
 * Setup page: lists what is missing in the configuration, and takes the token (or the whole
 * session URL from "Run choreo") of a session started elsewhere, to try the app without a host.
 */
@Component({
  selector: 'app-setup-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, ReactiveFormsModule, DsButton],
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
        <p>
          Eine Host-Anwendung oder LeanScope öffnet diese App mit einer laufenden Sitzung. Zum Testen hier den
          Sitzungs-Token einfügen.
        </p>
        <form class="connect" [formGroup]="form" (ngSubmit)="connect()">
          <label for="session-token">Sitzungs-Token oder Sitzungs-URL</label>
          <input
            id="session-token"
            type="text"
            autocomplete="off"
            spellcheck="false"
            placeholder="z. B. aus „Run choreo“ in LeanScope"
            formControlName="token"
          />
          <button ds-button type="submit" [disabled]="form.invalid">Verbinden</button>
        </form>
        <p class="hint">
          In LeanScope die Choreo mit „Run choreo“ starten und die URL des Sitzungsfensters (oder nur den Wert von
          <code>sessionToken</code>) hier einfügen.
        </p>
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
    .connect {
      display: grid;
      gap: var(--space-2);
      width: 100%;
    }
    label {
      color: var(--color-text);
      font-size: var(--text-sm);
    }
    input {
      width: 100%;
      box-sizing: border-box;
      padding: var(--space-2) var(--space-3);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-surface);
      color: var(--color-text);
      font: inherit;
    }
    .connect button {
      justify-self: start;
    }
    .error {
      color: var(--color-danger);
    }
    .hint,
    .links {
      color: var(--color-muted);
      font-size: var(--text-sm);
    }
  `,
})
export class SetupPage {
  private readonly doc = inject(DOCUMENT);
  private readonly config = inject(LEANSCOPE_CONFIG);
  protected readonly brand = inject(BrandService).brand;
  protected readonly agentServerUrl = this.config.agentServerUrl.trim();
  protected readonly missing = missingConfig(this.config);
  protected readonly form = new FormGroup({
    token: new FormControl('', { nonNullable: true, validators: Validators.required }),
  });

  /** Opens the app as a host would: with the token in the address, which the app then takes over. */
  protected connect(): void {
    const token = tokenFromInput(this.form.controls.token.value);
    if (!token) return;
    const url = new URL(this.doc.baseURI);
    url.searchParams.set(SESSION_TOKEN_PARAM, token);
    this.doc.location.assign(url.toString());
  }
}
