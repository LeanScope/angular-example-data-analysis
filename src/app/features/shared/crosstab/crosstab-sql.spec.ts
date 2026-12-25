import { crosstabFinding, crosstabSource, crosstabSql, filterExpr, toAggRows, type CrosstabSpec } from './crosstab-sql';
import type { TableSchema } from '../data/data-mcp.client';
import { AGE_BINS, dimensionsOf, type CodeDimension, type MultiDimension, type NumberDimension } from './dimensions';

const media: CodeDimension = {
  kind: 'code', id: 'B6_4', question: 'B6', label: 'Streaming', section: '', column: 'B6_4',
  options: [{ code: '1', label: 'täglich' }, { code: '6', label: 'nie' }],
};
const intent: CodeDimension = {
  kind: 'code', id: 'D17', question: 'D17', label: 'Wechselintention', section: '', column: 'D17',
  options: [{ code: '1', label: 'ja' }, { code: '2', label: 'nein' }],
};
const habits: MultiDimension = {
  kind: 'multi', id: 'C9', question: 'C9', label: 'Nachhaltiges Verhalten', section: '',
  columns: [{ column: 'C9_1', label: 'Ökostrom' }, { column: 'C9_2', label: 'ÖPNV' }],
};
const age: NumberDimension = { kind: 'number', id: 'A1_1', question: 'A1', label: 'Alter', section: '', column: 'A1_1', bins: AGE_BINS };

const spec = (over: Partial<CrosstabSpec> = {}): CrosstabSpec => ({ rows: media, columns: intent, filters: [], weight: 'gewicht', percentBase: 'row', ...over });

describe('crosstabSql', () => {
  it('builds a weighted, limited query on the one table', () => {
    const sql = crosstabSql(spec({ filters: [{ dimension: age, codes: ['30-39'] }] }), 'project_data_7');
    expect(sql).toContain('FROM project_data_7 WHERE');
    expect(sql).toContain(`SUM(COALESCE(NULLIF("gewicht", '')::numeric, 1))`);
    expect(sql).toContain(`"B6_4" ~ '^[0-9]+$'`);
    expect(sql).toContain(`"D17" ~ '^[0-9]+$'`);
    expect(sql).toContain(`BETWEEN 30 AND 39 THEN '30-39'`);
    expect(sql).toMatch(/LIMIT 1000$/);
  });

  it('unions one select per option for multiple choice rows', () => {
    const sql = crosstabSql(spec({ rows: habits, weight: null }), 'project_data_7');
    expect(sql.match(/UNION ALL/g)).toHaveLength(1);
    expect(sql).toContain(`CASE WHEN "C9_1" = '1' THEN 1 ELSE 0 END`);
  });

  it('refuses a table name that is not a plain identifier', () => {
    expect(() => crosstabSql(spec(), 'x; DROP TABLE y')).toThrow(/Tabellenname/);
  });

  it('quotes filter values safely', () => {
    expect(filterExpr({ dimension: intent, codes: ["1'; DROP"] })).toBe(`"D17" IN ('1''; DROP')`);
    expect(filterExpr({ dimension: habits, codes: ['C9_2'] })).toBe(`("C9_2" = '1')`);
  });

  it('joins only the partitions needed by the dimensions, filters and weight', () => {
    const column = (name: string) => ({ name, dataType: 'text', ordinalPosition: 1 });
    const tables = [
      { tableName: 'project', columns: ['id', 'B6_4'].map(column) },
      { tableName: 'part_1', columns: ['id', 'D17', 'gewicht'].map(column) },
      { tableName: 'part_2', columns: ['id', 'A1_1'].map(column) },
      { tableName: 'part_3', columns: ['id', 'unused'].map(column) },
    ];
    const schema: TableSchema = { tableName: 'project', columns: tables[0].columns, tables, joinColumn: 'id' };
    const query = spec({ filters: [{ dimension: age, codes: ['30-39'] }] });
    const source = crosstabSource(query, schema);
    expect(source.tables).toEqual(['project', 'part_1', 'part_2']);
    expect(crosstabSql(query, schema.tableName, source.from)).toContain(
      'FROM project LEFT JOIN part_1 USING ("id") LEFT JOIN part_2 USING ("id") WHERE',
    );
    expect(crosstabFinding(query, [], 'SQL', source.tables).source.tables).toEqual(source.tables);
    expect(() => crosstabSource(spec({ weight: 'missing' }), schema)).toThrow(/Spalte.*fehlt/);
  });
});

describe('crosstabFinding', () => {
  const rows = toAggRows([
    { r: '1', c: '1', w: '30', base: '30', n: '30' },
    { r: '1', c: '2', w: '10', base: '10', n: '10' },
    { r: '6', c: '1', w: '5', base: '5', n: '5' },
    { r: '6', c: '2', w: '15', base: '15', n: '15' },
  ]);

  it('computes row percentages as a 100% stack', () => {
    const f = crosstabFinding(spec(), rows, 'SQL', 'project_data_7');
    expect(f.chart?.kind).toBe('stackedBar100');
    expect(f.chart?.x.categories).toEqual(['täglich', 'nie']);
    expect(f.chart?.series).toEqual([
      { name: 'ja', values: [75, 25] },
      { name: 'nein', values: [25, 75] },
    ]);
    expect(f.population.n).toBe(60);
    expect(f.weight).toMatchObject({ column: 'gewicht', mean: 1 });
    expect(f.takeaway).toContain('„täglich“ mit 75 %');
  });

  it('computes column percentages as grouped bars', () => {
    const f = crosstabFinding(spec({ percentBase: 'column' }), rows, 'SQL', 'project_data_7');
    expect(f.chart?.kind).toBe('groupedBar');
    expect(f.chart?.series[0].values).toEqual([85.7, 14.3]);
  });

  it('shows the share with a mention for multiple choice', () => {
    const multi = toAggRows([
      { r: 'C9_1', c: 'Gesamt', w: '25', base: '100', n: '100' },
      { r: 'C9_2', c: 'Gesamt', w: '40', base: '100', n: '100' },
    ]);
    const f = crosstabFinding(spec({ rows: habits, columns: null }), multi, 'SQL', 'project_data_7');
    expect(f.chart?.series).toEqual([{ name: 'Gesamt', values: [25, 40] }]);
    expect(f.population.n).toBe(100);
    expect(f.takeaway).toContain('ÖPNV');
  });
});

describe('dimensionsOf', () => {
  it('splits grids into items and keeps multiple choice together', () => {
    const dims = dimensionsOf({
      sections: [],
      weights: [],
      other: [],
      questions: [
        { code: 'B6', label: 'Medien', text: '', section: 'S', kind: 'grid', options: [{ code: '1', label: 'oft' }], columns: [{ name: 'B6_1', label: 'TV' }, { name: 'B6_2', label: 'Radio' }] },
        { code: 'C9', label: 'Verhalten', text: '', section: 'S', kind: 'multi', options: [], columns: [{ name: 'C9_1', label: 'Öko' }] },
        { code: 'A1', label: 'Alter', text: '', section: 'S', kind: 'number', options: [], columns: [{ name: 'A1_1', label: 'Alter' }] },
      ],
    });
    expect(dims.map((d) => [d.id, d.kind, d.label])).toEqual([
      ['B6_1', 'code', 'Medien: TV'],
      ['B6_2', 'code', 'Medien: Radio'],
      ['C9', 'multi', 'Verhalten'],
      ['A1_1', 'number', 'Alter'],
    ]);
  });

  it('does not offer unsupported questions as cross-tab dimensions', () => {
    const catalog = {
      sections: [], weights: [], other: [],
      questions: [{
        code: 'C2', label: 'Matrix', text: '', section: '', kind: 'multi' as const,
        options: [], columns: [{ name: 'C2_1_2', label: 'Item' }], crossTabUnsupported: true,
      }],
    };
    expect(dimensionsOf(catalog)).toEqual([]);
  });
});
