import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { DsButton, DsChip, DsIcon } from '@leanscope/app-kit-angular/design-system';
import type { Filter } from '../../shared/crosstab/crosstab-sql';
import { CrosstabService } from '../../shared/crosstab/crosstab.service';
import { categoriesOf, type Dimension } from '../../shared/crosstab/dimensions';
import { DataMcpError } from '../../shared/data/data-mcp.client';
import type { Finding } from '../../shared/finding/finding.types';
import { LensService } from '../state/lens.service';
import type { StoredFilter } from '../state/lens.store';
import { DimensionSelect } from './dimension-select';

export interface BuilderResult {
  question: string;
  finding: Finding;
}

const ALL = 'Alle Befragten';
const SUGGEST =
  'Schlage 3–4 verhaltensbasierte Segmente vor, die sich in der Wechselbereitschaft (D17) klar unterscheiden – je Segment mit Filtern auf Fragebogenvariablen.';

/**
 * Kreuztabellen-Builder and segment comparison. Runs weighted SQL on the data MCP in the browser
 * (fast, no AI round trip) and hands the result back as a finding.
 */
@Component({
  selector: 'app-crosstab-builder',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DimensionSelect, DsButton, DsChip, DsIcon],
  templateUrl: './crosstab-builder.html',
  styleUrl: './crosstab-builder.scss',
})
export class CrosstabBuilder {
  protected readonly crosstab = inject(CrosstabService);
  protected readonly lens = inject(LensService);
  readonly canAskAi = input(false);
  readonly result = output<BuilderResult>();
  readonly askAi = output<string>();
  readonly closed = output<void>();

  protected readonly mode = signal<'crosstab' | 'segments'>('crosstab');
  protected readonly rowsId = signal<string | null>(null);
  protected readonly colsId = signal<string | null>(null);
  protected readonly percentBase = signal<'row' | 'column'>('row');
  protected readonly weight = signal<string | null | undefined>(undefined);
  protected readonly selectedWeight = computed(() => this.weight() === undefined
    ? (this.crosstab.weights().includes('gewicht') ? 'gewicht' : null)
    : this.weight() ?? null);
  protected readonly filters = signal<StoredFilter[]>([]);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  // Filter editor
  protected readonly filterDimId = signal<string | null>(null);
  protected readonly filterCodes = signal<Set<string>>(new Set());
  // Segment comparison
  protected readonly compareId = signal<string | null>(null);
  protected readonly picked = signal<Set<string>>(new Set([ALL]));
  protected readonly all = ALL;

  protected readonly dims = this.crosstab.dimensions;
  protected readonly filterDim = computed(() => (this.filterDimId() ? this.crosstab.dimension(this.filterDimId()!) : undefined));
  protected readonly filterCats = computed(() => (this.filterDim() ? categoriesOf(this.filterDim()!) : []));
  protected readonly rowsIsMulti = computed(() => this.crosstab.dimension(this.rowsId() ?? '')?.kind === 'multi');
  protected readonly canRun = computed(() => !!this.rowsId() && !this.busy());
  protected readonly canCompare = computed(() => !!this.compareId() && this.picked().size >= 2 && !this.busy());

  protected filterLabel(f: StoredFilter): string {
    const d = this.crosstab.dimension(f.dimensionId);
    if (!d) return f.dimensionId;
    const values = categoriesOf(d).filter((c) => f.codes.includes(c.code)).map((c) => c.label);
    return `${d.question}: ${values.join(', ')}`;
  }

  protected toggleCode(code: string): void {
    this.filterCodes.update((s) => {
      const next = new Set(s);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  }

  protected addFilter(): void {
    const id = this.filterDimId();
    if (!id || !this.filterCodes().size) return;
    this.filters.update((fs) => [...fs.filter((f) => f.dimensionId !== id), { dimensionId: id, codes: [...this.filterCodes()] }]);
    this.filterDimId.set(null);
    this.filterCodes.set(new Set());
  }

  protected removeFilter(f: StoredFilter): void {
    this.filters.update((fs) => fs.filter((x) => x !== f));
  }

  protected saveSegment(): void {
    const name = prompt('Name des Segments', this.filters().map((f) => this.filterLabel(f)).join(' · ').slice(0, 60));
    if (name) this.lens.store.trigger.save({ name, filters: this.filters() });
  }

  protected applySegment(filters: StoredFilter[]): void {
    this.filters.set(filters.map((f) => ({ ...f, codes: [...f.codes] })));
  }

  protected togglePicked(name: string): void {
    this.picked.update((s) => {
      const next = new Set(s);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }

  protected async run(): Promise<void> {
    const rows = this.crosstab.dimension(this.rowsId() ?? '');
    if (!rows) return;
    const columns = this.crosstab.dimension(this.colsId() ?? '') ?? null;
    await this.guard(async () => {
      const finding = await this.crosstab.run({
        rows,
        columns,
        filters: this.resolve(this.filters()),
        weight: this.selectedWeight(),
        percentBase: this.percentBase(),
      });
      const question = `Kreuztabelle: ${rows.question}${columns ? ` × ${columns.question}` : ''}${this.filters().length ? ` · ${this.filters().map((f) => this.filterLabel(f)).join(' · ')}` : ''}`;
      this.result.emit({ question, finding });
    });
  }

  protected async compare(): Promise<void> {
    const dim = this.crosstab.dimension(this.compareId() ?? '');
    if (!dim) return;
    const segments = [
      ...(this.picked().has(ALL) ? [{ name: ALL, filters: [] as Filter[] }] : []),
      ...this.lens.segments().filter((s) => this.picked().has(s.name)).map((s) => ({ name: s.name, filters: this.resolve(s.filters) })),
    ];
    await this.guard(async () => {
      const finding = await this.crosstab.compare(dim, segments, this.selectedWeight());
      this.result.emit({ question: `Segmentvergleich: ${dim.question} · ${segments.map((s) => s.name).join(' / ')}`, finding });
    });
  }

  protected suggest(): void {
    this.askAi.emit(SUGGEST);
  }

  private resolve(stored: StoredFilter[]): Filter[] {
    return stored.flatMap((f) => {
      const dimension: Dimension | undefined = this.crosstab.dimension(f.dimensionId);
      return dimension ? [{ dimension, codes: f.codes }] : [];
    });
  }

  private async guard(work: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await work();
    } catch (err) {
      this.error.set(err instanceof DataMcpError || err instanceof Error ? err.message : 'Die Auswertung ist fehlgeschlagen.');
    } finally {
      this.busy.set(false);
    }
  }
}
