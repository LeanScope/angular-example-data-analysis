import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { DsButton, DsIcon } from '@leanscope/app-kit-angular/design-system';
import type { SessionProblem } from '../../shared/session-problem';

/**
 * Tells the user that the session can't go on, and why: a failed connection, a session that
 * failed on the server (e.g. no LLM credits), or one that simply ended.
 */
@Component({
  selector: 'app-session-problem-banner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DsButton, DsIcon],
  host: { role: 'alert', '[attr.data-tone]': 'problem().tone' },
  template: `
    <div class="main">
      <p class="title"><ds-icon [name]="problem().tone === 'error' ? 'zap' : 'info'" /> {{ problem().title }}</p>
      <p class="text">{{ problem().text }}</p>
      @if (problem().technical.length) {
        <details>
          <summary>Technische Details</summary>
          <dl>
            @for (row of problem().technical; track row.label) {
              <dt>{{ row.label }}</dt>
              <dd>{{ row.value }}</dd>
            }
          </dl>
          @if (diagnosticsUrl(); as url) {
            <a [href]="url" target="_blank" rel="noopener">Server-Log öffnen</a>
          }
        </details>
      }
    </div>
    @if (problem().canReconnect) {
      <button ds-button variant="secondary" size="sm" type="button" (click)="reconnect.emit()">
        <ds-icon name="refresh" /> Neu verbinden
      </button>
    }
  `,
  styles: `
    :host {
      display: flex;
      gap: var(--space-3);
      align-items: flex-start;
      justify-content: space-between;
      padding: var(--space-3) var(--space-5);
      font-size: var(--text-sm);
      background: var(--color-accent-soft);
    }
    :host([data-tone='error']) {
      background: color-mix(in oklch, var(--color-danger) 12%, var(--color-surface));
      color: var(--color-danger);
    }
    p {
      margin: 0;
    }
    .title {
      display: flex;
      gap: var(--space-2);
      align-items: center;
      font-weight: 600;
    }
    .text {
      margin-top: var(--space-1);
    }
    details {
      margin-top: var(--space-2);
      font-size: var(--text-xs);
    }
    summary {
      cursor: pointer;
    }
    dl {
      display: grid;
      grid-template-columns: max-content 1fr;
      gap: var(--space-1) var(--space-3);
      margin: var(--space-2) 0;
    }
    dt {
      font-weight: 600;
    }
    dd {
      margin: 0;
      overflow-wrap: anywhere;
    }
    a {
      color: inherit;
    }
  `,
})
export class SessionProblemBanner {
  readonly problem = input.required<SessionProblem>();
  readonly diagnosticsUrl = input<string | null>(null);
  readonly reconnect = output<void>();
}
