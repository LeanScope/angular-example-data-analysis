import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { DsButton, DsChip, DsIcon, DsMarkdown, DsSkeleton } from '@leanscope/app-kit-angular/design-system';
import { AnswerCard } from '../analysis/answer/answer-card';
import type { AnswerRecord } from '../analysis/state/analysis.machine';
import type { ChartKind, Finding } from '../shared/finding/finding.types';

// Dev page for OEM branding: every component and chart type, two brands side by side.
// /brand-check shows the default brand next to a second one (?compare=<id>, default: centigrade).

const KINDS: ChartKind[] = ['bar', 'groupedBar', 'stackedBar100', 'line', 'pie', 'heatmap'];

function sample(kind: ChartKind): Finding {
  const categories = kind === 'line' ? ['16–29', '30–39', '40–49', '50–59', '60–69'] : ['Preis', 'Service', 'Region', 'Digital', 'Nachhaltig'];
  const series =
    kind === 'bar' || kind === 'pie' || kind === 'line'
      ? [{ name: 'Anteil', values: [42, 23, 14, 12, 9] }]
      : kind === 'stackedBar100'
        ? [
            { name: 'ja', values: [50, 30, 20, 40, 35] },
            { name: 'vielleicht', values: [30, 40, 30, 30, 35] },
            { name: 'nein', values: [20, 30, 50, 30, 30] },
          ]
        : [
            { name: 'kein Wechsel', values: [41, 38, 33, 15, 22] },
            { name: 'eventuell', values: [55, 25, 20, 24, 21] },
            { name: 'definitiv', values: [72, 18, 9, 34, 21] },
          ];
  return {
    v: 1,
    title: `Beispiel: ${kind}`,
    takeaway: 'Beispieldaten, um Farben, Schrift und Abstände der Marke zu prüfen.',
    recommendation: kind === 'bar' ? 'So sieht eine Handlungsempfehlung aus.' : null,
    chart: { kind, unit: 'percent', x: { variable: 'x', label: 'Kriterium', categories }, series },
    table: { columns: ['Kriterium', ...series.map((s) => s.name)], rows: categories.map((c, i) => [c, ...series.map((s) => s.values[i])]) },
    population: { description: 'Beispieldaten', n: 1000, filters: [{ variable: 'A1', label: 'Alter', values: ['unter 40'] }] },
    variables: [],
    source: { tables: ['beispiel'], columns: ['x'], query: 'SELECT … LIMIT 1000' },
    weight: { column: 'gewicht', mean: 1, note: 'Beispiel' },
  };
}

/** One brand's sample sheet (rendered inside an iframe with ?brand=<id>). */
@Component({
  selector: 'app-brand-sample',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AnswerCard, DsButton, DsChip, DsIcon, DsMarkdown, DsSkeleton],
  template: `
    <section class="sheet">
      <div class="row">
        <button ds-button type="button"><ds-icon name="pin" /> Primär</button>
        <button ds-button variant="secondary" type="button">Sekundär</button>
        <button ds-button variant="ghost" type="button">Ghost</button>
        <button ds-button variant="danger" size="sm" type="button">Gefahr</button>
        <button ds-button size="icon" type="button" aria-label="Senden"><ds-icon name="send" /></button>
      </div>
      <div class="row">
        <ds-chip>Akzent</ds-chip>
        <ds-chip tone="neutral">Neutral</ds-chip>
        <ds-chip [removable]="true" removeLabel="Filter">Alter: unter 40</ds-chip>
      </div>
      <ds-markdown text="**Markdown** mit Tabelle:

| Medium | Anteil |
|---|---:|
| TV | 27 % |" />
      <ds-skeleton [widths]="[90, 60]" />
      @for (a of answers; track a.id) {
        <app-answer-card [answer]="a" [canRefine]="true" />
      }
    </section>
  `,
  styles: `
    .sheet {
      display: grid;
      gap: var(--space-4);
      padding: var(--space-5);
    }
    .row {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      align-items: center;
    }
  `,
})
export class BrandSample {
  protected readonly answers: AnswerRecord[] = KINDS.map((k) => ({
    id: `sample-${k}`,
    origin: 'local',
    question: `Beispielfrage (${k})`,
    raw: '',
    text: '',
    finding: sample(k),
    problem: null,
    at: 0,
  }));
}

/** Two brands side by side. */
@Component({
  selector: 'app-brand-check',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header>
      <h1>Brand-Check</h1>
      <p>Links die Standardmarke, rechts <code>{{ compare }}</code> (<code>?compare=&lt;id&gt;</code>). Alles muss in beiden Marken stimmig aussehen.</p>
    </header>
    <div class="frames">
      <iframe title="Standardmarke" [src]="left"></iframe>
      <iframe [title]="'Marke ' + compare" [src]="right"></iframe>
    </div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      height: 100dvh;
    }
    header {
      padding: var(--space-3) var(--space-5);
      border-bottom: 1px solid var(--color-border);
    }
    h1 {
      margin: 0;
      font-size: var(--text-lg);
    }
    p {
      margin: 0;
      color: var(--color-muted);
      font-size: var(--text-sm);
    }
    .frames {
      display: grid;
      flex: 1;
      grid-template-columns: 1fr 1fr;
    }
    iframe {
      width: 100%;
      height: 100%;
      border: 0;
      border-right: 1px solid var(--color-border);
    }
  `,
})
export class BrandCheck {
  private readonly sanitizer = inject(DomSanitizer);
  protected readonly compare = new URLSearchParams(location.search).get('compare')?.replace(/[^a-z0-9-]/g, '') || 'centigrade';
  protected readonly left = this.sanitizer.bypassSecurityTrustResourceUrl('brand-check/sample?brand=default');
  protected readonly right = this.sanitizer.bypassSecurityTrustResourceUrl(`brand-check/sample?brand=${this.compare}`);
}
