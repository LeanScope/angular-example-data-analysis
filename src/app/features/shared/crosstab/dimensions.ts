import type { AnswerOption, Catalog } from '../data/questionnaire';

// What the cross-tab builder can put on rows, columns or into filters. Built from the catalog:
//   code    — one column with coded answers (single choice, one item of a grid / scale)
//   multi   — several 0/1 columns, one per option (multiple choice)
//   number  — a numeric column, grouped into ranges (e.g. age)

export interface Bin {
  code: string;
  label: string;
  min: number;
  max: number;
}

interface Base {
  id: string;
  /** Question code, e.g. B6. */
  question: string;
  label: string;
  section: string;
}

export interface CodeDimension extends Base {
  kind: 'code';
  column: string;
  options: AnswerOption[];
}

export interface MultiDimension extends Base {
  kind: 'multi';
  /** One 0/1 column per option; `label` is the option text. */
  columns: { column: string; label: string }[];
}

export interface NumberDimension extends Base {
  kind: 'number';
  column: string;
  bins: Bin[];
}

export type Dimension = CodeDimension | MultiDimension | NumberDimension;

export const AGE_BINS: Bin[] = [
  { code: '16-29', label: '16–29 Jahre', min: 16, max: 29 },
  { code: '30-39', label: '30–39 Jahre', min: 30, max: 39 },
  { code: '40-49', label: '40–49 Jahre', min: 40, max: 49 },
  { code: '50-59', label: '50–59 Jahre', min: 50, max: 59 },
  { code: '60-69', label: '60–69 Jahre', min: 60, max: 69 },
];

/** Codes the questionnaire marks as "not shown / no answer" are negative; 99 can be a real answer. */
const scale = (n: number): AnswerOption[] => Array.from({ length: n }, (_, i) => ({ code: String(i + 1), label: String(i + 1) }));

/** Drops examples in brackets, e.g. "Streaming-Dienste (z.B. Netflix, DAZN)" → "Streaming-Dienste". */
export const shortLabel = (label: string) => label.replace(/\s*\((z\.\s?B\.|bspw\.|etwa)[^)]*\)/gi, '').trim();

export function dimensionsOf(catalog: Catalog): Dimension[] {
  const out: Dimension[] = [];
  for (const q of catalog.questions) {
    if (q.crossTabUnsupported) continue;
    const base = { question: q.code, section: q.section };
    if (q.kind === 'number' && q.columns[0]) {
      out.push({ ...base, kind: 'number', id: q.columns[0].name, column: q.columns[0].name, label: q.label, bins: AGE_BINS });
    } else if (q.kind === 'multi') {
      // Exclusive "none of these" options (99) stay in: they're answers too.
      out.push({ ...base, kind: 'multi', id: q.code, label: q.label, columns: q.columns.map((c) => ({ column: c.name, label: shortLabel(c.label) })) });
    } else if (q.columns.length === 1) {
      out.push({ ...base, kind: 'code', id: q.columns[0].name, column: q.columns[0].name, label: q.label, options: q.options.length ? q.options : scale(6) });
    } else {
      // Grid / scale items: one dimension per item column.
      for (const c of q.columns) {
        out.push({
          ...base,
          kind: 'code',
          id: c.name,
          column: c.name,
          label: `${q.label}: ${shortLabel(c.label)}`,
          options: q.options.length ? q.options : scale(q.code.startsWith('B7') ? 6 : 5),
        });
      }
    }
  }
  return out;
}

/** The categories a dimension splits into: option codes, bins, or one per multi column. */
export function categoriesOf(d: Dimension): AnswerOption[] {
  if (d.kind === 'code') return d.options;
  if (d.kind === 'number') return d.bins;
  return d.columns.map((c) => ({ code: c.column, label: c.label }));
}
