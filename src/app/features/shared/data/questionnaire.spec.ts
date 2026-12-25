import { buildCatalog } from './questionnaire';

// A made-up questionnaire in the same shape as the real one (which is customer data).
const TEXT = `
| 1. | SCREENING |

| A2 | Geschlecht |
|    | Sind Sie … |

| männlich     |  | 1. |        |
| weiblich     |  | 2. |        |
| keine Angabe |  | 99 | - ENDE |

| A3 | Entscheider |
|    | Wofür sind Sie verantwortlich? |
// PROG: Mehrfachnennungen möglich //
| Energieanbieter |  | 1. |  |
| Auto            |  | 2. |  |

| 2. | MEDIEN |

| B6 | Kanalnutzung |
|    | Wie häufig nutzen Sie …? |

| // PROG: NICHT randomisieren // | | täglich | wöchentlich | nie |
| | | 1 | 2 | 3 |
| Tageszeitung | 1. | | | |
| Social Media | 2. | | | |
`;

describe('buildCatalog', () => {
  const catalog = buildCatalog(TEXT, ['lfdn', 'A2', 'A3_1', 'A3_2', 'B6_1', 'B6_2', 'gewicht', 'rec_age']);

  it('reads sections, questions and kinds', () => {
    expect(catalog.sections).toEqual(['SCREENING', 'MEDIEN']);
    expect(catalog.questions.map((q) => [q.code, q.kind])).toEqual([
      ['A2', 'single'],
      ['A3', 'multi'],
      ['B6', 'grid'],
    ]);
  });

  it('maps answer options and grid scales', () => {
    const [a2, , b6] = catalog.questions;
    expect(a2.text).toBe('Sind Sie …');
    expect(a2.options).toContainEqual({ code: '2', label: 'weiblich' });
    expect(b6.options).toEqual([
      { code: '1', label: 'täglich' },
      { code: '2', label: 'wöchentlich' },
      { code: '3', label: 'nie' },
    ]);
  });

  it('labels item columns and keeps the rest apart', () => {
    expect(catalog.questions[2].columns).toEqual([
      { name: 'B6_1', label: 'Tageszeitung' },
      { name: 'B6_2', label: 'Social Media' },
    ]);
    expect(catalog.questions[1].columns[0]).toEqual({ name: 'A3_1', label: 'Energieanbieter' });
    expect(catalog.weights).toEqual(['gewicht']);
    expect(catalog.other).toEqual(['lfdn', 'rec_age']);
  });

  it('uses the last column suffix and question label for legacy pipe-table questions', () => {
    const question = buildCatalog(TEXT, ['B6_4_2', 'B6_8']).questions[0];
    expect(question.columns).toEqual([
      { name: 'B6_4_2', label: 'Social Media' },
      { name: 'B6_8', label: 'Kanalnutzung' },
    ]);
  });

  it('matches a dataset column named after the questionnaire question', () => {
    const catalog = buildCatalog(
      '| 1. | SOZIODEMOGRAFIE |\n| S44 | Segmente |\n| | Kundensegmente |\n| Stefan, der preisbewusste Ökopragmatiker | | 1. |',
      ['Segmente'],
    );

    expect(catalog.sections).toEqual(['SOZIODEMOGRAFIE']);
    expect(catalog.questions).toHaveLength(1);
    expect(catalog.questions[0]).toMatchObject({
      code: 'S44',
      label: 'Segmente',
      columns: [{ name: 'Segmente', label: 'Segmente' }],
    });
    expect(catalog.other).toEqual([]);
  });

  it('parses spreadsheet exports with an index, translated rows and repeated reference sheets', () => {
    const text = [
      'INHALT',
      'SCREENING',
      'S1\tGESCHLECHT',
      'S5\tPRODUKTE',
      'DE/CH\tENG\tFR (CH)',
      'SCREENING\tKommentare',
      'S1\tGESCHLECHT',
      'Sind Sie …?\tAre you …?',
      'EA1\t//PROG: single answer//',
      '1\tweiblich\tfemale',
      '2\tmännlich\tmale',
      'S2\tALTER',
      'Wie alt sind Sie?',
      '//PROG: numeric entry field//',
      'S5\tPRODUKTE',
      'Wie häufig kaufen Sie diese Produkte?',
      'SM7\t//PROG: single answer per category//',
      'x\t1\tProdukt A\tProduct A',
      '2\tProdukt B\tProduct B',
      '1\tOft\tOften',
      '2\tNie\tNever',
      'HAUPTTEIL',
      'DISP',
      'Einleitung',
      'I4\tGRÜNDE\tDatensatz: I4_<Grund>, 0/1',
      'Welche Gründe?',
      'MA1\t//PROG: multiple answers//',
      '1\tGrund A\tReason A',
      '2\tGrund B\tReason B',
      'F\tMarkenliste',
      '1\tAndere Liste',
      '2\tAndere Marke',
      'S1\tReferenzblatt',
      'Anderer Text',
    ].join('\n');
    const catalog = buildCatalog(text, ['S1', 'S2', 'S5_1', 'S5_2', 'I4_1', 'I4_2']);
    expect(catalog.sections).toEqual(['SCREENING', 'HAUPTTEIL']);
    expect(catalog.questions.map((q) => [q.code, q.kind])).toEqual([
      ['S1', 'single'], ['S2', 'number'], ['S5', 'grid'], ['I4', 'multi'],
    ]);
    expect(catalog.questions[0]).toMatchObject({
      label: 'GESCHLECHT', text: 'Sind Sie …?', options: [{ code: '1', label: 'weiblich' }, { code: '2', label: 'männlich' }],
    });
    expect(catalog.questions[1].options).toEqual([]);
    expect(catalog.questions[2]).toMatchObject({
      columns: [{ name: 'S5_1', label: 'Produkt A' }, { name: 'S5_2', label: 'Produkt B' }],
      options: [{ code: '1', label: 'Oft' }, { code: '2', label: 'Nie' }],
    });
    expect(catalog.questions[3].columns[0].label).toBe('Grund A');
    expect(catalog.questions[3].options).toHaveLength(2);
  });

  it('does not present a partial external answer list as complete', () => {
    const text = 'F1\tANBIETER\nWelche Anbieter?\nEA1\t//PROG//\nListe Anbieter\n99\tKeiner\nF\tMarkenliste\n1\tMarke A';
    const question = buildCatalog(text, ['F1']).questions[0];
    expect(question.kind).toBe('single');
    expect(question.options).toEqual([]);
    expect(question.crossTabUnsupported).toBe(true);
  });

  it('marks multidimensional spreadsheet columns as unsupported by the cross-tab builder', () => {
    const text = 'C2\tPRODUKTE\nWelche Produkte?\nMA1\t//PROG//\n1\tProdukt A';
    const question = buildCatalog(text, ['C2_1_1', 'C2_1_2']).questions[0];
    expect(question.crossTabUnsupported).toBe(true);
    expect(question.columns.map((column) => column.label)).toEqual(['C2_1_1', 'C2_1_2']);
  });

  it('keeps questions without section headings visible and matches column casing', () => {
    const catalog = buildCatalog('SD1\tALTER\nWie alt?\nEA1\t//PROG//\n1\tJa', ['sd1']);
    expect(catalog.sections).toEqual(['Block SD']);
    expect(catalog.questions[0].columns[0].name).toBe('sd1');
  });
});
