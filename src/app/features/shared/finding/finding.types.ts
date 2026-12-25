// A finding: one analysis result, as the choreo returns it in a ```finding block (schema v1).
// The analyst prompt of choreo b42fbbbc… defines the same shape. Change both together.

export type ChartKind = 'bar' | 'groupedBar' | 'stackedBar100' | 'line' | 'pie' | 'heatmap';
export type ChartUnit = 'percent' | 'count' | 'mean';
export type VariableRole = 'row' | 'column' | 'filter';

export interface FindingSeries {
  name: string;
  values: number[];
}

export interface FindingChart {
  kind: ChartKind;
  unit: ChartUnit;
  x: { variable: string; label: string; categories: string[] };
  series: FindingSeries[];
}

export interface FindingFilter {
  variable: string;
  label: string;
  values: string[];
}

export interface Finding {
  v: 1;
  title: string;
  /** Kernaussage. */
  takeaway: string;
  /** Handlungsempfehlung. */
  recommendation: string | null;
  chart: FindingChart | null;
  table: { columns: string[]; rows: (string | number | null)[][] } | null;
  population: { description: string; n: number | null; filters: FindingFilter[] };
  variables: { column: string; label: string; role: VariableRole }[];
  source: { tables: string[]; columns: string[]; query: string };
  weight: { column: string | null; mean: number | null; note: string };
}

/** What the app makes of one answer of the analyst. */
export interface ParsedAnswer {
  /** The text before the finding block (Markdown), shown as the readable answer. */
  text: string;
  /** The finding, when the answer carried a valid one. */
  finding: Finding | null;
  /** Why a block that was there could not be used. */
  problem: string | null;
}
