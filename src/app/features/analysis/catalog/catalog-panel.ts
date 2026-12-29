import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { DsButton, DsCodePill, DsIcon, DsSearchField, DsSkeleton } from '@leanscope/app-kit-angular/design-system';
import { CatalogService } from '../../shared/data/catalog.service';
import type { AnswerOption, CatalogQuestion } from '../../shared/data/questionnaire';
import { VariableStyleService } from '../../shared/data/variable-style';
import { aboutVariable, byFilter, byVariable } from '../composer/compose';
import { type DraggedValue, ValueDragService } from '../composer/value-drag.service';
import { QuestionnaireDialog } from './questionnaire-dialog';

const KIND: Record<CatalogQuestion['kind'], string> = {
  single: 'Einfachauswahl',
  multi: 'Mehrfachauswahl',
  grid: 'Skala / Matrix',
  number: 'Zahl',
  other: 'Sonstige',
};

/**
 * Datensatz-Überblick: every question of the survey, grouped by section, searchable. A question
 * opens to show its answers; from there Marlene asks about it, or refines the selected finding.
 */
@Component({
  selector: 'app-catalog-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DsButton, DsCodePill, DsIcon, DsSearchField, DsSkeleton, QuestionnaireDialog],
  templateUrl: './catalog-panel.html',
  styleUrl: './catalog-panel.scss',
})
export class CatalogPanel {
  protected readonly catalog = inject(CatalogService);
  protected readonly style = inject(VariableStyleService);
  /** Title of the finding being refined, or null. */
  readonly refineTitle = input<string | null>(null);
  readonly enabled = input(true);
  readonly ask = output<string>();
  /** "+" next to an answer value: narrow the question being typed by it. */
  readonly narrow = output<DraggedValue>();
  protected readonly drag = inject(ValueDragService);

  protected readonly query = signal('');
  protected readonly openCode = signal<string | null>(null);
  protected readonly picked = signal<Set<string>>(new Set());
  protected readonly kind = KIND;

  protected readonly groups = computed(() => {
    const cat = this.catalog.catalog();
    if (!cat) return [];
    const q = this.query().trim().toLowerCase();
    const match = (x: CatalogQuestion) =>
      !q ||
      x.code.toLowerCase().includes(q) ||
      x.label.toLowerCase().includes(q) ||
      x.text.toLowerCase().includes(q) ||
      x.columns.some((c) => c.label.toLowerCase().includes(q));
    return cat.sections
      .map((section) => ({ section, questions: cat.questions.filter((x) => x.section === section && match(x)) }))
      .filter((g) => g.questions.length);
  });

  protected readonly count = computed(() => this.catalog.catalog()?.questions.length ?? 0);

  constructor() {
    void this.catalog.load();
  }

  protected displayLabel(label: string): string {
    if (label !== label.toLocaleUpperCase('de-DE')) return label;
    return label.toLocaleLowerCase('de-DE').replace(
      /\p{L}[\p{L}\p{M}]*/gu,
      (word) => word.replace(/^\p{L}/u, (letter) => letter.toLocaleUpperCase('de-DE')),
    );
  }

  protected toggle(code: string): void {
    this.openCode.update((c) => (c === code ? null : code));
    this.picked.set(new Set());
  }

  protected togglePick(code: string): void {
    this.picked.update((s) => {
      const next = new Set(s);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  }

  protected askAbout(q: CatalogQuestion): void {
    this.ask.emit(aboutVariable(q));
  }

  protected breakDown(q: CatalogQuestion): void {
    this.ask.emit(byVariable(this.refineTitle(), q));
  }

  protected filter(q: CatalogQuestion): void {
    const values: AnswerOption[] = q.options.filter((o) => this.picked().has(o.code));
    if (values.length) this.ask.emit(byFilter(this.refineTitle(), q, values));
  }

  protected retry(): void {
    void this.catalog.load();
  }
}
