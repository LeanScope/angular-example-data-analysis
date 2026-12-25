import { ChangeDetectionStrategy, Component, computed, inject, input, model, output, viewChild } from '@angular/core';
import { LsChatComposer } from '@leanscope/app-kit-angular/chat';
import type { AnswerOption, CatalogQuestion } from '../../shared/data/questionnaire';
import { MAX_QUESTION } from '../state/analysis.machine';
import { narrow } from './compose';
import { VALUE_DRAG_TYPE, ValueDragService } from './value-drag.service';

/**
 * The question field: the library's composer, plus what a dropped answer value does here. Values
 * dragged from the catalog narrow the draft ("[bei Geschlecht (S1): weiblich]") or start a new
 * question when the field is empty.
 */
@Component({
  selector: 'app-ask-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LsChatComposer],
  template: `
    <ls-chat-composer
      [(text)]="text"
      [enabled]="enabled()"
      [max]="max()"
      [placeholder]="placeholder()"
      label="Ihre Frage an die Daten"
      [context]="context() ? 'Bezieht sich auf: ' + context() : null"
      [dropActive]="!!drag.dragged()"
      [dropType]="dragType"
      [dropHint]="text().trim() ? 'Hier ablegen: Frage eingrenzen' : 'Hier ablegen: neue Frage stellen'"
      (ask)="ask.emit($event)"
      (clearContext)="clearContext.emit()"
      (dropped)="onDrop()"
    />
  `,
  styles: `
    :host {
      display: grid;
    }
  `,
})
export class AskBar {
  readonly text = model('');
  readonly enabled = input(true);
  readonly max = input(MAX_QUESTION);
  readonly context = input<string | null>(null);
  readonly placeholder = input('Was möchten Sie über die Befragten wissen?');
  readonly ask = output<string>();
  readonly clearContext = output<void>();

  protected readonly drag = inject(ValueDragService);
  protected readonly dragType = VALUE_DRAG_TYPE;
  private readonly composer = viewChild.required(LsChatComposer);

  /** Narrows the draft by one answer value (drop, or the "+" button in the catalog). */
  narrowWith(q: CatalogQuestion, o: AnswerOption): void {
    if (!this.enabled()) return;
    const next = narrow(this.text(), q, o);
    if (next === this.text()) {
      this.composer().reject(`„${o.label}“ ist schon enthalten oder passt nicht mehr in die Frage.`);
      return;
    }
    this.text.set(next);
    this.composer().announce(`Frage um „${o.label}“ ergänzt.`);
    this.focus();
  }

  /** Focuses the field after the next render, with the caret at the end of the text. */
  focus(): void {
    this.composer().focus();
  }

  protected onDrop(): void {
    const v = this.drag.dragged();
    this.drag.end();
    if (v) this.narrowWith(v.q, v.o);
  }
}
