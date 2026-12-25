import { looksOf, sectionTone, splitCodes, variableIcon } from './variable-style';
import type { Catalog } from './questionnaire';

const q = (code: string, label: string, section: string, kind: Catalog['questions'][number]['kind'] = 'single') => ({
  code,
  label,
  text: '',
  section,
  kind,
  options: [],
  columns: [{ name: code, label }],
});

const catalog: Catalog = {
  sections: ['SCREENING', 'EINSTELLUNGEN', 'NACHHALTIGKEIT'],
  questions: [
    q('A1', 'Alter', 'SCREENING', 'number'),
    q('A2', 'Geschlecht', 'SCREENING'),
    q('B6', 'Kanalnutzung allgemein', 'EINSTELLUNGEN', 'grid'),
    q('C9', 'Nachhaltiges Verhalten', 'NACHHALTIGKEIT', 'multi'),
  ],
  weights: [],
  other: [],
};

describe('variable style', () => {
  it('gives each section its own tone and wraps after eight', () => {
    expect(sectionTone(0)).toBe(1);
    expect(sectionTone(7)).toBe(8);
    expect(sectionTone(8)).toBe(1);
    expect(sectionTone(-1)).toBe(0);
  });

  it('picks icons by keyword first, then by kind', () => {
    expect(variableIcon({ label: 'Alter', kind: 'number' })).toBe('calendar');
    expect(variableIcon({ label: 'Wechselintention Retrospektiv TK', kind: 'single' })).toBe('repeat');
    expect(variableIcon({ label: 'Ökostrombezug', kind: 'single' })).toBe('leaf');
    expect(variableIcon({ label: 'Etwas Neues', kind: 'grid' })).toBe('grid');
    expect(variableIcon({ label: 'Etwas Neues', kind: 'number' })).toBe('hash');
  });

  it('shares one tone within a section', () => {
    const looks = looksOf(catalog);
    expect(looks.get('A1')?.tone).toBe(looks.get('A2')?.tone);
    expect(looks.get('B6')?.tone).not.toBe(looks.get('A1')?.tone);
    expect(looks.get('C9')?.tone).toBe(3);
  });

  it('splits known codes out of a text and leaves unknown ones', () => {
    const parts = splitCodes('Kreuztabelle: A2 × B6 · Z9', looksOf(catalog));
    expect(parts.map((p) => (p.kind === 'code' ? `[${p.look.code}]` : p.text)).join('')).toBe('Kreuztabelle: [A2] × [B6] · Z9');
  });
});
