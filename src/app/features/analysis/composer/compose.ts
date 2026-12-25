import type { AnswerOption, CatalogQuestion } from '../../shared/data/questionnaire';
import { MAX_QUESTION } from '../state/analysis.machine';

// Builds the follow-up questions the app sends when Marlene refines a finding. Labels are shortened
// to fit the choreo's Message facet.

const cut = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, n - 1).trimEnd()}…`);

function about(title: string | null): string {
  return title ? `Zu „${cut(title, 50)}“: ` : '';
}

export function fit(text: string): string {
  return cut(text.replace(/\s+/g, ' ').trim(), MAX_QUESTION);
}

/** "+ Variable": break the finding down by another question. */
export function byVariable(title: string | null, q: CatalogQuestion): string {
  return fit(`${about(title)}Bitte zusätzlich nach ${cut(q.label, 60)} (${q.code}) aufschlüsseln.`);
}

/** Filter: same analysis for a subgroup. */
export function byFilter(title: string | null, q: CatalogQuestion, values: AnswerOption[]): string {
  const list = values.map((v) => cut(v.label, 30)).join(', ');
  return fit(`${about(title)}Dieselbe Auswertung nur für ${cut(q.label, 40)} (${q.code}) = ${list}.`);
}

/** A start question about one variable. */
export function aboutVariable(q: CatalogQuestion): string {
  return fit(`Wie verteilen sich die Antworten auf ${cut(q.label, 80)} (${q.code})?`);
}

// --- Narrowing a draft with a dragged answer value ---------------------------------------------
// The draft keeps one clause "[bei Geschlecht (S1): weiblich oder divers; Alter (A1): 18–29]"
// before its final "?". Each dropped value is merged into that clause.

interface Segment {
  /** "Geschlecht (S1)" or just "S1" (short form). */
  head: string;
  code: string | null;
  values: string[];
}

const CLAUSE = /\s*\[bei ([^\]]*)\]/g;

function parseSegment(raw: string): Segment {
  const full = raw.match(/^(.*\(([^()]+)\)):\s(.*)$/);
  if (full) return { head: full[1], code: full[2], values: full[3].split(' oder ') };
  const short = raw.match(/^([^\s:]+):\s(.*)$/);
  if (short) return { head: short[1], code: short[1], values: short[2].split(' oder ') };
  return { head: raw, code: null, values: [] };
}

const renderSegment = (s: Segment) => (s.values.length ? `${s.head}: ${s.values.join(' oder ')}` : s.head);
const renderClause = (segs: Segment[]) => `[bei ${segs.map(renderSegment).join('; ')}]`;
const shortHead = (s: Segment): Segment => (s.code ? { ...s, head: s.code } : s);

const startHead = (q: CatalogQuestion) => `Wie viele Befragte haben bei ${cut(q.label, 60)} (${q.code}) `;
/** The start question `narrow` writes into an empty draft, up to its list of values. */
const START = /^(Wie viele Befragte haben bei .*?\(([^()]+)\) )(„[^“]*“(?:(?:, | oder )„[^“]*“)*)/;

/** „a“, „b“ oder „c“ */
function quoteList(values: string[]): string {
  const q = values.map((v) => `„${v}“`);
  return q.length < 2 ? q.join('') : `${q.slice(0, -1).join(', ')} oder ${q.at(-1)}`;
}

/**
 * Narrows the draft question by one answer value: starts a question when the draft is empty,
 * else adds or extends the "[bei …]" clause. Returns the draft unchanged when the value is already
 * there or the result would not fit into MAX_QUESTION characters.
 */
export function narrow(text: string, q: CatalogQuestion, o: AnswerOption): string {
  const value = cut(o.label, 30);
  const draft = text.trimEnd();
  if (!draft.trim()) {
    return fit(`${startHead(q)}„${cut(o.label, 40)}“ angegeben?`);
  }

  // A start question about the same variable: the value joins its list ("„Bayern“ oder „Berlin“").
  const start = draft.match(START);
  if (start && start[2] === q.code) {
    const values = [...start[3].matchAll(/„([^“]*)“/g)].map((m) => m[1]);
    const label = cut(o.label, 40);
    if (values.includes(label)) return text;
    const out = `${start[1]}${quoteList([...values, label])}${draft.slice(start[0].length)}`;
    return out.length <= MAX_QUESTION ? out : text;
  }

  // The last clause in the draft is the one we shape.
  const matches = [...draft.matchAll(CLAUSE)];
  const last = matches.at(-1);
  let before: string;
  let after: string;
  let segments: Segment[];
  if (last && last.index !== undefined) {
    before = draft.slice(0, last.index);
    after = draft.slice(last.index + last[0].length);
    segments = last[1].split('; ').map(parseSegment);
  } else {
    const m = draft.match(/^([\s\S]*?)([?.!]*)$/)!;
    before = m[1].trimEnd();
    after = m[2];
    segments = [];
  }

  const at = segments.findIndex((s) => s.code === q.code);
  let next: Segment[];
  if (at >= 0) {
    if (segments[at].values.includes(value)) return text;
    next = segments.map((s, i) => (i === at ? { ...s, values: [...s.values, value] } : s));
  } else {
    next = [...segments, { head: `${cut(q.label, 30)} (${q.code})`, code: q.code, values: [value] }];
  }

  const build = (segs: Segment[]) => `${before} ${renderClause(segs)}${after}`;
  for (const candidate of [next, next.map((s, i) => (i === next.length - 1 && at < 0 ? shortHead(s) : s)), next.map(shortHead)]) {
    const out = build(candidate);
    if (out.length <= MAX_QUESTION) return out;
  }
  return text;
}
