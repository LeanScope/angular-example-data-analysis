import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { LEANSCOPE_FETCH, LeanScopeLaunch, LeanScopeSessionService } from '@leanscope/app-kit-angular';
import { SessionToken } from '../session-token';
import { DataMcpClient, DataMcpError, parseRpc } from './data-mcp.client';

const GATEWAY = 'https://agents.example/api/v1/sessions/tok-1/mcp';
const sse = (message: unknown) => new Response(`event: message\ndata: ${JSON.stringify(message)}\n\n`);
const text = (id: unknown, value: string) => sse({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: value }] } });

type Body = Record<string, unknown> & { id?: unknown; method?: string };

function setup(opts: {
  servers?: { id: string; url: string }[];
  serverStatus?: number;
  respond?: (serverId: string, body: Body) => Response;
}) {
  const token = signal('tok-1');
  const calls: { url: string; init?: RequestInit }[] = [];
  TestBed.configureTestingModule({
    providers: [
      {
        provide: LeanScopeSessionService,
        useValue: { session: computed(() => ({ sessionToken: token(), controllerUrl: `https://agents.example/api/v1/sessions/${token()}` })) },
      },
      { provide: LeanScopeLaunch, useValue: { sessionUrl: signal(null), sessionToken: signal(null) } },
      { provide: SessionToken, useValue: { token: token.asReadonly() } },
      {
        provide: LEANSCOPE_FETCH,
        useValue: async (url: string, init?: RequestInit) => {
          calls.push({ url, init });
          const base = url.replace(/\/[^/]+$/, '');
          if (!init?.method) {
            return opts.serverStatus
              ? new Response('', { status: opts.serverStatus })
              : Response.json({ servers: opts.servers ?? [{ id: 'data', url: 'https://mcp.example/mcp' }] });
          }
          const serverId = decodeURIComponent(url.slice(base.length + 1));
          return (opts.respond ?? ((_, b) => text(b.id, '[]')))(serverId, JSON.parse(String(init.body)));
        },
      },
    ],
  });
  return { client: TestBed.inject(DataMcpClient), calls, token };
}

describe('DataMcpClient', () => {
  it('calls a tool through the session gateway without a bearer and parses the SSE answer', async () => {
    const { client, calls } = setup({ respond: (_, b) => text(b.id, '[{"n":"3"}]') });
    expect(await client.query('SELECT 1 LIMIT 1')).toEqual([{ n: '3' }]);
    expect(calls[0].url).toBe(GATEWAY);
    expect(calls[1].url).toBe(`${GATEWAY}/data`);
    expect((calls[1].init?.headers as Record<string, string>)['Authorization']).toBeUndefined();
    expect(JSON.parse(String(calls[1].init?.body)).params).toEqual({
      name: 'execute_readonly_query',
      arguments: { query: 'SELECT 1 LIMIT 1' },
    });
  });

  it('lists the servers once per session token', async () => {
    const { client, calls, token } = setup({});
    await client.query('SELECT 1 LIMIT 1');
    await client.query('SELECT 2 LIMIT 1');
    expect(calls.filter((c) => !c.init?.method)).toHaveLength(1);
    token.set('tok-2');
    await client.query('SELECT 3 LIMIT 1');
    expect(calls.filter((c) => !c.init?.method).map((c) => c.url)).toEqual([
      GATEWAY,
      'https://agents.example/api/v1/sessions/tok-2/mcp',
    ]);
  });

  it('picks the server that offers get_table_schema when the session knows several', async () => {
    const { client, calls } = setup({
      servers: [
        { id: 'other', url: 'https://other.example/mcp' },
        { id: 'survey', url: 'https://mcp.example/mcp' },
      ],
      respond: (id, b) =>
        b.method === 'tools/list'
          ? sse({ id: b.id, result: { tools: id === 'survey' ? [{ name: 'get_table_schema' }] : [{ name: 'x' }] } })
          : text(b.id, '{"tableName":"t1","columns":[]}'),
    });
    await client.getTableSchema();
    expect(calls.at(-1)?.url).toBe(`${GATEWAY}/survey`);
  });

  it('fails clearly when no server offers the data tools', async () => {
    const { client } = setup({ servers: [] });
    await expect(client.query('SELECT 1 LIMIT 1')).rejects.toEqual(new DataMcpError('Die Sitzung kennt keinen Datenserver.'));
  });

  it('explains gateway errors', async () => {
    const { client } = setup({ respond: () => new Response('{}', { status: 502 }) });
    await expect(client.query('SELECT 1 LIMIT 1')).rejects.toThrow(/lehnt die Anmeldung der Sitzung ab/);
  });

  it('explains an unknown session', async () => {
    const { client } = setup({ serverStatus: 404 });
    await expect(client.query('SELECT 1 LIMIT 1')).rejects.toThrow(/Sitzung unbekannt oder beendet/);
  });

  it('turns tool errors into DataMcpError', async () => {
    const { client } = setup({
      respond: () => sse({ result: { isError: true, content: [{ type: 'text', text: 'Tool error: LIMIT required' }] } }),
    });
    await expect(client.query('SELECT 1')).rejects.toEqual(new DataMcpError('LIMIT required'));
  });

  it('reads the table name from the schema, once per session token', async () => {
    let asked = 0;
    const { client, token } = setup({
      respond: (_, b) => {
        asked++;
        const columns = [{ name: 'lfdn', dataType: 'text', ordinalPosition: 1 }];
        return text(b.id, JSON.stringify({ tableName: `t_${token()}`.replace('-', '_'), columns }));
      },
    });
    expect(await client.getTableName()).toBe('t_tok_1');
    expect((await client.getTableSchema()).columns.map((c) => c.name)).toEqual(['lfdn']);
    expect(asked).toBe(1);
    token.set('tok-2');
    expect(await client.getTableName()).toBe('t_tok_2');
  });

  it('explains a schema without a table name and retries next time', async () => {
    let old = true;
    const { client } = setup({
      respond: (_, b) => text(b.id, old ? '[]' : '{"tableName":"t1","columns":[]}'),
    });
    await expect(client.getTableName()).rejects.toThrow(/nennt seine Tabelle nicht/);
    old = false;
    expect(await client.getTableName()).toBe('t1');
  });

  it('retains the partition schemas and their join column', async () => {
    const id = { name: '__respondent_id', dataType: 'bigint', ordinalPosition: 1 };
    const columns = [id, { name: 'A1', dataType: 'text', ordinalPosition: 2 }];
    const tables = [
      { tableName: 't1', columns },
      { tableName: 't2', columns: [id, { name: 'B1', dataType: 'text', ordinalPosition: 2 }] },
    ];
    const { client } = setup({ respond: (_, b) => text(b.id, JSON.stringify({ tableName: 't1', columns, tables, joinColumn: id.name })) });
    expect(await client.getTableSchema()).toEqual({ tableName: 't1', columns, tables, joinColumn: id.name });
  });

  it('rejects split schemas without a valid join column', async () => {
    const tables = [{ tableName: 't1', columns: [] }, { tableName: 't2', columns: [] }];
    const { client } = setup({ respond: (_, b) => text(b.id, JSON.stringify({ tableName: 't1', columns: [], tables })) });
    await expect(client.getTableSchema()).rejects.toThrow(/Verbindungsspalte/);
  });

  it('reads plain JSON bodies too', () => {
    expect(parseRpc('{"result":{"content":[]}}')).toEqual({ result: { content: [] } });
  });
});
