import { TestBed } from '@angular/core/testing';
import type { CatalogQuestion } from '../../shared/data/questionnaire';
import { AskBar } from './ask-bar';
import { ValueDragService } from './value-drag.service';

const sex: CatalogQuestion = { code: 'S1', label: 'Geschlecht', text: '', section: '', kind: 'single', options: [], columns: [] };
const w = { code: '2', label: 'weiblich' };

describe('AskBar drop target', () => {
  it('lights up while a value is dragged and narrows the draft on drop', async () => {
    TestBed.configureTestingModule({ imports: [AskBar] });
    const fixture = TestBed.createComponent(AskBar);
    const bar = fixture.componentInstance;
    const drag = TestBed.inject(ValueDragService);
    bar.text.set('Wie hängt die Mediennutzung mit dem Anbieterwechsel zusammen?');
    await fixture.whenStable();
    const form = (fixture.nativeElement as HTMLElement).querySelector('form')!;
    expect(form.classList).not.toContain('drop-ready');

    drag.dragged.set({ q: sex, o: w });
    await fixture.whenStable();
    expect(form.classList).toContain('drop-ready');

    const drop = new Event('drop', { bubbles: true, cancelable: true });
    form.dispatchEvent(drop);
    await fixture.whenStable();
    expect(drop.defaultPrevented).toBe(true);
    expect(bar.text()).toBe('Wie hängt die Mediennutzung mit dem Anbieterwechsel zusammen [bei Geschlecht (S1): weiblich]?');
    expect(drag.dragged()).toBeNull();
    expect(form.classList).not.toContain('drop-ready');
  });
});
