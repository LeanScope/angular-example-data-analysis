import { TestBed } from '@angular/core/testing';
import { CatalogService } from './catalog.service';
import { DataMcpClient } from './data-mcp.client';

describe('CatalogService', () => {
  it('builds the catalog from every partition without repeating the join column', async () => {
    const column = (name: string, ordinalPosition: number) => ({ name, dataType: 'text', ordinalPosition });
    const primary = [column('id', 1), column('A1', 2)];
    const partition = [column('id', 1), column('B1', 2)];
    TestBed.configureTestingModule({
      providers: [{
        provide: DataMcpClient,
        useValue: {
          getTableSchema: async () => ({
            tableName: 'project', columns: primary, joinColumn: 'id',
            tables: [{ tableName: 'project', columns: primary }, { tableName: 'part_1', columns: partition }],
          }),
          getQuestionnaire: async () => '| 1. | TEST |\n| A1 | First |\n| B1 | Second |',
        },
      }],
    });
    const service = TestBed.inject(CatalogService);
    await service.load();
    expect(service.status()).toBe('ready');
    expect(service.catalog()?.questions.map((q) => q.columns[0].name)).toEqual(['A1', 'B1']);
    expect(service.catalog()?.other).toEqual(['id']);
  });
});
