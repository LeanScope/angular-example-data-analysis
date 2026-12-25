import { Injectable, inject } from '@angular/core';
import { LEANSCOPE_FETCH } from '@leanscope/app-kit-angular';
import { SessionMcpError, SessionMcpGateway } from '@leanscope/app-kit-angular';
import { SessionToken } from '../session-token';

// Minimal client for the survey data MCP server (Streamable HTTP, stateless, JSON-RPC answers
// arrive as one SSE `message` event or plain JSON). It goes through the agent server's session MCP
// gateway, so the session presents the data server's token and the browser holds none.

export interface SchemaColumn {
  name: string;
  dataType: string;
  ordinalPosition: number;
}

export class DataMcpError extends Error {}

export interface TableSchema {
  /** The primary table, also used to identify the project. */
  tableName: string;
  columns: SchemaColumn[];
  tables: { tableName: string; columns: SchemaColumn[] }[];
  joinColumn?: string;
}

/** The tool that marks the survey data server among the session's MCP servers. */
const DATA_TOOL = 'get_table_schema';

@Injectable({ providedIn: 'root' })
export class DataMcpClient {
  private readonly gateway = inject(SessionMcpGateway);
  private readonly tokenStore = inject(SessionToken);
  private readonly fetch = inject(LEANSCOPE_FETCH);
  private nextId = 1;
  /** The data server's gateway id, resolved once per session token. */
  private server?: { token: string; id: Promise<string> };
  /** The table schema, read once per session token (the catalog and the cross-tabs both need it). */
  private schema?: { token: string; value: Promise<TableSchema> };

  get configured(): boolean {
    return !!this.tokenStore.token();
  }

  getTableSchema(): Promise<TableSchema> {
    const token = this.tokenStore.token();
    if (this.schema?.token !== token) {
      const value = this.fetchTableSchema();
      this.schema = { token, value };
      value.catch(() => {
        if (this.schema?.value === value) this.schema = undefined;
      });
    }
    return this.schema.value;
  }

  async getTableName(): Promise<string> {
    return (await this.getTableSchema()).tableName;
  }

  private async fetchTableSchema(): Promise<TableSchema> {
    const res = await this.callJson<Partial<TableSchema>>(DATA_TOOL, {});
    if (typeof res?.tableName !== 'string' || !res.tableName || !Array.isArray(res.columns)) {
      throw new DataMcpError(`Der Datenserver nennt seine Tabelle nicht (${DATA_TOOL} ohne tableName und columns).`);
    }
    const tables = res.tables ?? [{ tableName: res.tableName, columns: res.columns }];
    if (!Array.isArray(tables) || !tables.length || tables.some((table) =>
      typeof table?.tableName !== 'string' || !table.tableName || !Array.isArray(table.columns)
    ) || !tables.some((table) => table.tableName === res.tableName) ||
      new Set(tables.map((table) => table.tableName)).size !== tables.length) {
      throw new DataMcpError('Der Datenserver liefert ungültige Tabelleninformationen.');
    }
    if (tables.length > 1 && (typeof res.joinColumn !== 'string' || !res.joinColumn ||
      tables.some((table) => !table.columns.some((column) => column.name === res.joinColumn)))) {
      throw new DataMcpError('Der Datenserver nennt keine gültige Verbindungsspalte für die Tabellen.');
    }
    return { tableName: res.tableName, columns: res.columns, tables, joinColumn: res.joinColumn };
  }

  async getQuestionnaire(): Promise<string> {
    const res = await this.callJson<{ available: boolean; content?: string }>('get_questionnaire_context', {});
    return res.available ? (res.content ?? '') : '';
  }

  /** Runs one read-only SELECT (the server requires LIMIT <= 1000). Values come back as strings. */
  query(sql: string): Promise<Record<string, string | null>[]> {
    return this.callJson('execute_readonly_query', { query: sql });
  }

  /** Reads one MCP resource and returns its first text content ('' if it has none). */
  async readResource(uri: string): Promise<string> {
    const result = await this.rpc('resources/read', { uri });
    return (result.contents ?? []).find((c) => typeof c.text === 'string')?.text ?? '';
  }

  private async callJson<T>(name: string, args: Record<string, unknown>): Promise<T> {
    const text = await this.callTool(name, args);
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new DataMcpError(text || `Leere Antwort von ${name}.`);
    }
  }

  /** Calls a tool and returns its first text content. Tool errors become DataMcpError. */
  async callTool(name: string, args: Record<string, unknown>): Promise<string> {
    const result = await this.rpc('tools/call', { name, arguments: args });
    const text = (result.content ?? []).find((c) => c.type === 'text')?.text ?? '';
    if (result.isError) throw new DataMcpError(text.replace(/^Tool error:\s*/, ''));
    return text;
  }

  /** One JSON-RPC request to the data server; transport and protocol errors become DataMcpError. */
  private async rpc(method: string, params: Record<string, unknown>): Promise<RpcResult> {
    return this.post(await this.dataServerId(), method, params);
  }

  /** The gateway id of the data server: the only server, or the one that offers DATA_TOOL. */
  private dataServerId(): Promise<string> {
    const token = this.tokenStore.token();
    if (!token) return Promise.reject(new DataMcpError('Keine Sitzung verbunden: ohne Sitzung gibt es keine Daten.'));
    if (this.server?.token !== token) {
      const id = this.findDataServer();
      this.server = { token, id };
      id.catch(() => {
        if (this.server?.id === id) this.server = undefined;
      });
    }
    return this.server.id;
  }

  private async findDataServer(): Promise<string> {
    let servers;
    try {
      servers = await this.gateway.listServers();
    } catch (err) {
      if (err instanceof SessionMcpError && err.status) throw new DataMcpError(gatewayText(err.status));
      throw new DataMcpError(err instanceof Error ? err.message : String(err));
    }
    if (servers.length === 1) return servers[0].id;
    for (const server of servers) {
      try {
        const result = await this.post(server.id, 'tools/list', {});
        if ((result.tools ?? []).some((t) => t.name === DATA_TOOL)) return server.id;
      } catch {
        // not reachable: try the next one
      }
    }
    throw new DataMcpError('Die Sitzung kennt keinen Datenserver.');
  }

  private async post(serverId: string, method: string, params: Record<string, unknown>): Promise<RpcResult> {
    const res = await this.fetch(this.gateway.serverUrl(serverId), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: this.nextId++, method, params }),
    });
    if (!res.ok) throw new DataMcpError(`Datenserver: ${gatewayText(res.status)}`);
    const message = parseRpc(await res.text());
    if (message.error) throw new DataMcpError(message.error.message);
    return message.result ?? {};
  }
}

interface RpcResult {
  content?: { type: string; text?: string }[];
  contents?: { uri?: string; text?: string }[];
  tools?: { name: string }[];
  isError?: boolean;
}

interface RpcMessage {
  result?: RpcResult;
  error?: { message: string };
}

/** The JSON-RPC message from an SSE stream (`data:` lines) or a plain JSON body. */
export function parseRpc(body: string): RpcMessage {
  const trimmed = body.trim();
  const json = trimmed.startsWith('{')
    ? trimmed
    : trimmed
        .split(/\r?\n/)
        .filter((l) => l.startsWith('data:'))
        .map((l) => l.slice(5).trim())
        .join('');
  try {
    return JSON.parse(json) as RpcMessage;
  } catch {
    return { error: { message: 'Antwort des Datenservers nicht lesbar.' } };
  }
}

/** What a status of the session MCP gateway means, in the app's language. */
function gatewayText(status: number): string {
  if (status === 404) return 'Sitzung unbekannt oder beendet.';
  if (status === 502) return 'Der MCP-Server lehnt die Anmeldung der Sitzung ab.';
  return `MCP-Gateway antwortet mit ${status}.`;
}
