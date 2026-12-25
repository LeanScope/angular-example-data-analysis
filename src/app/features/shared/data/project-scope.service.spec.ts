import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SessionToken } from '../session-token';
import { DataMcpClient } from './data-mcp.client';
import { ProjectScopeService } from './project-scope.service';

function setup(initialToken: string, tables: Record<string, Promise<string>>) {
  const token = signal(initialToken);
  TestBed.configureTestingModule({
    providers: [
      { provide: SessionToken, useValue: { token: token.asReadonly() } },
      { provide: DataMcpClient, useValue: { getTableName: () => tables[token()] ?? Promise.reject(new Error('down')) } },
    ],
  });
  const service = TestBed.inject(ProjectScopeService);
  TestBed.tick();
  return { service, token };
}

describe('ProjectScopeService', () => {
  it('is null without a token', async () => {
    const { service } = setup('', {});
    expect(await service.ready()).toBeNull();
    expect(service.scope()).toBeNull();
  });

  it('follows the table name of the session and resets on a new token', async () => {
    const { service, token } = setup('t1', { t1: Promise.resolve('kunde_a'), t2: Promise.resolve('kunde_b') });
    expect(await service.ready()).toBe('kunde_a');
    expect(service.scope()).toBe('kunde_a');
    token.set('t2');
    TestBed.tick();
    expect(service.scope()).toBeNull();
    expect(await service.ready()).toBe('kunde_b');
  });

  it('ignores a late answer for an old token', async () => {
    let finish!: (name: string) => void;
    const slow = new Promise<string>((resolve) => (finish = resolve));
    const { service, token } = setup('t1', { t1: slow, t2: Promise.resolve('kunde_b') });
    token.set('t2');
    TestBed.tick();
    expect(await service.ready()).toBe('kunde_b');
    finish('kunde_a');
    await slow;
    await Promise.resolve();
    expect(service.scope()).toBe('kunde_b');
  });

  it('stays null when the data server fails and asks again later', async () => {
    const tables: Record<string, Promise<string>> = {};
    const { service } = setup('t1', tables);
    expect(await service.ready()).toBeNull();
    tables['t1'] = Promise.resolve('kunde_a');
    expect(await service.ready()).toBe('kunde_a');
  });
});
