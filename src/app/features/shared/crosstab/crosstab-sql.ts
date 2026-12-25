import type { Finding } from '../finding/finding.types';
import type { TableSchema } from '../data/data-mcp.client';
import { categoriesOf, type Dimension } from './dimensions';

// Weighted cross-tabs in the browser, run on the data MCP (read-only SQL). The result is a Finding,
// the same shape the choreo returns, so it can be pinned and reported like any AI answer.
// LIMIT <= 1000, survey columns are text, negative codes = missing.

export interface Filter {
  dimension: Dimension;
  /** Selected category codes (option codes, bin codes, or multi columns). */
  codes: string[];
}

export interface CrosstabSpec {
  rows: Dimension;
  columns: Dimension | null;
  filters: Filter[];
  /** Weight column, or null for unweighted. */
  weight: string | null;
  /** Percentages per row (each row adds up to 100) or per column. */
  percentBase: 'row' | 'column';
}

export interface AggRow {
  r: string;
  c: string;
  /** Weighted count of respondents in the cell (for multi rows: who chose the option). */
  w: number;
  /** Weighted base (for multi rows: everyone who saw the question in that column). */
  base: number;
  /** Unweighted count of rows in the base. */
  n: number;
}

const q = (column: string) => `"${column.replace(/"/g, '""')}"`;
const lit = (value: string) => `'${value.replace(/'/g, "''")}'`;
const VALID = (col: string) => `${q(col)} ~ '^[0-9]+$'`;
const NUM = (col: string) => `NULLIF(${q(col)}, '')::numeric`;

/** SQL that maps a respondent to the dimension's category code (not for multi). */
function categoryExpr(d: Exclude<Dimension, { kind: 'multi' }>): string {
  if (d.kind === 'code') return q(d.column);
  const cases = d.bins.map((b) => `WHEN ${NUM(d.column)} BETWEEN ${b.min} AND ${b.max} THEN ${lit(b.code)}`).join(' ');
  return `CASE ${cases} END`;
}

function validExpr(d: Dimension): string {
  if (d.kind === 'multi') return `(${d.columns.map((c) => VALID(c.column)).join(' OR ')})`;
  if (d.kind === 'number') return `(${VALID(d.column)} AND ${categoryExpr(d)} IS NOT NULL)`;
  return VALID(d.column);
}

export function filterExpr(f: Filter): string {
  const d = f.dimension;
  if (!f.codes.length) return 'TRUE';
  if (d.kind === 'multi') return `(${f.codes.map((c) => `${q(c)} = '1'`).join(' OR ')})`;
  if (d.kind === 'code') return `${q(d.column)} IN (${f.codes.map(lit).join(', ')})`;
  return `${categoryExpr(d)} IN (${f.codes.map(lit).join(', ')})`;
}

function dimensionColumns(dimension: Dimension): string[] {
  return dimension.kind === 'multi' ? dimension.columns.map((c) => c.column) : [dimension.column];
}

export function crosstabSource(spec: CrosstabSpec, schema: TableSchema): { from: string; tables: string[] } {
  const columns = new Set([
    ...dimensionColumns(spec.rows),
    ...(spec.columns ? dimensionColumns(spec.columns) : []),
    ...spec.filters.flatMap((filter) => dimensionColumns(filter.dimension)),
    ...(spec.weight ? [spec.weight] : []),
  ]);
  const selected = new Set([schema.tableName]);
  for (const column of columns) {
    const matches = schema.tables.filter((table) => table.columns.some((c) => c.name === column));
    if (!matches.length) throw new Error(`Die Spalte „${column}“ fehlt im Datensatz.`);
    if (matches.length > 1 && column !== schema.joinColumn) {
      throw new Error(`Die Spalte „${column}“ ist in mehreren Tabellen vorhanden.`);
    }
    if (column !== schema.joinColumn) selected.add(matches[0].tableName);
  }
  const tables = [schema.tableName, ...schema.tables.map((table) => table.tableName)
    .filter((name) => name !== schema.tableName && selected.has(name))];
  for (const table of tables) {
    if (!/^[a-z_][a-z0-9_]*$/.test(table)) throw new Error(`Ungültiger Tabellenname: ${table}`);
  }
  if (tables.length > 1 && !schema.joinColumn) throw new Error('Die Verbindungsspalte der Tabellen fehlt.');
  const joinColumn = schema.joinColumn;
  const from = tables.slice(1).reduce(
    (sql, table) => `${sql} LEFT JOIN ${table} USING (${q(joinColumn ?? '')})`,
    tables[0],
  );
  return { from, tables };
}

/** One SELECT returning r, c, w, base, n per cell. */
export function crosstabSql(spec: CrosstabSpec, table: string, from = table): string {
  if (!/^[a-z_][a-z0-9_]*$/.test(table)) throw new Error(`Ungültiger Tabellenname: ${table}`);
  const weight = spec.weight ? `COALESCE(${NUM(spec.weight)}, 1)` : '1';
  const where = [
    ...(spec.columns ? [validExpr(spec.columns)] : []),
    ...spec.filters.map(filterExpr),
  ];
  const col = spec.columns ? (spec.columns.kind === 'multi' ? null : categoryExpr(spec.columns)) : lit('Gesamt');
  if (spec.columns?.kind === 'multi') throw new Error('Mehrfachauswahl geht nur in die Zeilen.');

  if (spec.rows.kind === 'multi') {
    const parts = spec.rows.columns.map(
      (c) =>
        `SELECT ${lit(c.column)} AS r, ${col} AS c, SUM(CASE WHEN ${q(c.column)} = '1' THEN ${weight} ELSE 0 END) AS w, ` +
        `SUM(${weight}) AS base, COUNT(*) AS n FROM ${from} WHERE ${[VALID(c.column), ...where].join(' AND ')} GROUP BY 1, 2`,
    );
    return `SELECT * FROM (${parts.join(' UNION ALL ')}) t ORDER BY 1, 2 LIMIT 1000`;
  }

  const row = categoryExpr(spec.rows);
  return (
    `SELECT ${row} AS r, ${col} AS c, SUM(${weight}) AS w, SUM(${weight}) AS base, COUNT(*) AS n ` +
    `FROM ${from} WHERE ${[validExpr(spec.rows), ...where].join(' AND ')} GROUP BY 1, 2 ORDER BY 1, 2 LIMIT 1000`
  );
}

/** Values from the MCP come back as strings. */
export function toAggRows(raw: Record<string, string | null>[]): AggRow[] {
  return raw
    .filter((x) => x['r'] != null && x['c'] != null)
    .map((x) => ({ r: String(x['r']), c: String(x['c']), w: Number(x['w']), base: Number(x['base']), n: Number(x['n']) }));
}

const round = (v: number) => Math.round(v * 10) / 10;

/** Turns aggregated cells into a Finding with shares in percent. */
export function crosstabFinding(spec: CrosstabSpec, rows: AggRow[], sql: string, table: string | string[]): Finding {
  const rowCats = categoriesOf(spec.rows).filter((cat) => rows.some((x) => x.r === cat.code));
  const colCats = spec.columns ? categoriesOf(spec.columns).filter((cat) => rows.some((x) => x.c === cat.code)) : [{ code: 'Gesamt', label: 'Gesamt' }];
  const cell = (r: string, c: string) => rows.find((x) => x.r === r && x.c === c);
  const multi = spec.rows.kind === 'multi';

  // value[col][row] in percent
  const share = (r: string, c: string): number => {
    const x = cell(r, c);
    if (!x) return 0;
    if (multi) return x.base ? (100 * x.w) / x.base : 0;
    const total =
      spec.percentBase === 'row' && spec.columns
        ? rows.filter((y) => y.r === r).reduce((s, y) => s + y.w, 0)
        : rows.filter((y) => y.c === c).reduce((s, y) => s + y.w, 0);
    return total ? (100 * x.w) / total : 0;
  };

  const series = colCats.map((c) => ({ name: c.label, values: rowCats.map((r) => round(share(r.code, c.code))) }));
  // Respondents in the analysis: for multi rows, the base of the first option (everyone who saw it).
  const counted = multi ? rows.filter((x) => x.r === rowCats[0]?.code) : rows;
  const n = counted.reduce((s, x) => s + x.n, 0);
  const wsum = counted.reduce((s, x) => s + x.base, 0);
  const stacked = !multi && !!spec.columns && spec.percentBase === 'row';
  const filters = spec.filters.filter((f) => f.codes.length);

  const title = spec.columns ? `${short(spec.rows.label)} nach ${short(spec.columns.label)}` : short(spec.rows.label);
  return {
    v: 1,
    title,
    takeaway: takeaway(rowCats.map((r) => r.label), series, multi),
    recommendation: null,
    chart: {
      kind: !spec.columns ? 'bar' : stacked ? 'stackedBar100' : 'groupedBar',
      unit: 'percent',
      x: { variable: spec.rows.id, label: spec.rows.label, categories: rowCats.map((r) => r.label) },
      series,
    },
    table: {
      columns: [spec.rows.label, ...colCats.map((c) => c.label)],
      rows: rowCats.map((r, i) => [r.label, ...series.map((s) => s.values[i])]),
    },
    population: {
      description: `${filters.length ? 'Gefilterte Befragte' : 'Alle Befragten'} mit gültiger Antwort${
        multi ? '; Anteil mit Nennung je Option' : spec.columns ? `; Prozent je ${spec.percentBase === 'row' ? 'Zeile' : 'Spalte'}` : ''
      }`,
      n,
      filters: filters.map((f) => ({
        variable: f.dimension.id,
        label: short(f.dimension.label),
        values: categoriesOf(f.dimension).filter((c) => f.codes.includes(c.code)).map((c) => c.label),
      })),
    },
    variables: [
      { column: spec.rows.id, label: spec.rows.label, role: 'row' },
      ...(spec.columns ? [{ column: spec.columns.id, label: spec.columns.label, role: 'column' as const }] : []),
      ...filters.map((f) => ({ column: f.dimension.id, label: f.dimension.label, role: 'filter' as const })),
    ],
    source: { tables: typeof table === 'string' ? [table] : table, columns: [spec.rows.id, ...(spec.columns ? [spec.columns.id] : []), ...(spec.weight ? [spec.weight] : [])], query: sql },
    weight: {
      column: spec.weight,
      mean: spec.weight && n ? Math.round((wsum / n) * 100) / 100 : null,
      note: spec.weight ? `Zeilengewicht ${spec.weight}, direkt in der Kreuztabelle berechnet.` : 'Ungewichtet.',
    },
  };
}

const short40 = (s: string) => (s.length > 40 ? `${s.slice(0, 39).trimEnd()}…` : s);
const short = (s: string) => (s.length > 60 ? `${s.slice(0, 59)}…` : s);

/** A plain, factual first sentence: the largest share. Marlene rewrites it on the board. */
function takeaway(cats: string[], series: { name: string; values: number[] }[], multi: boolean): string {
  let best = { v: -1, cat: '', s: '' };
  for (const s of series) s.values.forEach((v, i) => v > best.v && (best = { v, cat: cats[i], s: s.name }));
  if (best.v < 0) return 'Keine gültigen Antworten für diese Auswahl.';
  const where = series.length > 1 ? ` (${short40(best.s)})` : '';
  const pct = best.v.toLocaleString('de-DE', { maximumFractionDigits: 1 });
  const cat = short40(best.cat);
  return multi ? `Am häufigsten genannt: „${cat}“ mit ${pct} %${where}.` : `Größter Anteil: „${cat}“ mit ${pct} %${where}.`;
}
