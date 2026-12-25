import { ChangeDetectionStrategy, Component, computed, inject, input, model } from '@angular/core';
import { DsCodePill } from '@leanscope/app-kit-angular/design-system';
import { VariableStyleService } from '../../shared/data/variable-style';
import type { Dimension } from '../../shared/crosstab/dimensions';

/** A native select of survey variables, grouped by section (accessible and fast with 100 items). */
@Component({
  selector: 'app-dimension-select',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DsCodePill],
  template: `
    <label>
      <span class="caption">{{ label() }}@if (selected(); as look) { <ds-code-pill [code]="look.code" [tone]="look.tone" [title]="look.label" />}</span>
      <select [value]="value() ?? ''" (change)="value.set($any($event.target).value || null)">
        <option value="">{{ placeholder() }}</option>
        @for (g of groups(); track g.section) {
          <optgroup [label]="g.section">
            @for (d of g.dims; track d.id) {
              <option [value]="d.id" [selected]="d.id === value()">{{ d.question }} · {{ d.label }}</option>
            }
          </optgroup>
        }
      </select>
    </label>
  `,
  styles: `
    label {
      display: grid;
      gap: var(--space-1);
      min-width: 0;
    }
    .caption {
      display: flex;
      gap: var(--space-2);
      align-items: center;
      color: var(--color-muted);
      font-size: var(--text-xs);
      font-weight: 600;
    }
    select {
      width: 100%;
      height: 2.25rem;
      padding: 0 var(--space-2);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-sm);
      background: var(--color-surface);
      color: var(--color-text);
      font: inherit;
      font-size: var(--text-sm);
    }
    select:focus {
      border-color: var(--color-accent);
      outline: none;
    }
  `,
})
export class DimensionSelect {
  readonly label = input.required<string>();
  readonly placeholder = input('Variable wählen …');
  readonly dimensions = input.required<Dimension[]>();
  /** Leave out dimensions of this kind (e.g. multiple choice can't go into columns). */
  readonly exclude = input<Dimension['kind'] | null>(null);
  readonly value = model<string | null>(null);

  private readonly style = inject(VariableStyleService);
  /** Look of the chosen variable's question, for the pill next to the caption. */
  protected readonly selected = computed(() => {
    const d = this.dimensions().find((x) => x.id === this.value());
    return d ? this.style.byCode(d.question) : null;
  });

  protected readonly groups = computed(() => {
    const dims = this.dimensions().filter((d) => d.kind !== this.exclude());
    const sections = [...new Set(dims.map((d) => d.section))];
    return sections.map((section) => ({ section: section || 'Weitere', dims: dims.filter((d) => d.section === section) }));
  });
}
