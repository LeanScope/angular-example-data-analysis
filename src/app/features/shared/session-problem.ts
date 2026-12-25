import type { EndReason, SessionFailure } from '@leanscope/app-kit-angular';

/** What the user is told when the session can't go on. */
export interface SessionProblem {
  /** `error`: something failed; `info`: the session ended as planned. */
  tone: 'error' | 'info';
  title: string;
  text: string;
  /** Whether reconnecting can help (a lost connection), as opposed to a session that is over. */
  canReconnect: boolean;
  /** For operators: code, the server's message, time. Empty for a normal end. */
  technical: { label: string; value: string }[];
}

export interface SessionProblemInput {
  /** The analysis screen's session state. */
  state: 'connecting' | 'thinking' | 'ready' | 'error' | 'ended';
  /** The message of a failed connection (state `error`). */
  error: string | null;
  endReason: EndReason | null;
  endError: SessionFailure | null;
  sessionToken: string | null;
  /** When the problem showed (ms since epoch). */
  at: number | null;
}

const RESTART = 'Bitte starten Sie die Analyse neu.';

const FAILURE_TEXT: Record<string, { title: string; text: string }> = {
  'llm-billing': {
    title: 'KI-Guthaben aufgebraucht',
    text:
      'Der KI-Dienst hat die Anfrage abgelehnt, weil das Guthaben des KI-Kontos aufgebraucht ist. ' +
      'Bitte informieren Sie den Betreiber.',
  },
  'llm-auth': {
    title: 'Zugang zum KI-Dienst abgelehnt',
    text: 'Der KI-Dienst hat den Zugangsschlüssel abgelehnt. Bitte informieren Sie den Betreiber.',
  },
  'llm-rate-limit': {
    title: 'KI-Dienst ausgelastet',
    text: `Der KI-Dienst hat sein Anfragelimit erreicht. ${RESTART} Warten Sie dazu einige Minuten.`,
  },
  'llm-unavailable': {
    title: 'KI-Dienst nicht erreichbar',
    text: `Der KI-Dienst ist gerade nicht erreichbar oder überlastet. ${RESTART}`,
  },
};

const GENERIC_FAILURE = {
  title: 'Sitzung abgebrochen',
  text: `Die Sitzung ist auf dem Server mit einem Fehler abgebrochen. ${RESTART}`,
};

const END_TEXT: Record<string, { title: string; text: string }> = {
  'infinite-loop': {
    title: 'Sitzung angehalten',
    text: `Die Sitzung hing in einer Schleife fest und wurde angehalten. ${RESTART}`,
  },
  'choreo-structure-changed': {
    title: 'Sitzung beendet',
    text: `Der Ablauf dieser Analyse wurde geändert, während sie lief. ${RESTART}`,
  },
  'composed-turn-refused': {
    title: 'Sitzung abgebrochen',
    text: `Der Agent konnte den nächsten Schritt nicht festlegen. ${RESTART}`,
  },
  expired: {
    title: 'Sitzung abgelaufen',
    text: `Die Zeit für diese Sitzung ist abgelaufen. ${RESTART}`,
  },
  'connection-closed': {
    title: 'Verbindung beendet',
    text: 'Die Verbindung zur Sitzung wurde unerwartet beendet. Der Server nannte keinen Grund.',
  },
};

/** The problem to show for the session's state; null while the session runs. */
export function describeSessionProblem(input: SessionProblemInput): SessionProblem | null {
  if (input.state === 'error') {
    return {
      tone: 'error',
      title: 'Verbindung unterbrochen',
      text: input.error ?? 'Die Verbindung zur Sitzung wurde unterbrochen.',
      canReconnect: true,
      technical: details(input, null, input.error),
    };
  }
  if (input.state !== 'ended') return null;

  const reason = input.endReason ?? 'terminal';
  if (reason === 'error' || input.endError) {
    const known = FAILURE_TEXT[input.endError?.code ?? ''] ?? GENERIC_FAILURE;
    return {
      tone: 'error',
      ...known,
      canReconnect: false,
      technical: details(input, input.endError?.code ?? 'error', input.endError?.message ?? null),
    };
  }
  const ended = END_TEXT[reason];
  if (ended) {
    return {
      tone: 'error',
      ...ended,
      canReconnect: reason === 'connection-closed',
      technical: details(input, reason, null),
    };
  }
  return {
    tone: 'info',
    title: 'Sitzung beendet',
    text: `Die Sitzung ist beendet. ${RESTART}`,
    canReconnect: false,
    technical: [],
  };
}

function details(
  input: SessionProblemInput,
  code: string | null,
  message: string | null,
): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  if (code) rows.push({ label: 'Code', value: code });
  if (message) rows.push({ label: 'Meldung', value: message });
  if (input.at !== null) rows.push({ label: 'Zeit', value: new Date(input.at).toLocaleString('de-DE') });
  if (input.sessionToken) rows.push({ label: 'Sitzung', value: `…${input.sessionToken.slice(-6)}` });
  return rows;
}
