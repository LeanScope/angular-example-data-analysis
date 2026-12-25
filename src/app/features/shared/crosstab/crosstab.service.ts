import { Injectable, computed, inject } from '@angular/core';
import { CatalogService } from '../data/catalog.service';
import { DataMcpClient } from '../data/data-mcp.client';
import type { Finding } from '../finding/finding.types';
import { crosstabFinding, crosstabSource, crosstabSql, toAggRows, type CrosstabSpec, type Filter } from './crosstab-sql';
import { dimensionsOf, type Dimension } from './dimensions';

export interface NamedFilters {
  name: string;
  filters: Filter[];
}

/** Runs cross-tabs and segment comparisons on the data MCP, returns findings. */
@Injectable({ providedIn: 'root' })
export class CrosstabService {
  private readonly mcp = inject(DataMcpClient);
  private readonly catalog = inject(CatalogService);

  readonly dimensions = computed(() => {
    const cat = this.catalog.catalog();
    return cat ? dimensionsOf(cat) : [];
  });
  readonly weights = computed(() => this.catalog.catalog()?.weights ?? []);
  readonly hasUnsupportedQuestions = computed(() => this.catalog.catalog()?.questions.some((q) => q.crossTabUnsupported) ?? false);

  dimension(id: string): Dimension | undefined {
    return this.dimensions().find((d) => d.id === id);
  }

  async run(spec: CrosstabSpec): Promise<Finding> {
    const schema = await this.mcp.getTableSchema();
    const source = crosstabSource(spec, schema);
    const sql = crosstabSql(spec, schema.tableName, source.from);
    return crosstabFinding(spec, toAggRows(await this.mcp.query(sql)), sql, source.tables);
  }

  /**
   * One variable across segments: each segment is its own base, so the shares compare fairly.
   * Series = segments, categories = the variable's answers.
   */
  async compare(dimension: Dimension, segments: NamedFilters[], weight: string | null): Promise<Finding> {
    const results = await Promise.all(
      segments.map((s) => this.run({ rows: dimension, columns: null, filters: s.filters, weight, percentBase: 'column' })),
    );
    const categories = [...new Set(results.flatMap((r) => r.chart?.x.categories ?? []))];
    const series = results.map((r, i) => ({
      name: segments[i].name,
      values: categories.map((c) => r.chart?.series[0]?.values[r.chart.x.categories.indexOf(c)] ?? 0),
    }));
    const first = results[0];
    const many = categories.length > 6 && segments.length > 3;
    const gaps = categories.map((c, i) => ({ c, gap: Math.max(...series.map((s) => s.values[i])) - Math.min(...series.map((s) => s.values[i])) }));
    const widest = gaps.sort((a, b) => b.gap - a.gap)[0];
    return {
      ...first,
      title: `${dimension.label.length > 50 ? dimension.label.slice(0, 49) + '…' : dimension.label} nach Segment`,
      takeaway: widest
        ? `Den größten Unterschied zwischen den Segmenten gibt es bei „${widest.c}“ (${widest.gap.toLocaleString('de-DE', { maximumFractionDigits: 1 })} Prozentpunkte).`
        : first.takeaway,
      chart: first.chart && { ...first.chart, kind: many ? 'heatmap' : 'groupedBar', x: { ...first.chart.x, categories }, series },
      table: { columns: [dimension.label, ...segments.map((s) => s.name)], rows: categories.map((c, i) => [c, ...series.map((s) => s.values[i])]) },
      population: {
        description: `Segmente: ${segments.map((s) => `${s.name} (n = ${results[segments.indexOf(s)].population.n})`).join(', ')}; Prozent je Segment`,
        // Segments can overlap, so a total would double-count: n is given per segment above.
        n: null,
        filters: [],
      },
      source: {
        ...first.source,
        tables: [...new Set(results.flatMap((r) => r.source.tables))],
        query: results.map((r) => r.source.query).join(';\n'),
      },
    };
  }
}
