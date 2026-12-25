import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CatalogService } from '../data/catalog.service';
import { DataMcpClient } from '../data/data-mcp.client';
import { CrosstabService } from './crosstab.service';
import type { CodeDimension } from './dimensions';

describe('CrosstabService', () => {
  it('includes all unique source tables used by the segment queries', async () => {
    const column = (name: string) => ({ name, dataType: 'text', ordinalPosition: 1 });
    const tables = [
      { tableName: 'project', columns: ['id', 'A1'].map(column) },
      { tableName: 'part_1', columns: ['id', 'B1'].map(column) },
      { tableName: 'part_2', columns: ['id', 'C1'].map(column) },
    ];
    const dim = (name: string): CodeDimension => ({
      id: name, question: name, label: name, section: '', kind: 'code', column: name,
      options: [{ code: '1', label: 'Yes' }],
    });
    const query = vi.fn(async () => [{ r: '1', c: 'Gesamt', w: '10', base: '10', n: '10' }]);
    TestBed.configureTestingModule({
      providers: [
        { provide: CatalogService, useValue: { catalog: signal(null) } },
        { provide: DataMcpClient, useValue: {
          getTableSchema: async () => ({ tableName: 'project', columns: tables[0].columns, tables, joinColumn: 'id' }),
          query,
        } },
      ],
    });
    const service = TestBed.inject(CrosstabService);
    const filter = (name: string) => ({ dimension: dim(name), codes: ['1'] });
    const finding = await service.compare(dim('A1'), [
      { name: 'All', filters: [] },
      { name: 'B', filters: [filter('B1')] },
      { name: 'B and C', filters: [filter('B1'), filter('C1')] },
    ], null);
    expect(finding.source.tables).toEqual(['project', 'part_1', 'part_2']);
    expect(query).toHaveBeenCalledTimes(3);
    expect(finding.source.query).toContain('LEFT JOIN part_2');
  });
});
