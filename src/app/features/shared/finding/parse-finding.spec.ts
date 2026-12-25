import { parseAnswer } from './parse-finding';

const finding = {
  v: 1,
  title: 'Wechsel nach Medien',
  takeaway: 'Portal-Nutzer wechseln eher.',
  recommendation: null,
  chart: {
    kind: 'groupedBar',
    unit: 'percent',
    x: { variable: 'B6', label: 'Medien', categories: ['TV', 'Social'] },
    series: [
      { name: 'ja', values: [20, 40.5] },
      { name: 'kaputt', values: [1] },
    ],
  },
  table: { columns: ['Medium', 'ja'], rows: [['TV', 20]] },
  population: { description: 'Alle', n: 100, filters: [{ variable: 'rec_age', label: 'Alter', values: ['<40'] }] },
  variables: [{ column: 'B6_1', label: 'TV', role: 'row' }],
  source: { tables: ['t'], columns: ['B6_1'], query: 'SELECT 1 LIMIT 1' },
  weight: { column: 'gewicht', mean: 1, note: 'Standard' },
};

describe('parseAnswer', () => {
  it('splits text and a finding block', () => {
    const parsed = parseAnswer(`Kurze Antwort.\n\n\`\`\`finding\n${JSON.stringify(finding)}\n\`\`\``);
    expect(parsed.text).toBe('Kurze Antwort.');
    expect(parsed.problem).toBeNull();
    expect(parsed.finding?.title).toBe('Wechsel nach Medien');
    expect(parsed.finding?.weight).toEqual({ column: 'gewicht', mean: 1, note: 'Standard' });
  });

  it('drops series that do not have one value per category', () => {
    const parsed = parseAnswer(`\`\`\`finding\n${JSON.stringify(finding)}\n\`\`\``);
    expect(parsed.finding?.chart?.series.map((s) => s.name)).toEqual(['ja']);
  });

  it('accepts a json block with v: 1', () => {
    const parsed = parseAnswer(`Text\n\`\`\`json\n${JSON.stringify(finding, null, 2)}\n\`\`\``);
    expect(parsed.finding?.takeaway).toBe('Portal-Nutzer wechseln eher.');
  });

  it('ignores json blocks that are not findings', () => {
    const parsed = parseAnswer('Text\n```json\n{"a": 1}\n```');
    expect(parsed.finding).toBeNull();
    expect(parsed.text).toContain('{"a": 1}');
  });

  it('accepts untagged, uppercase and indented-close blocks', () => {
    const json = JSON.stringify(finding, null, 2);
    for (const answer of [`Text\n\`\`\`\n${json}\n\`\`\``, `Text\n\`\`\`JSON\n${json}\n\`\`\``, `Text\n\`\`\`finding\n${json}\n  \`\`\``]) {
      const parsed = parseAnswer(answer);
      expect(parsed.finding?.title).toBe('Wechsel nach Medien');
      expect(parsed.text).toBe('Text');
    }
  });

  it('accepts a block without closing fence and with trailing commas', () => {
    const json = JSON.stringify(finding, null, 2).replace(/\n}$/, ',\n}');
    const parsed = parseAnswer(`Text\n\n\`\`\`json\n${json}`);
    expect(parsed.finding?.title).toBe('Wechsel nach Medien');
    expect(parsed.text).toBe('Text');
  });

  it('recovers a block cut off by the output limit', () => {
    const json = JSON.stringify(finding, null, 2);
    const cutAt = json.indexOf('"source"') + '"source": {\n    "tab'.length;
    const parsed = parseAnswer(`Text\n\n\`\`\`finding\n${json.slice(0, cutAt)}`);
    expect(parsed.problem).toBeNull();
    expect(parsed.text).toBe('Text');
    expect(parsed.finding?.title).toBe('Wechsel nach Medien');
    expect(parsed.finding?.chart).not.toBeNull();
    expect(parsed.finding?.chart).toEqual(parseAnswer(`\`\`\`finding\n${json}\n\`\`\``).finding?.chart);
  });

  it('hides a broken untagged finding instead of showing raw JSON', () => {
    const parsed = parseAnswer('Text\n```\n{"v": 1, "takeaway": "Er sagt "nein"" }\n```');
    expect(parsed.finding).toBeNull();
    expect(parsed.text).toBe('Text');
    expect(parsed.problem).toContain('JSON');
  });

  it('keeps other code blocks such as SQL', () => {
    const parsed = parseAnswer('Text\n```sql\nSELECT 1 LIMIT 1\n```');
    expect(parsed.finding).toBeNull();
    expect(parsed.text).toContain('SELECT 1');
  });

  it('reports a broken finding block and keeps the text', () => {
    const parsed = parseAnswer('Text\n```finding\n{"v": 1, broken\n```');
    expect(parsed.finding).toBeNull();
    expect(parsed.text).toBe('Text');
    expect(parsed.problem).toContain('JSON');
  });

  it('returns the plain text when there is no block', () => {
    expect(parseAnswer('  Welche Gewichtung soll ich nehmen?  ')).toEqual({
      text: 'Welche Gewichtung soll ich nehmen?',
      finding: null,
      problem: null,
    });
  });

  it('leaves the chart out when categories are empty', () => {
    const empty = { ...finding, chart: { ...finding.chart, x: { ...finding.chart.x, categories: [] } } };
    expect(parseAnswer(`\`\`\`finding\n${JSON.stringify(empty)}\n\`\`\``).finding?.chart).toBeNull();
  });
});
