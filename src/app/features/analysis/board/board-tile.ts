import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { DsButton, DsIcon } from '@leanscope/app-kit-angular/design-system';
import { ChartComponent } from '../../shared/chart/chart.component';
import { formatValue } from '../../shared/chart/finding-to-option';
import { VariablePills } from '../../shared/data/variable-text';
import type { Tile } from '../state/board.store';

export type TilePatch = Partial<Pick<Tile, 'takeaway' | 'recommendation' | 'block'>>;

/** One pinned finding on the board. Texts are edited in place; the grip moves, the corner resizes. */
@Component({
  selector: 'app-board-tile',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ChartComponent, DsButton, DsIcon, VariablePills],
  template: `
    <header class="head">
      <button class="grip" type="button" aria-label="Kachel verschieben (Pfeiltasten)" (pointerdown)="dragStart.emit($event)"
        (keydown)="key.emit($event)">
        <span></span><span></span><span></span>
      </button>
      <input class="block" [value]="tile().block" placeholder="Ergebnisblock" aria-label="Ergebnisblock"
        (change)="edit.emit({ block: $any($event.target).value })" />
      <button ds-button variant="ghost" size="icon" type="button" aria-label="Vom Dashboard lösen" (click)="unpin.emit()">
        <ds-icon name="unpin" />
      </button>
    </header>
    <h3>{{ tile().finding.title }}</h3>
    <app-variable-pills class="vars" [columns]="tile().finding.source.columns" [withLabels]="false" />
    @if (tile().finding.chart) {
      <div class="chart"><app-chart [finding]="tile().finding" [compact]="true" /></div>
    } @else if (tile().finding.table; as t) {
      <div class="table-wrap">
        <table>
          <thead><tr>@for (c of t.columns; track $index) { <th>{{ c }}</th> }</tr></thead>
          <tbody>
            @for (row of t.rows; track $index) {
              <tr>@for (v of row; track $index) { <td [class.num]="typeof v === 'number'">{{ cell(v) }}</td> }</tr>
            }
          </tbody>
        </table>
      </div>
    }
    <label class="field">
      <span>Kernaussage</span>
      <textarea [value]="tile().takeaway" (change)="edit.emit({ takeaway: $any($event.target).value })"></textarea>
    </label>
    <label class="field rec">
      <span>Handlungsempfehlung</span>
      <textarea [value]="tile().recommendation" placeholder="Was folgt daraus?"
        (change)="edit.emit({ recommendation: $any($event.target).value })"></textarea>
    </label>
    <p class="basis">
      {{ tile().finding.population.description }}@if (tile().finding.population.n != null) { · n = {{ tile().finding.population.n }} }
      · {{ tile().finding.weight.column ? 'gewichtet (' + tile().finding.weight.column + ')' : 'ungewichtet' }}
    </p>
    <button class="resize" type="button" aria-label="Größe ändern" (pointerdown)="resizeStart.emit($event)"></button>
  `,
  styleUrl: './board-tile.scss',
  host: { '[style.view-transition-name]': "'finding-' + tile().answerId" },
})
export class BoardTile {
  readonly tile = input.required<Tile>();
  readonly unpin = output<void>();
  readonly edit = output<TilePatch>();
  readonly dragStart = output<PointerEvent>();
  readonly resizeStart = output<PointerEvent>();
  readonly key = output<KeyboardEvent>();

  protected readonly cell = (v: string | number | null) =>
    typeof v === 'number' ? formatValue(v, this.tile().finding.chart?.unit === 'percent' ? 'percent' : 'mean') : (v ?? '–');
}
