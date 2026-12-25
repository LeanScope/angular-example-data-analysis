import type { CatalogQuestion } from '../../shared/data/questionnaire';
import { aboutVariable, byFilter, byVariable, narrow } from './compose';

const q = (label: string, code = 'D20'): CatalogQuestion => ({ code, label, text: '', section: '', kind: 'single', options: [], columns: [] });

describe('compose', () => {
  it('phrases refinements in German with the question code', () => {
    expect(byVariable(null, q('Energietarif', 'D16'))).toBe('Bitte zusätzlich nach Energietarif (D16) aufschlüsseln.');
    expect(byFilter('Mediennutzung', q('Alter', 'A1'), [{ code: '1', label: 'unter 40' }])).toBe(
      'Zu „Mediennutzung“: Dieselbe Auswertung nur für Alter (A1) = unter 40.',
    );
    expect(aboutVariable(q('Plan PKW-Kauf', 'F31'))).toContain('(F31)');
  });

  it('never exceeds 500 characters', () => {
    const long = 'x'.repeat(700);
    const options = Array.from({ length: 12 }, (_, i) => ({ code: String(i), label: long }));
    expect(byFilter(long, q(long), options).length).toBeLessThanOrEqual(500);
    expect(byVariable(long, q(long)).length).toBeLessThanOrEqual(500);
  });
});

describe('narrow', () => {
  const sex: CatalogQuestion = { ...q('Geschlecht', 'S1') };
  const age: CatalogQuestion = { ...q('Alter', 'A1') };
  const w = { code: '2', label: 'weiblich' };
  const d = { code: '3', label: 'divers' };
  const young = { code: '1', label: '18–29 Jahre' };
  const base = 'Wie hängt die Mediennutzung mit dem Anbieterwechsel zusammen?';

  it('starts a question when the draft is empty', () => {
    expect(narrow('  ', sex, w)).toBe('Wie viele Befragte haben bei Geschlecht (S1) „weiblich“ angegeben?');
  });

  it('adds values of the same variable to the start question instead of a clause', () => {
    const land = q('Bundesland', 'A4');
    let t = narrow('', land, { code: '2', label: 'Bayern' });
    t = narrow(t, land, { code: '3', label: 'Berlin' });
    expect(t).toBe('Wie viele Befragte haben bei Bundesland (A4) „Bayern“ oder „Berlin“ angegeben?');
    t = narrow(t, land, { code: '4', label: 'Brandenburg' });
    expect(t).toBe('Wie viele Befragte haben bei Bundesland (A4) „Bayern“, „Berlin“ oder „Brandenburg“ angegeben?');
    expect(narrow(t, land, { code: '2', label: 'Bayern' })).toBe(t);
    // Another variable still narrows with a clause.
    expect(narrow(t, sex, w)).toBe(
      'Wie viele Befragte haben bei Bundesland (A4) „Bayern“, „Berlin“ oder „Brandenburg“ angegeben [bei Geschlecht (S1): weiblich]?',
    );
  });

  it('adds a clause before the question mark', () => {
    expect(narrow(base, sex, w)).toBe('Wie hängt die Mediennutzung mit dem Anbieterwechsel zusammen [bei Geschlecht (S1): weiblich]?');
    expect(narrow('Zeige die Mediennutzung', sex, w)).toBe('Zeige die Mediennutzung [bei Geschlecht (S1): weiblich]');
  });

  it('merges values of the same variable and adds other variables', () => {
    const one = narrow(base, sex, w);
    const two = narrow(one, sex, d);
    expect(two).toContain('[bei Geschlecht (S1): weiblich oder divers]?');
    const three = narrow(two, age, young);
    expect(three).toContain('[bei Geschlecht (S1): weiblich oder divers; Alter (A1): 18–29 Jahre]?');
  });

  it('leaves the draft unchanged for a value that is already there', () => {
    const one = narrow(base, sex, w);
    expect(narrow(one, sex, w)).toBe(one);
  });

  it('keeps text the user typed after the clause', () => {
    const one = narrow(base, sex, w).replace('?', ', bitte als Prozent?');
    expect(narrow(one, age, young)).toBe(
      'Wie hängt die Mediennutzung mit dem Anbieterwechsel zusammen [bei Geschlecht (S1): weiblich; Alter (A1): 18–29 Jahre], bitte als Prozent?',
    );
  });

  it('falls back to the short form, then refuses, to stay within 500 characters', () => {
    const long = 'x'.repeat(450) + '?';
    const out = narrow(long, q('Sehr lange Bezeichnung der Variable', 'D20'), w);
    expect(out.length).toBeLessThanOrEqual(500);
    expect(out).toContain('[bei D20: weiblich]');
    const full = 'x'.repeat(495) + '?';
    expect(narrow(full, sex, w)).toBe(full);
  });
});
