import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  output,
  signal,
  viewChildren,
} from '@angular/core';
import { createActor } from 'xstate';
import { BrandService, DsButton, DsIcon } from '@leanscope/app-kit-angular/design-system';
import type { Tile } from '../analysis/state/board.store';
import { BoardService } from '../analysis/state/board.service';
import { ChartComponent } from '../shared/chart/chart.component';
import { CatalogService } from '../shared/data/catalog.service';
import { VariablePills, VariableText } from '../shared/data/variable-text';
import { formatValue } from '../shared/chart/finding-to-option';
import { fromActor } from '../shared/state/from-actor';
import { exportMachine } from './export.machine';
import { announceReportOpen, isPrintRequest, isPrintShortcut } from './print-bridge';

const OTHER = 'Weitere Erkenntnisse';
/** A4 landscape width (297 mm) in CSS pixels. */
const PAGE_WIDTH_PX = (297 / 25.4) * 96;
/** Space kept free left and right of the pages, in CSS pixels. */
const GUTTER_PX = 16;

/** How far the A4 pages shrink so they fit a view `width` pixels wide. Never enlarges. */
export function pageScale(width: number): number {
  if (width <= 0) return 1;
  return Math.min(1, (width - 2 * GUTTER_PX) / PAGE_WIDTH_PX);
}

/**
 * The executive report: cover, summary, one page per finding, method appendix. Laid out as
 * A4 landscape pages, so the browser's "Save as PDF" gives a vector PDF in the brand's fonts.
 * A view of the analyse page, like the dashboard.
 */
@Component({
  selector: 'app-report-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ChartComponent, DsButton, DsIcon, VariablePills, VariableText],
  templateUrl: './report-view.html',
  styleUrl: './report-view.scss',
  host: {
    '(window:keydown)': 'onKeydown($event)',
    '(window:message)': 'onMessage($event)',
    '[style.--page-scale]': 'scale()',
  },
})
export class ReportView {
  readonly backToAsk = output<void>();

  private readonly doc = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly brand = inject(BrandService).brand;
  private readonly boardService = inject(BoardService);
  protected readonly board = this.boardService.board;
  private readonly charts = viewChildren(ChartComponent);
  private readonly drawn = new Set<string>();
  private readonly waiting: (() => void)[] = [];

  /** Shrinks the pages to the view's width on narrow screens; print always uses 1. */
  protected readonly scale = signal(1);

  protected readonly version = computed(() => this.boardService.versions()[0] ?? null);

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterNextRender(() => {
      const observer = new ResizeObserver(() => this.scale.set(pageScale(host.clientWidth)));
      observer.observe(host);
      this.destroyRef.onDestroy(() => observer.disconnect());
    });
    // Variable pills need the catalog; quiet if the data server isn't reachable.
    void inject(CatalogService).load();
    // Embedded: let the host forward Cmd/Ctrl+P to us while the report is open.
    const win = this.doc.defaultView;
    if (win) {
      announceReportOpen(win, true);
      this.destroyRef.onDestroy(() => announceReportOpen(win, false));
    }
  }
  protected readonly date = new Date().toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });

  /** Tiles in reading order (top-left first), grouped by result block. */
  protected readonly blocks = computed(() => {
    const tiles = [...this.board().tiles].sort((a, b) => a.y - b.y || a.x - b.x);
    const groups = new Map<string, Tile[]>();
    for (const t of tiles) {
      const key = t.block.trim() || OTHER;
      groups.set(key, [...(groups.get(key) ?? []), t]);
    }
    return [...groups].map(([name, items]) => ({ name, tiles: items }));
  });
  protected readonly ordered = computed(() => this.blocks().flatMap((b) => b.tiles));
  protected readonly chartCount = computed(() => this.ordered().filter((t) => t.finding.chart).length);

  private readonly exporter = createActor(exportMachine, {
    input: { ready: () => this.ready(), print: () => this.print() },
  }).start();
  protected readonly exportState = fromActor(this.exporter, (s) => ({ busy: !s.matches('idle'), error: s.context.error }));

  protected exportPdf(): void {
    if (!this.ordered().length) return;
    this.exporter.send({ type: 'EXPORT' });
  }

  /** Cmd/Ctrl+P runs the export, so charts are drawn before the print dialog opens. */
  protected onKeydown(e: KeyboardEvent): void {
    if (!isPrintShortcut(e)) return;
    e.preventDefault();
    this.exportPdf();
  }

  /** The host forwards Cmd/Ctrl+P pressed outside this iframe. */
  protected onMessage(e: MessageEvent): void {
    const win = this.doc.defaultView;
    if (win && isPrintRequest(e, win)) this.exportPdf();
  }

  protected readonly cell = (tile: Tile, v: string | number | null) =>
    typeof v === 'number' ? formatValue(v, tile.finding.chart?.unit === 'percent' ? 'percent' : 'mean') : (v ?? '–');

  protected chartDrawn(id: string): void {
    this.drawn.add(id);
    if (this.drawn.size >= this.chartCount()) this.waiting.splice(0).forEach((resolve) => resolve());
  }

  protected downloadSvg(tile: Tile, index: number): void {
    const chart = this.charts().find((_, i) => i === index);
    const svg = chart?.toSvg();
    if (!svg) return;
    const a = this.doc.createElement('a');
    a.href = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    a.download = `${tile.finding.title.replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase()}.svg`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  protected weightLine(tile: Tile): string {
    const w = tile.finding.weight;
    if (!w.column) return 'ungewichtet';
    return `gewichtet mit ${w.column}${w.mean != null ? `, Ø Gewicht ${formatValue(w.mean, 'mean')}` : ''}`;
  }

  private async ready(): Promise<void> {
    await this.doc.fonts?.ready;
    if (this.drawn.size >= this.chartCount()) return;
    // Charts report `finished`; don't wait forever on one that never does.
    await Promise.race([
      new Promise<void>((resolve) => this.waiting.push(resolve)),
      new Promise<void>((resolve) => setTimeout(resolve, 4000)),
    ]);
  }

  private print(): Promise<void> {
    const win = this.doc.defaultView;
    if (!win) return Promise.reject(new Error('no window'));
    const title = this.doc.title;
    this.doc.title = `${this.board().title} – ${this.date}${this.version() ? ` – v${this.version()!.version}` : ''}`;
    return new Promise((resolve) => {
      const done = () => {
        win.removeEventListener('afterprint', done);
        this.doc.title = title;
        resolve();
      };
      win.addEventListener('afterprint', done);
      win.print();
      // Some browsers block in print() and never fire afterprint.
      setTimeout(done, 1000);
    });
  }
}
