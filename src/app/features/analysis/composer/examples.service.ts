import { Injectable, inject, signal } from '@angular/core';
import { DataMcpClient } from '../../shared/data/data-mcp.client';

export interface Example {
  icon: string;
  text: string;
}

/** Marlene's four guiding questions (scenario 7124cf25), always offered. */
export const BUILT_IN_EXAMPLES: Example[] = [
  { icon: 'chart', text: 'Wie hängt die Mediennutzung mit der Einstellung zum Anbieterwechsel zusammen?' },
  { icon: 'spark', text: 'Unterscheiden sich nachhaltige Alltagsgewohnheiten nach der Nachhaltigkeitseinstellung?' },
  { icon: 'layers', text: 'Welche Kriterien bei der Wahl des Energieanbieters hängen mit der Wechselintention zusammen?' },
  { icon: 'segment', text: 'Welche Antriebsarten planen Befragte mit PKW-Kaufplänen, und wie sehen sie E-Mobilität?' },
];

/** The data server's sample questions for the project (MCP resource). */
export const EXAMPLES_URI = 'leanscope-agent-server://input_examples';

/** Reads `{ examples: [{ message }] }`; anything else gives no examples. */
export function parseExamples(text: string): string[] {
  try {
    const data = JSON.parse(text) as { examples?: { message?: unknown }[] };
    return (data.examples ?? [])
      .map((e) => (typeof e?.message === 'string' ? e.message.trim() : ''))
      .filter(Boolean);
  } catch {
    return [];
  }
}

/** Project examples first, then the built-in ones, without duplicates. */
export function mergeExamples(project: string[], builtIn: Example[] = BUILT_IN_EXAMPLES): Example[] {
  const seen = new Set<string>();
  const out: Example[] = [];
  for (const e of [...project.map((text) => ({ icon: 'message', text })), ...builtIn]) {
    const key = e.text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(e);
  }
  return out;
}

/** Sample questions: the project's own (from the data server) plus the built-in starters. */
@Injectable({ providedIn: 'root' })
export class ExamplesService {
  private readonly mcp = inject(DataMcpClient);
  private readonly _examples = signal<Example[]>(BUILT_IN_EXAMPLES);
  private loading?: Promise<void>;

  readonly examples = this._examples.asReadonly();

  load(): Promise<void> {
    this.loading ??= this.fetch();
    return this.loading;
  }

  /** After a new dataset: the project's examples may have changed. */
  reload(): Promise<void> {
    this.loading = undefined;
    return this.load();
  }

  private async fetch(): Promise<void> {
    try {
      this._examples.set(mergeExamples(parseExamples(await this.mcp.readResource(EXAMPLES_URI))));
    } catch {
      // The built-in starters stay; sample questions are a convenience, not worth an error.
      this._examples.set(BUILT_IN_EXAMPLES);
      this.loading = undefined;
    }
  }
}
