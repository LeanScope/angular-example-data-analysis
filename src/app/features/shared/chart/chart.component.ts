import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  input,
  output,
} from '@angular/core';
import { BarChart, HeatmapChart, LineChart, PieChart } from 'echarts/charts';
import {
  AriaComponent,
  GridComponent,
  LegendComponent,
  TooltipComponent,
  VisualMapComponent,
} from 'echarts/components';
import * as echarts from 'echarts/core';
import { UniversalTransition } from 'echarts/features';
import { SVGRenderer } from 'echarts/renderers';
import { BrandService } from '@leanscope/app-kit-angular/design-system';
import type { Finding } from '../finding/finding.types';
import { findingToOption } from './finding-to-option';

echarts.use([
  BarChart,
  LineChart,
  PieChart,
  HeatmapChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  VisualMapComponent,
  AriaComponent,
  UniversalTransition,
  SVGRenderer,
]);

/** Renders a finding's chart with ECharts (SVG, so it stays vector in the PDF). */
@Component({
  selector: 'app-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '',
  host: { role: 'img', '[attr.aria-label]': 'finding().title' },
  styles: `
    :host {
      display: block;
      width: 100%;
      height: 100%;
      min-height: 12rem;
    }
  `,
})
export class ChartComponent {
  readonly finding = input.required<Finding>();
  readonly compact = input(false);
  /** Fires when the chart has finished drawing (used before printing). */
  readonly rendered = output<void>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly brand = inject(BrandService);
  private readonly destroyRef = inject(DestroyRef);
  private chart?: echarts.ECharts;
  private themeVersion = -1;

  constructor() {
    afterNextRender(() => {
      const resize = new ResizeObserver(() => this.chart?.resize({ animation: { duration: 200 } }));
      resize.observe(this.host);
      this.destroyRef.onDestroy(() => {
        resize.disconnect();
        this.chart?.dispose();
      });
    });

    effect(() => {
      const option = findingToOption(this.finding(), { compact: this.compact() });
      const version = this.brand.version();
      if (!option) return;
      if (!this.chart || version !== this.themeVersion) {
        this.chart?.dispose();
        echarts.registerTheme('brand', this.brand.chartTheme());
        this.chart = echarts.init(this.host, 'brand', { renderer: 'svg' });
        this.chart.on('finished', () => this.rendered.emit());
        this.themeVersion = version;
      }
      // Merge so data changes animate; replace series so removed ones disappear.
      this.chart.setOption(option, { notMerge: false, replaceMerge: ['series', 'xAxis', 'yAxis', 'visualMap'], lazyUpdate: true });
    });
  }

  /** The chart as an SVG string, e.g. for downloads. */
  toSvg(): string {
    return this.chart?.renderToSVGString() ?? '';
  }
}
