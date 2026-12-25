import { Injectable, signal } from '@angular/core';
import type { AnswerOption, CatalogQuestion } from '../../shared/data/questionnaire';

/** One answer value of a variable, dragged from the catalog towards the question field. */
export interface DraggedValue {
  q: CatalogQuestion;
  o: AnswerOption;
}

/** Marks our drags in `dataTransfer`, so the question field ignores other drags. */
export const VALUE_DRAG_TYPE = 'application/x-mindline-value';

/**
 * The answer value being dragged right now. `dataTransfer` can't be read during `dragover`, so the
 * question field reads this signal to light up as a drop target and to preview the result.
 */
@Injectable({ providedIn: 'root' })
export class ValueDragService {
  readonly dragged = signal<DraggedValue | null>(null);

  start(event: DragEvent, value: DraggedValue): void {
    const dt = event.dataTransfer;
    if (dt) {
      dt.effectAllowed = 'copy';
      dt.setData(VALUE_DRAG_TYPE, JSON.stringify({ q: value.q.code, o: value.o.code }));
      dt.setData('text/plain', `${value.q.code} = ${value.o.label}`);
    }
    this.dragged.set(value);
  }

  end(): void {
    this.dragged.set(null);
  }
}
