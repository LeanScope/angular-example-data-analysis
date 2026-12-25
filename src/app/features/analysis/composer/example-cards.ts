import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { DsIcon } from '@leanscope/app-kit-angular/design-system';
import type { Example } from './examples.service';

/** Sample questions as cards; a click puts the question into the input. Used on the welcome screen and in the drawer. */
@Component({
  selector: 'app-example-cards',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DsIcon],
  template: `
    @for (e of examples(); track e.text) {
      <button type="button" class="card" [disabled]="!enabled()" (click)="pick.emit(e.text)">
        <ds-icon [name]="e.icon" /> <span>{{ e.text }}</span>
      </button>
    }
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr));
      gap: var(--space-3);
    }
    .card {
      display: flex;
      gap: var(--space-3);
      align-items: flex-start;
      padding: var(--space-4);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-surface);
      color: var(--color-text);
      font-size: var(--text-sm);
      text-align: left;
      transition:
        transform var(--motion-fast) var(--ease-standard),
        box-shadow var(--motion-fast) var(--ease-standard),
        border-color var(--motion-fast) var(--ease-standard);
    }
    .card ds-icon {
      color: var(--color-accent);
    }
    .card:hover:not(:disabled) {
      border-color: var(--color-accent);
      box-shadow: var(--elevation-2);
      transform: translateY(-2px);
    }
    .card:disabled {
      cursor: default;
      opacity: 0.6;
    }
  `,
})
export class ExampleCards {
  readonly examples = input.required<Example[]>();
  readonly enabled = input(true);
  readonly pick = output<string>();
}
