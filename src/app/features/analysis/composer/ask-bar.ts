import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { DsButton, DsChip, DsIcon } from '@leanscope/app-kit-angular/design-system';
import type { AnswerOption, CatalogQuestion } from '../../shared/data/questionnaire';
import { MAX_QUESTION } from '../state/analysis.machine';
import { narrow } from './compose';
import { VALUE_DRAG_TYPE, ValueDragService } from './value-drag.service';

/**
 * The question field. Enter sends, Shift+Enter makes a new line. Answer values dragged from the
 * catalog can be dropped on it: they narrow the draft ("[bei Geschlecht (S1): weiblich]") or start
 * a new question when the field is empty.
 */
@Component({
  selector: 'app-ask-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DsButton, DsChip, DsIcon],
  template: `
    @if (context()) {
      <div class="context">
        <ds-chip [removable]="true" removeLabel="Bezug" (removed)="clearContext.emit()"
          >Bezieht sich auf: {{ context() }}</ds-chip
        >
      </div>
    }
    <form
      #bar
      class="bar"
      [class.drop-ready]="dropReady()"
      [class.drop-over]="dropReady() && over()"
      [class.rejected]="rejected()"
      (animationend)="rejected.set(false)"
      (submit)="$event.preventDefault(); send()"
      (dragenter)="onDragOver($event)"
      (dragover)="onDragOver($event)"
      (dragleave)="onDragLeave($event, bar)"
      (drop)="onDrop($event)"
    >
      @if (dropReady()) {
        <span class="drop-label" aria-hidden="true">
          <ds-icon name="plus" />
          {{
            text().trim() ? 'Hier ablegen: Frage eingrenzen' : 'Hier ablegen: neue Frage stellen'
          }}
        </span>
      }
      <label class="sr-only" for="question">Ihre Frage an die Daten</label>
      <textarea
        #field
        id="question"
        rows="1"
        [value]="text()"
        (input)="text.set(field.value)"
        (keydown.enter)="onEnter($event)"
        [attr.maxlength]="max()"
        [disabled]="!enabled()"
        [placeholder]="enabled() ? placeholder() : 'Einen Moment …'"
      ></textarea>
      <span class="count" [class.over]="left() < 20" aria-live="polite">{{ left() }}</span>
      <button ds-button size="icon" type="submit" [disabled]="!canSend()" aria-label="Frage senden">
        <ds-icon name="send" />
      </button>
    </form>
    <span class="sr-only" aria-live="polite">{{ announce() }}</span>
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--space-2);
    }
    .context {
      display: flex;
    }
    .bar {
      display: flex;
      gap: var(--space-2);
      align-items: flex-end;
      padding: var(--space-2) var(--space-2) var(--space-2) var(--space-4);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      background: var(--color-surface);
      box-shadow: var(--elevation-2);
      position: relative;
      transition:
        border-color var(--motion-fast) var(--ease-standard),
        background-color var(--motion-fast) var(--ease-standard),
        box-shadow var(--motion-fast) var(--ease-standard);
    }
    .bar:focus-within {
      border-color: var(--color-accent);
    }
    .bar.drop-ready {
      border: 1px dashed var(--color-accent);
      background: var(--color-accent-soft);
      outline: 3px solid color-mix(in oklch, var(--color-accent) 18%, transparent);
    }
    .bar.drop-over {
      border-style: solid;
      box-shadow: var(--elevation-3);
      outline-color: color-mix(in oklch, var(--color-accent) 35%, transparent);
    }
    .drop-label {
      position: absolute;
      top: 0;
      left: var(--space-4);
      display: inline-flex;
      gap: var(--space-1);
      align-items: center;
      padding: 0 var(--space-2);
      border-radius: var(--radius-lg);
      background: var(--color-accent);
      color: var(--color-accent-contrast);
      font-size: var(--text-xs);
      font-weight: 600;
      line-height: 1.6;
      transform: translateY(-55%);
      pointer-events: none;
    }
    .bar.rejected {
      animation: shake 320ms var(--ease-standard);
    }
    @keyframes shake {
      25% {
        transform: translateX(-4px);
      }
      50% {
        transform: translateX(4px);
      }
      75% {
        transform: translateX(-2px);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .bar {
        transition: none;
      }
      .bar.rejected {
        animation: none;
      }
    }
    textarea {
      flex: 1;
      min-height: 2.25rem;
      max-height: 9rem;
      padding: var(--space-2) 0;
      border: 0;
      outline: none;
      background: transparent;
      color: var(--color-text);
      font: inherit;
      resize: none;
      field-sizing: content;
    }
    .count {
      align-self: center;
      color: var(--color-muted);
      font-size: var(--text-xs);
      font-variant-numeric: tabular-nums;
    }
    .count.over {
      color: var(--color-danger);
    }
    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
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

  private readonly field = viewChild.required<ElementRef<HTMLTextAreaElement>>('field');
  protected readonly left = computed(() => this.max() - this.text().length);
  protected readonly canSend = computed(
    () => this.enabled() && this.text().trim().length > 0 && this.left() >= 0,
  );

  private readonly injector = inject(Injector);
  private readonly drag = inject(ValueDragService);

  /** An answer value is being dragged: the bar offers itself as the drop target. */
  protected readonly dropReady = computed(() => !!this.drag.dragged() && this.enabled());
  protected readonly over = signal(false);
  protected readonly rejected = signal(false);
  protected readonly announce = signal('');

  constructor() {
    // A drag cancelled over the field leaves no dragleave behind.
    effect(() => {
      if (!this.drag.dragged()) this.over.set(false);
    });
  }

  /** Narrows the draft by one answer value (drop, or the "+" button in the catalog). */
  narrowWith(q: CatalogQuestion, o: AnswerOption): void {
    if (!this.enabled()) return;
    const next = narrow(this.text(), q, o);
    if (next === this.text()) {
      this.rejected.set(true);
      this.announce.set(`„${o.label}“ ist schon enthalten oder passt nicht mehr in die Frage.`);
      return;
    }
    this.text.set(next);
    this.announce.set(`Frage um „${o.label}“ ergänzt.`);
    this.focus();
  }

  protected onDragOver(event: DragEvent): void {
    if (!this.dropReady() || !event.dataTransfer?.types.includes(VALUE_DRAG_TYPE)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    this.over.set(true);
  }

  protected onDragLeave(event: DragEvent, bar: HTMLElement): void {
    if (!bar.contains(event.relatedTarget as Node | null)) this.over.set(false);
  }

  protected onDrop(event: DragEvent): void {
    // Always stop the textarea from inserting the plain-text fallback.
    event.preventDefault();
    this.over.set(false);
    const v = this.drag.dragged();
    this.drag.end();
    if (v) this.narrowWith(v.q, v.o);
  }

  /** Focuses the field after the next render, with the caret at the end of the text. */
  focus(): void {
    afterNextRender(
      () => {
        const el = this.field().nativeElement;
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      },
      { injector: this.injector },
    );
  }

  protected onEnter(event: Event): void {
    if ((event as KeyboardEvent).shiftKey) return;
    event.preventDefault();
    this.send();
  }

  protected send(): void {
    if (!this.canSend()) return;
    this.ask.emit(this.text().trim());
    this.text.set('');
  }
}
