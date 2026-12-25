import { Injectable, computed, inject, signal } from '@angular/core';
import { DataMcpClient } from './data-mcp.client';
import { buildCatalog, type Catalog, type CatalogQuestion } from './questionnaire';

type Status = 'idle' | 'loading' | 'ready' | 'error';

/** The variable catalog of the survey (questionnaire + schema), loaded once per app run. */
@Injectable({ providedIn: 'root' })
export class CatalogService {
  private readonly mcp = inject(DataMcpClient);
  private readonly _status = signal<Status>('idle');
  private readonly _catalog = signal<Catalog | null>(null);
  private readonly _error = signal<string | null>(null);
  private readonly _questionnaire = signal('');
  private loading?: Promise<void>;

  readonly status = this._status.asReadonly();
  readonly catalog = this._catalog.asReadonly();
  readonly error = this._error.asReadonly();
  /** The questionnaire text the catalog was built from, as the data server extracted it ('' if none). */
  readonly questionnaire = this._questionnaire.asReadonly();

  /** Question by column name, e.g. `B6_3` → B6. */
  readonly byColumn = computed(() => {
    const map = new Map<string, CatalogQuestion>();
    for (const q of this._catalog()?.questions ?? []) for (const c of q.columns) map.set(c.name, q);
    return map;
  });

  load(): Promise<void> {
    this.loading ??= this.fetch();
    return this.loading;
  }

  private async fetch(): Promise<void> {
    this._status.set('loading');
    try {
      const [schema, questionnaire] = await Promise.all([this.mcp.getTableSchema(), this.mcp.getQuestionnaire()]);
      const columns = [...new Set(schema.tables.flatMap((table) =>
        [...table.columns].sort((a, b) => a.ordinalPosition - b.ordinalPosition).map((c) => c.name)
      ))];
      this._questionnaire.set(questionnaire);
      this._catalog.set(buildCatalog(questionnaire, columns));
      this._status.set('ready');
    } catch (err) {
      this._error.set(err instanceof Error ? err.message : String(err));
      this._status.set('error');
      this.loading = undefined;
    }
  }
}
