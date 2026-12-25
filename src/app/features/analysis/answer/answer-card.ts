import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { DsButton, DsChip, DsCodePill, DsIcon, DsMarkdown } from '@leanscope/app-kit-angular/design-system';
import { ChartComponent } from '../../shared/chart/chart.component';
import { formatValue } from '../../shared/chart/finding-to-option';
import { VariableStyleService } from '../../shared/data/variable-style';
import { VariablePills, VariableText } from '../../shared/data/variable-text';
import type { AnswerRecord } from '../state/analysis.machine';

/** One answer of the analyst: the finding (chart, key finding, data basis) or plain text. */
@Component({
  selector: 'app-answer-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ChartComponent, DsButton, DsChip, DsCodePill, DsIcon, DsMarkdown, VariablePills, VariableText],
  templateUrl: './answer-card.html',
  styleUrl: './answer-card.scss',
  host: {
    '[class.focused]': 'focused()',
    '[style.view-transition-name]': "'finding-' + answer().id",
  },
})
export class AnswerCard {
  readonly answer = input.required<AnswerRecord>();
  readonly pinned = input(false);
  readonly focused = input(false);
  readonly canRefine = input(false);

  readonly pin = output<void>();
  readonly refine = output<void>();

  protected readonly style = inject(VariableStyleService);
  protected readonly showTable = signal(false);
  protected readonly showDetails = signal(false);

  protected readonly finding = computed(() => this.answer().finding);
  protected readonly filters = computed(() => this.finding()?.population.filters ?? []);
  /** Row and column variables of the finding (filters show as chips below). */
  protected readonly variableColumns = computed(() => {
    const f = this.finding();
    if (!f) return [];
    const cols = f.variables.filter((v) => v.role !== 'filter').map((v) => v.column);
    if (f.chart?.x.variable) cols.unshift(f.chart.x.variable);
    return cols;
  });
  protected readonly weightLine = computed(() => {
    const w = this.finding()?.weight;
    if (!w) return '';
    if (!w.column) return 'Ungewichtet';
    return `Gewichtet mit ${w.column}${w.mean != null ? ` (Ø ${formatValue(w.mean, 'mean')})` : ''}`;
  });
  protected readonly cell = (v: string | number | null) =>
    typeof v === 'number' ? formatValue(v, this.finding()?.chart?.unit === 'percent' ? 'percent' : 'mean') : (v ?? '–');
}
