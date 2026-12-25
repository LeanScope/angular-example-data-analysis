import { assign, fromCallback, sendTo, setup } from 'xstate';
import { parseAnswer } from '../../shared/finding/parse-finding';
import type { Finding } from '../../shared/finding/finding.types';
import type { EndReason, SessionFailure } from '@leanscope/app-kit-angular';
import type { SessionView } from './session-exchanges';

// The analysis flow as one statechart. Two parallel regions:
//   session — the LeanScope choreo session (connecting → ready.idle ⇄ ready.thinking, error, ended)
//   view    — what the screen shows (ask | board | report)
// The session itself runs in the `session` actor (see session.actor.ts); it reports back with
// SESSION.* events and receives SUBMIT.
//
// The session's steps are the source of truth: every SESSION.SYNC carries all questions and answers
// read from them, so a window that attaches late, or a second window on the same session, shows the
// same answers in the same order. Only browser-computed answers (LOCAL.ANSWER) are this window's own.

export interface AnswerRecord {
  /** For session answers the guid of the user's step, so it is the same in every window. */
  id: string;
  /** `session`: from the choreo session; `local`: computed in this browser. */
  origin: 'session' | 'local';
  question: string;
  /** The agent's answer as the session holds it (empty for local answers). */
  raw: string;
  text: string;
  finding: Finding | null;
  problem: string | null;
  at: number;
}

export interface AnalysisContext {
  answers: AnswerRecord[];
  /** The question in flight (shown while thinking). */
  pending: string | null;
  /** What the agent does right now, e.g. "Abfrage ausführen". */
  activity: string | null;
  error: string | null;
  /** How the session ended, once it did: the reason, and why it failed if it did. */
  end: { reason: EndReason; error: SessionFailure | null } | null;
  /** When the session failed or ended (ms since epoch), for the problem's details. */
  problemAt: number | null;
  /** A problem the session reported without ending (dismissible). */
  notice: string | null;
  /** The answer the user is looking at / refining. */
  focusId: string | null;
  /** The open question this window answered with ASK, until the session moves on. */
  askedOn: string | null;
  /** The open question the session asks right now (its step guid). */
  openGuid: string | null;
  /** Answers the user cleared from the stream; SESSION.SYNC doesn't bring them back. */
  hiddenIds: string[];
  /** The answers the last clear removed, for undo; null once a new answer arrives. */
  cleared: AnswerRecord[] | null;
}

export type SessionToMachine =
  /** The session's current questions and answers; `openGuid` is set while it waits for a question. */
  | { type: 'SESSION.SYNC'; view: SessionView; openGuid: string | null }
  /** The session didn't take this window's question (e.g. another window asked first); not fatal. */
  | { type: 'SESSION.REJECTED' }
  | { type: 'SESSION.ACTIVITY'; title: string | null }
  | { type: 'SESSION.ERROR'; message: string }
  | { type: 'SESSION.ENDED'; reason: EndReason; error: SessionFailure | null }
  | { type: 'SESSION.NOTICE'; message: string | null };

export type MachineToSession = { type: 'SUBMIT'; text: string };

export type AnalysisEvent =
  | SessionToMachine
  | { type: 'ASK'; text: string }
  /** A result computed in the browser (cross-tab builder, segment comparison). */
  | { type: 'LOCAL.ANSWER'; question: string; finding: Finding }
  | { type: 'FOCUS'; id: string | null }
  /** Clears the stream: hides every answer shown now (the session keeps its steps). */
  | { type: 'STREAM.CLEAR' }
  /** Undoes the last clear. */
  | { type: 'STREAM.RESTORE' }
  /** Hides answers cleared earlier (read back from storage after a reload). */
  | { type: 'STREAM.HIDE'; ids: string[] }
  | { type: 'RETRY' }
  | { type: 'NOTICE.DISMISS' }
  | { type: 'VIEW.ASK' }
  | { type: 'VIEW.BOARD' }
  | { type: 'VIEW.REPORT' };

export type AnalysisView = 'ask' | 'board' | 'report';

/** Keep the question limit aligned with the choreo's Message facet. */
export const MAX_QUESTION = 500;

let counter = 0;
const newId = () => globalThis.crypto?.randomUUID?.() ?? `a${Date.now()}-${counter++}`;

export const analysisMachine = setup({
  types: {
    context: {} as AnalysisContext,
    events: {} as AnalysisEvent,
  },
  actors: {
    // Replaced at runtime with the real session (machine.provide), stubbed in tests.
    session: fromCallback<MachineToSession>(() => undefined),
  },
  actions: {
    sync: assign(({ context, event }) => {
      if (event.type !== 'SESSION.SYNC') return {};
      const { view } = event;
      const known = new Map(context.answers.map((a) => [a.id, a]));
      const hidden = new Set(context.hiddenIds);
      const added: AnswerRecord[] = [];
      for (const exchange of view.exchanges) {
        if (hidden.has(exchange.id)) continue;
        const record = known.get(exchange.id);
        if (record && record.question === exchange.question && record.raw === exchange.answer) continue;
        const next: AnswerRecord = {
          id: exchange.id,
          origin: 'session',
          question: exchange.question,
          raw: exchange.answer ?? '',
          ...parseAnswer(exchange.answer ?? ''),
          at: record?.at ?? Date.now(),
        };
        if (record) known.set(exchange.id, next);
        else added.push(next);
      }
      const answers = [...context.answers.map((a) => known.get(a.id) ?? a), ...added];
      const changed = added.length > 0 || answers.some((a, i) => a !== context.answers[i]);
      return {
        ...(changed ? { answers } : {}),
        ...(added.length ? { focusId: added[added.length - 1].id, activity: null, cleared: null } : {}),
        // Show the question the agent works on, wherever it was asked; keep this window's own
        // question until the session shows it.
        pending: view.thinking?.question ?? (context.askedOn ? context.pending : null),
        openGuid: event.openGuid,
      };
    }),
  },
  guards: {
    /** The agent works on a question (this window's or another one's). */
    agentThinks: ({ event }) => event.type === 'SESSION.SYNC' && !!event.view.thinking,
    /** The session waits for a question, and not the one this window just answered. */
    sessionAsks: ({ context, event }) =>
      event.type === 'SESSION.SYNC' && !!event.openGuid && event.openGuid !== context.askedOn,
    ownQuestionOpen: ({ context }) => !!context.askedOn,
    validQuestion: ({ event }) => event.type === 'ASK' && event.text.trim().length > 0 && event.text.trim().length <= MAX_QUESTION,
  },
}).createMachine({
  id: 'analysis',
  type: 'parallel',
  context: {
    answers: [], pending: null, activity: null, error: null, end: null, problemAt: null, notice: null,
    focusId: null, askedOn: null, openGuid: null, hiddenIds: [], cleared: null,
  },
  states: {
    session: {
      initial: 'connecting',
      invoke: { id: 'session', src: 'session' },
      on: {
        'SESSION.ERROR': {
          target: '.error',
          actions: assign({ error: ({ event }) => event.message, activity: null, problemAt: () => Date.now() }),
        },
        'SESSION.ENDED': {
          target: '.ended',
          actions: assign({
            activity: null,
            end: ({ event }) => ({ reason: event.reason, error: event.error }),
            problemAt: () => Date.now(),
          }),
        },
        'SESSION.NOTICE': { actions: assign({ notice: ({ event }) => event.message }) },
        'NOTICE.DISMISS': { actions: assign({ notice: null }) },
        'SESSION.ACTIVITY': { actions: assign({ activity: ({ event }) => event.title }) },
        'SESSION.SYNC': [
          { guard: 'agentThinks', target: '.ready.thinking', actions: ['sync', assign({ askedOn: null })] },
          { guard: 'sessionAsks', target: '.ready.idle', actions: ['sync', assign({ askedOn: null, pending: null })] },
          { actions: 'sync' },
        ],
      },
      states: {
        connecting: {},
        ready: {
          initial: 'idle',
          states: {
            idle: {
              on: {
                ASK: {
                  guard: 'validQuestion',
                  target: 'thinking',
                  actions: [
                    assign({ pending: ({ event }) => event.text.trim(), error: null, askedOn: ({ context }) => context.openGuid }),
                    sendTo('session', ({ event }) => ({ type: 'SUBMIT', text: event.text.trim() }) satisfies MachineToSession),
                  ],
                },
              },
            },
            thinking: {
              on: {
                // Back to asking; the next SESSION.SYNC shows what the session does instead.
                'SESSION.REJECTED': {
                  guard: 'ownQuestionOpen',
                  target: 'idle',
                  actions: assign({ askedOn: null, pending: null, activity: null }),
                },
              },
            },
          },
        },
        error: {
          // Restarting re-invokes the session actor (the region is re-entered).
          on: {
            'SESSION.SYNC': { actions: 'sync' },
            RETRY: {
              target: '#analysis.session',
              reenter: true,
              actions: assign({ error: null, problemAt: null, notice: null, pending: null, askedOn: null }),
            },
          },
        },
        ended: {
          on: {
            'SESSION.SYNC': { actions: 'sync' },
            RETRY: {
              target: '#analysis.session',
              reenter: true,
              actions: assign({ end: null, problemAt: null, notice: null, pending: null, askedOn: null }),
            },
          },
        },
      },
    },
    view: {
      initial: 'ask',
      states: {
        ask: {},
        board: {},
        report: {},
      },
      on: {
        'VIEW.ASK': '.ask',
        'VIEW.BOARD': '.board',
        'VIEW.REPORT': '.report',
        FOCUS: { actions: assign({ focusId: ({ event }) => event.id }) },
        'LOCAL.ANSWER': {
          actions: assign(({ context, event }) => {
            const id = newId();
            const record: AnswerRecord = { id, origin: 'local', question: event.question, raw: '', text: '', finding: event.finding, problem: null, at: Date.now() };
            return { answers: [...context.answers, record], focusId: id, cleared: null };
          }),
        },
        'STREAM.CLEAR': {
          actions: assign(({ context }) =>
            context.answers.length
              ? {
                  hiddenIds: [...context.hiddenIds, ...context.answers.map((a) => a.id)],
                  cleared: context.answers,
                  answers: [],
                  focusId: null,
                }
              : {},
          ),
        },
        'STREAM.RESTORE': {
          actions: assign(({ context }) => {
            const cleared = context.cleared;
            if (!cleared) return {};
            const ids = new Set(cleared.map((a) => a.id));
            return {
              answers: [...cleared, ...context.answers],
              hiddenIds: context.hiddenIds.filter((id) => !ids.has(id)),
              cleared: null,
            };
          }),
        },
        'STREAM.HIDE': {
          actions: assign(({ context, event }) => {
            const ids = new Set([...context.hiddenIds, ...event.ids]);
            return { hiddenIds: [...ids], answers: context.answers.filter((a) => !ids.has(a.id)) };
          }),
        },
      },
    },
  },
});
