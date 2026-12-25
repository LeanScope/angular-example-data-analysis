import { Injectable, computed, inject } from '@angular/core';
import { CatalogService } from './catalog.service';
import type { Catalog, CatalogQuestion } from './questionnaire';

// How a survey variable looks wherever it appears: a section colour for its code pill and an
// outline icon. Both are derived from the catalog, so an uploaded dataset gets them too.

export const SECTION_TONES = 8;

/** Section colour slot (1 … 8) by the section's position in the questionnaire. */
export function sectionTone(sectionIndex: number): number {
  return sectionIndex < 0 ? 0 : (sectionIndex % SECTION_TONES) + 1;
}

// First match wins, so the more telling words come first ("Wechselintention TK" → repeat).
const ICON_RULES: [RegExp, string][] = [
  [/^alter\b/i, 'calendar'],
  [/geschlecht/i, 'user'],
  [/entscheider/i, 'briefcase'],
  [/bundesland|gemeinde|region|\bort\b/i, 'map-pin'],
  [/wechsel/i, 'repeat'],
  [/kan(al|äle)/i, 'message'],
  [/nps|zufriedenheit|empfehl/i, 'thumbs-up'],
  [/dauer/i, 'clock'],
  [/kundenstatus|kundentyp/i, 'user'],
  [/information/i, 'book'],
  [/kriterien/i, 'check-square'],
  [/nachhaltig|öko|umwelt/i, 'leaf'],
  [/einstellung|abwägung/i, 'sliders'],
  [/marke/i, 'star'],
  [/auto|pkw|antrieb|lade|mobil/i, 'car'],
  [/energie|strom|gas\b/i, 'zap'],
  [/telekommunikation|\btk\b|gerät|handy|mobilfunk/i, 'smartphone'],
  [/hh-größe|haushalt/i, 'users'],
  [/wohn/i, 'home'],
  [/schul|bildung|abschluss/i, 'graduation'],
  [/einkommen|preis|kosten/i, 'euro'],
];

const KIND_ICON: Record<CatalogQuestion['kind'], string> = {
  single: 'list',
  multi: 'check-square',
  grid: 'grid',
  number: 'hash',
  other: 'help',
};

/** An outline icon for a question: by keyword in its label, else by its kind. */
export function variableIcon(q: Pick<CatalogQuestion, 'label' | 'kind'>): string {
  return ICON_RULES.find(([re]) => re.test(q.label))?.[1] ?? KIND_ICON[q.kind];
}

export interface VariableLook {
  code: string;
  label: string;
  tone: number;
  icon: string;
}

/** Look of every question, by code. */
export function looksOf(catalog: Catalog): Map<string, VariableLook> {
  const map = new Map<string, VariableLook>();
  for (const q of catalog.questions) {
    map.set(q.code, { code: q.code, label: q.label, tone: sectionTone(catalog.sections.indexOf(q.section)), icon: variableIcon(q) });
  }
  return map;
}

export type TextPart = { kind: 'text'; text: string } | { kind: 'code'; look: VariableLook };

const CODE_IN_TEXT = /\b([A-Z]\d{1,2})\b/g;

/** Splits a text into plain parts and known variable codes ("Kreuztabelle: A2 × B6"). */
export function splitCodes(text: string, looks: Map<string, VariableLook>): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const m of text.matchAll(CODE_IN_TEXT)) {
    const look = looks.get(m[1]);
    if (!look) continue;
    if (m.index > last) parts.push({ kind: 'text', text: text.slice(last, m.index) });
    parts.push({ kind: 'code', look });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ kind: 'text', text: text.slice(last) });
  return parts;
}

/** Variable looks for the current catalog, plus lookups by code and by column. */
@Injectable({ providedIn: 'root' })
export class VariableStyleService {
  private readonly catalog = inject(CatalogService);

  readonly looks = computed(() => {
    const cat = this.catalog.catalog();
    return cat ? looksOf(cat) : new Map<string, VariableLook>();
  });

  byCode(code: string): VariableLook | null {
    return this.looks().get(code) ?? null;
  }

  /** The question a column belongs to, e.g. `B6_3` → B6. */
  byColumn(column: string): VariableLook | null {
    const q = this.catalog.byColumn().get(column);
    return q ? this.byCode(q.code) : null;
  }

  /** Distinct looks for a list of columns, in order. */
  forColumns(columns: readonly string[]): VariableLook[] {
    const seen = new Set<string>();
    const out: VariableLook[] = [];
    for (const c of columns) {
      const look = this.byColumn(c);
      if (look && !seen.has(look.code)) {
        seen.add(look.code);
        out.push(look);
      }
    }
    return out;
  }

  split(text: string): TextPart[] {
    return splitCodes(text, this.looks());
  }
}
