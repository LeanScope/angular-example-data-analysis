import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { DsCodePill } from '@leanscope/app-kit-angular/design-system';
import { VariableStyleService } from './variable-style';

/** A text in which known variable codes ("A2 × B6") show as section-coloured pills. */
@Component({
  selector: 'app-variable-text',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DsCodePill],
  template: `@for (p of parts(); track $index) {@if (p.kind === 'code') {<ds-code-pill [code]="p.look.code" [tone]="p.look.tone" [title]="p.look.label" />} @else {<span>{{ p.text }}</span>}}`,
  styles: `
    :host {
      display: inline;
    }
    ds-code-pill {
      vertical-align: 0.1em;
    }
  `,
})
export class VariableText {
  private readonly style = inject(VariableStyleService);
  readonly text = input.required<string>();
  protected readonly parts = computed(() => this.style.split(this.text()));
}

/** The variables of a finding (by column) as pills with their labels. */
@Component({
  selector: 'app-variable-pills',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DsCodePill],
  template: `
    @for (v of looks(); track v.code) {
      <span class="var"><ds-code-pill [code]="v.code" [tone]="v.tone" />@if (withLabels()) { <span class="label">{{ v.label }}</span> }</span>
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      flex-wrap: wrap;
      gap: var(--space-1) var(--space-3);
      align-items: center;
    }
    .var {
      display: inline-flex;
      gap: var(--space-1);
      align-items: center;
    }
    .label {
      color: var(--color-muted);
      font-size: var(--text-xs);
    }
  `,
})
export class VariablePills {
  private readonly style = inject(VariableStyleService);
  readonly columns = input.required<readonly string[]>();
  readonly withLabels = input(true);
  protected readonly looks = computed(() => this.style.forColumns(this.columns()));
}
