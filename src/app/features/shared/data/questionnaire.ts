// Turns questionnaire text extracted from DOCX or XLSX plus the table schema into a variable catalog.

export type QuestionKind = 'single' | 'multi' | 'grid' | 'number' | 'other';

export interface AnswerOption {
  code: string;
  label: string;
}

export interface CatalogColumn {
  name: string;
  /** Item label for grid / multiple-choice columns, else the question label. */
  label: string;
}

export interface CatalogQuestion {
  code: string;
  label: string;
  text: string;
  section: string;
  kind: QuestionKind;
  options: AnswerOption[];
  columns: CatalogColumn[];
  /** The cross-tab builder cannot safely interpret this question's extracted structure. */
  crossTabUnsupported?: boolean;
}

export interface Catalog {
  sections: string[];
  questions: CatalogQuestion[];
  weights: string[];
  /** Columns no question claims (ids, timestamps, free text, …). */
  other: string[];
}

interface Draft extends Omit<CatalogQuestion, 'columns'> {
  items: Map<string, string>;
  scale: AnswerOption[];
  tabular?: boolean;
  externalOptions?: boolean;
  binaryColumns?: boolean;
}

const SECTION = /^\|\s*(\d+)\.\s*\|\s*([^|]+?)\s*\|/;
const QUESTION = /^\|\s*([A-Z]\d{1,2})\s*\|\s*([^|]+?)\s*\|/;
const CODE = /^(\d{1,3})\.?$/;
const WEIGHT = /(gewicht|weight)/i;

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());

const clean = (s: string) =>
  s
    .replace(/\/\/.*?\/\//g, '')
    .replace(/\s+/g, ' ')
    .trim();

export function parseQuestionnaire(text: string): Draft[] {
  return text.split(/\r?\n/).some((line) => QUESTION.test(line.trim()))
    ? parsePipeQuestionnaire(text)
    : parseTabQuestionnaire(text);
}

function parsePipeQuestionnaire(text: string): Draft[] {
  const drafts: Draft[] = [];
  let section = '';
  let current: Draft | null = null;
  let prevCells: string[] = [];
  // Letter of the block the current section header belongs to (A, B, …).
  let sectionLetter = '';

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line.startsWith('|')) {
      if (current && /Mehrfachnennung/i.test(line)) current.kind = 'multi';
      if (current && /Zahlenfeld|EINGABEFELD Zahl/i.test(line)) current.kind = 'number';
      continue;
    }
    const s = line.match(SECTION);
    const title = s ? clean(s[2]) : '';
    if (title && title === title.toUpperCase() && /[A-ZÄÖÜ]{3}/.test(title)) {
      section = title;
      sectionLetter = '';
      current = null;
      continue;
    }
    const q = line.match(QUESTION);
    if (q) {
      // Blocks without their own header line get a generic name.
      const letter = q[1][0];
      if (!sectionLetter) sectionLetter = letter;
      else if (letter !== sectionLetter) {
        section = `Block ${letter}`;
        sectionLetter = letter;
      }
      current = { code: q[1], label: clean(q[2]), text: '', section: section || `Block ${letter}`, kind: 'other', options: [], items: new Map(), scale: [] };
      drafts.push(current);
      prevCells = [];
      continue;
    }
    if (!current) continue;
    const c = cells(line);
    if (/Zahlenfeld/i.test(line)) current.kind = 'number';
    if (/Mehrfachnennung/i.test(line)) current.kind = current.kind === 'other' ? 'multi' : current.kind;

    // `|    | Question text |`
    if (!current.text && c[0] === '' && c[1] && !CODE.test(c[1])) {
      current.text = clean(c[1]);
      continue;
    }
    // Scale row of a grid: `| | | 1 | 2 | 3 |` with the labels in the line before.
    const tail = c.slice(2).filter(Boolean);
    if (c[0] === '' && tail.length >= 2 && tail.every((t) => CODE.test(t))) {
      current.scale = c
        .map((code, i) => ({ code: code.replace('.', ''), label: clean(prevCells[i] ?? '') }))
        .filter((o, i) => i >= 2 && CODE.test(o.code) && o.label);
      prevCells = c;
      continue;
    }
    const label = clean(c[0] ?? '');
    if (label && c[1] && CODE.test(c[1])) {
      // `| Item label | 1. | … |` → item of a grid / multiple choice (column <code>_<n>)
      current.items.set(c[1].replace('.', ''), label);
    } else if (label && c[1] === '' && c[2] && CODE.test(c[2])) {
      // `| Option label |  | 2. | … |` → answer option
      current.options.push({ code: c[2].replace('.', ''), label });
    }
    prevCells = c;
  }

  for (const d of drafts) {
    if (d.scale.length && d.items.size) d.kind = 'grid';
    else if (d.kind === 'other' && d.options.length) d.kind = 'single';
    if (d.kind === 'grid') d.options = d.scale;
  }
  return drafts;
}

function parseTabQuestionnaire(text: string): Draft[] {
  const lines = text.split(/\r?\n/);
  // Spreadsheet exports can start with a table of contents listing the same questions.
  const languageHeader = lines.findIndex((line) => /^DE\/CH\tENG\tFR\b/i.test(line.trim()));
  const start = /^\s*INHALT\s*$/i.test(lines[0] ?? '') && languageHeader >= 0 ? languageHeader + 1 : 0;
  const drafts = new Map<string, Draft>();
  let section = '';
  let current: Draft | null = null;
  let sequences: AnswerOption[][] = [];
  let binaryColumns = false;
  let externalList = false;

  const finish = () => {
    if (!current) return;
    if (current.kind === 'grid') {
      if (sequences.length > 1) {
        for (const item of sequences[0]) current.items.set(item.code, item.label);
        current.options = sequences.at(-1) ?? [];
      } else if (!binaryColumns) {
        current.options = sequences[0] ?? [];
      }
    } else if (current.kind !== 'number') {
      current.options = externalList ? [] : sequences[0] ?? [];
      if (current.kind === 'other' && current.options.length) current.kind = 'single';
    }
    current.externalOptions = externalList;
    if (!drafts.has(current.code)) drafts.set(current.code, current);
  };

  for (const raw of lines.slice(start)) {
    const parts = raw.split('\t').map((part) => part.trim());
    const first = parts[0];
    if (!first) continue;

    if (/^DISP\b/i.test(first) || /^DE\/CH$/i.test(first) ||
      (/^[A-Z]{1,3}$/.test(first) && /liste/i.test(parts[1] ?? ''))) {
      finish();
      current = null;
      continue;
    }
    if (/^(EA|MA|SM)\d+$/i.test(first)) {
      if (current) {
        if (/^MA/i.test(first)) current.kind = 'multi';
        else if (/^SM/i.test(first)) current.kind = 'grid';
        else if (current.kind === 'other') current.kind = 'single';
      }
      continue;
    }
    if (/^[A-Z]{1,3}\d{1,2}$/.test(first) && parts[1] && !parts[1].startsWith('//')) {
      finish();
      current = {
        code: first, label: clean(parts[1]), text: '', section: section || `Block ${first.replace(/\d+$/, '')}`,
        kind: 'other', options: [], items: new Map(), scale: [], tabular: true,
      };
      sequences = [];
      binaryColumns = /\b0\s*\/\s*1\b/.test(parts.slice(2).join(' '));
      current.binaryColumns = binaryColumns;
      externalList = false;
      continue;
    }
    if (/^[A-ZÄÖÜ][A-ZÄÖÜ\s/-]{2,}$/.test(first) && (parts.length === 1 || /kommentare/i.test(parts[1] ?? ''))) {
      finish();
      current = null;
      section = first;
      continue;
    }
    if (!current) continue;
    if (/numeric entry field|Zahlenfeld|EINGABEFELD Zahl/i.test(raw)) current.kind = 'number';
    if (first.startsWith('//')) continue;
    if (/^(?:Masterliste?|Liste)\b/i.test(first)) {
      externalList = true;
      continue;
    }
    const codeIndex = CODE.test(first) ? 0 : CODE.test(parts[1] ?? '') ? 1 : -1;
    if (codeIndex >= 0) {
      const code = parts[codeIndex].replace('.', '');
      const label = clean(parts[codeIndex + 1] ?? '') || code;
      let sequence = sequences.at(-1);
      if (!sequence || sequence.some((item) => item.code === code)) {
        sequence = [];
        sequences.push(sequence);
      }
      sequence.push({ code, label });
    } else if (!current.text && !/^DISP\b/i.test(first)) {
      current.text = clean(first);
    }
  }
  finish();
  return [...drafts.values()];
}

/** Joins the questionnaire with the real columns. Columns without a question go to `other`. */
export function buildCatalog(questionnaire: string, columns: string[]): Catalog {
  const drafts = parseQuestionnaire(questionnaire);
  const claimed = new Set<string>();
  const weights = columns.filter((c) => WEIGHT.test(c));
  weights.forEach((w) => claimed.add(w));

  const questions: CatalogQuestion[] = drafts.map(({ items, scale: _scale, tabular, externalOptions, binaryColumns, ...d }) => {
    const own = columns.filter((col) => {
      const byCode = col.toUpperCase() === d.code || col.toUpperCase().startsWith(`${d.code}_`);
      const byLabel = col.trim().toLowerCase() === d.label.trim().toLowerCase();
      return !claimed.has(col) && (byCode || byLabel) && !/_TXT$/i.test(col);
    });
    own.forEach((col) => claimed.add(col));
    return {
      ...d,
      ...(tabular && (d.kind === 'number' || (d.kind === 'single' && externalOptions) ||
        own.some((name) => /^\d+_\d+(?:_|$)/.test(name.slice(d.code.length + 1))) ||
        (binaryColumns && own.some((name) => !/^\d+$/.test(name.slice(d.code.length + 1)))))
        ? { crossTabUnsupported: true } : {}),
      // A question whose answers sit in one 0/1 column per option is multiple choice.
      kind: binaryColumns && own.length > 1 ? 'multi' :
        d.kind === 'single' && own.length > 1 && !own.includes(d.code) ? 'multi' : d.kind,
      columns: own.map((name) => {
        const suffix = name.toUpperCase().startsWith(`${d.code}_`) ? name.slice(d.code.length + 1) : '';
        const item = tabular && suffix.includes('_') ? '' : suffix.split('_').pop() ?? '';
        const option = d.options.find((o) => o.code === item);
        return { name, label: items.get(item) ?? option?.label ?? (tabular && suffix ? name : d.label) };
      }),
    };
  });

  const used = questions.filter((q) => q.columns.length);
  const sections = [...new Set(used.map((q) => q.section).filter(Boolean))];
  // rec_age and similar derived columns: keep them findable.
  const other = columns.filter((c) => !claimed.has(c));
  return { sections, questions: used, weights, other };
}
