import { ChangeDetectionStrategy, Component, ElementRef, input, viewChild } from '@angular/core';
import { DsButton, DsIcon } from '@leanscope/app-kit-angular/design-system';

/**
 * "Fragebogen": the questionnaire text exactly as the data server extracted it from the uploaded
 * document. The variable catalog is parsed from this text, so it shows why a variable looks as it does.
 */
@Component({
  selector: 'app-questionnaire-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DsButton, DsIcon],
  template: `
    <dialog #dialog aria-labelledby="questionnaire-title" (click)="backdrop($event)">
      <header class="head">
        <h2 id="questionnaire-title"><ds-icon name="book" /> Fragebogen</h2>
        <div class="actions">
          <button ds-button variant="secondary" size="sm" type="button" [disabled]="!text()" (click)="download()">
            <ds-icon name="download" /> Herunterladen
          </button>
          <button ds-button variant="ghost" size="icon" type="button" aria-label="Schließen" (click)="close()"><ds-icon name="close" /></button>
        </div>
      </header>
      <p class="note">Text, den der Datenserver aus dem hochgeladenen Fragebogen gelesen hat. Daraus entstehen die Variablen links.</p>
      @if (text()) {
        <pre>{{ text() }}</pre>
      } @else {
        <p class="empty">Für dieses Projekt ist kein Fragebogen hinterlegt.</p>
      }
    </dialog>
  `,
  styles: `
    dialog {
      width: min(56rem, calc(100vw - 2 * var(--space-5)));
      max-height: calc(100vh - 2 * var(--space-5));
      padding: var(--space-4) var(--space-5) var(--space-5);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      background: var(--color-surface);
      color: var(--color-text);
      box-shadow: var(--elevation-2);
    }
    dialog[open] {
      display: flex;
      flex-direction: column;
      gap: var(--space-3);
    }
    .head,
    .actions {
      display: flex;
      gap: var(--space-2);
      align-items: center;
    }
    .head {
      justify-content: space-between;
    }
    h2 {
      display: flex;
      gap: var(--space-2);
      align-items: center;
      margin: 0;
      font-size: var(--text-md);
    }
    .note,
    .empty {
      margin: 0;
      color: var(--color-muted);
      font-size: var(--text-xs);
    }
    pre {
      flex: 1;
      min-height: 0;
      margin: 0;
      overflow: auto;
      padding: var(--space-3);
      border-radius: var(--radius-sm);
      background: var(--color-surface-sunken);
      font-size: var(--text-xs);
      white-space: pre-wrap;
    }
  `,
})
export class QuestionnaireDialog {
  readonly text = input.required<string>();
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  open(): void {
    this.dialog().nativeElement.showModal();
  }

  protected close(): void {
    this.dialog().nativeElement.close();
  }

  /** A click on the dialog element itself (not its content) is a click on the backdrop. */
  protected backdrop(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) this.close();
  }

  protected download(): void {
    const url = URL.createObjectURL(new Blob([this.text()], { type: 'text/markdown;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'fragebogen.md';
    a.click();
    URL.revokeObjectURL(url);
  }
}
