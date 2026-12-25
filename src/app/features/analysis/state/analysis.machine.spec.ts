import { createActor, fromCallback } from 'xstate';
import { analysisMachine, type MachineToSession } from './analysis.machine';
import type { Exchange, SessionView } from './session-exchanges';

function start() {
  const submitted: string[] = [];
  const actor = createActor(
    analysisMachine.provide({
      actors: {
        session: fromCallback<MachineToSession>(({ receive }) => {
          receive((e) => submitted.push(e.text));
        }),
      },
    }),
  ).start();
  return { actor, submitted };
}

const finding = JSON.stringify({ v: 1, title: 'T', takeaway: 'K', population: {}, source: {}, weight: {} });

const view = (exchanges: Exchange[] = [], thinking: Exchange | null = null): SessionView => ({ exchanges, thinking });
const sync = (v: SessionView, openGuid: string | null) => ({ type: 'SESSION.SYNC', view: v, openGuid }) as const;
const ex = (id: string, question: string, answer: string | null = null): Exchange => ({ id, question, answer });

describe('analysisMachine', () => {
  it('asks, thinks and records the parsed answer', () => {
    const { actor, submitted } = start();
    expect(actor.getSnapshot().matches({ session: 'connecting' })).toBe(true);
    actor.send({ type: 'ASK', text: 'zu früh' });
    expect(submitted).toEqual([]);

    actor.send(sync(view(), 'h1'));
    actor.send({ type: 'ASK', text: '  Wie viele?  ' });
    expect(submitted).toEqual(['Wie viele?']);
    expect(actor.getSnapshot().matches({ session: { ready: 'thinking' } })).toBe(true);
    expect(actor.getSnapshot().context.pending).toBe('Wie viele?');

    // The submit went through: no open question, the step isn't updated yet.
    actor.send(sync(view(), null));
    expect(actor.getSnapshot().matches({ session: { ready: 'thinking' } })).toBe(true);
    expect(actor.getSnapshot().context.pending).toBe('Wie viele?');
    actor.send(sync(view([], ex('h1', 'Wie viele?')), null));
    actor.send({ type: 'SESSION.ACTIVITY', title: 'Abfrage' });
    actor.send(sync(view([ex('h1', 'Wie viele?', `Antwort\n\`\`\`finding\n${finding}\n\`\`\``)]), 'h2'));
    const { context } = actor.getSnapshot();
    expect(actor.getSnapshot().matches({ session: { ready: 'idle' } })).toBe(true);
    expect(context.answers).toHaveLength(1);
    expect(context.answers[0]).toMatchObject({ id: 'h1', origin: 'session', question: 'Wie viele?', text: 'Antwort', finding: { title: 'T' } });
    expect(context.focusId).toBe('h1');
    expect(context.activity).toBeNull();
    expect(context.pending).toBeNull();
  });

  it('stays thinking while the open question is still the one it answered', () => {
    const { actor } = start();
    actor.send(sync(view(), 'h1'));
    actor.send({ type: 'ASK', text: 'Wie viele?' });
    actor.send(sync(view(), 'h1'));
    expect(actor.getSnapshot().matches({ session: { ready: 'thinking' } })).toBe(true);
  });

  it('restores the answers of a running session on attach', () => {
    const { actor } = start();
    actor.send(sync(view([ex('h1', 'A?', 'a'), ex('h2', 'B?', 'b')]), 'h3'));
    const { context } = actor.getSnapshot();
    expect(actor.getSnapshot().matches({ session: { ready: 'idle' } })).toBe(true);
    expect(context.answers.map((a) => [a.id, a.question, a.text])).toEqual([['h1', 'A?', 'a'], ['h2', 'B?', 'b']]);
    expect(context.focusId).toBe('h2');
  });

  it('follows questions asked in another window', () => {
    const { actor, submitted } = start();
    actor.send(sync(view(), 'h1'));
    actor.send(sync(view([], ex('h1', 'Von drüben?')), null));
    expect(actor.getSnapshot().matches({ session: { ready: 'thinking' } })).toBe(true);
    expect(actor.getSnapshot().context.pending).toBe('Von drüben?');
    actor.send({ type: 'ASK', text: 'Auch hier?' });
    expect(submitted).toEqual([]);

    actor.send(sync(view([ex('h1', 'Von drüben?', 'Antwort')]), 'h2'));
    expect(actor.getSnapshot().matches({ session: { ready: 'idle' } })).toBe(true);
    expect(actor.getSnapshot().context.answers.map((a) => a.id)).toEqual(['h1']);
  });

  it('does not add an answer twice', () => {
    const { actor } = start();
    const v = view([ex('h1', 'A?', 'a')]);
    actor.send(sync(v, 'h2'));
    const answers = actor.getSnapshot().context.answers;
    actor.send(sync(v, 'h2'));
    expect(actor.getSnapshot().context.answers).toBe(answers);
  });

  it('keeps local answers in place when session answers arrive', () => {
    const { actor } = start();
    actor.send(sync(view([ex('h1', 'A?', 'a')]), 'h2'));
    actor.send({ type: 'LOCAL.ANSWER', question: 'Kreuztabelle', finding: { title: 'X' } as never });
    actor.send(sync(view([ex('h1', 'A?', 'a'), ex('h2', 'B?', 'b')]), 'h3'));
    expect(actor.getSnapshot().context.answers.map((a) => [a.question, a.origin])).toEqual([
      ['A?', 'session'],
      ['Kreuztabelle', 'local'],
      ['B?', 'session'],
    ]);
  });

  it('goes back to asking when the session rejects the question', () => {
    const { actor } = start();
    actor.send(sync(view(), 'h1'));
    actor.send({ type: 'ASK', text: 'Wie viele?' });
    actor.send({ type: 'SESSION.REJECTED' });
    expect(actor.getSnapshot().matches({ session: { ready: 'idle' } })).toBe(true);
    expect(actor.getSnapshot().context.pending).toBeNull();
  });

  it('accepts questions up to 500 characters and rejects longer ones', () => {
    const { actor, submitted } = start();
    actor.send(sync(view(), 'h1'));
    actor.send({ type: 'ASK', text: '   ' });
    actor.send({ type: 'ASK', text: 'x'.repeat(500) });
    actor.send({ type: 'ASK', text: 'x'.repeat(501) });
    expect(submitted).toEqual(['x'.repeat(500)]);
  });

  it('goes to error and restarts on RETRY', () => {
    const { actor } = start();
    actor.send({ type: 'SESSION.ERROR', message: 'kaputt' });
    expect(actor.getSnapshot().matches({ session: 'error' })).toBe(true);
    actor.send({ type: 'RETRY' });
    expect(actor.getSnapshot().matches({ session: 'connecting' })).toBe(true);
    expect(actor.getSnapshot().context.error).toBeNull();
  });

  it('keeps how the session ended, and clears it on RETRY', () => {
    const { actor } = start();
    const error = { code: 'llm-billing', message: 'Your credit balance is too low' };
    actor.send({ type: 'SESSION.ENDED', reason: 'error', error });
    expect(actor.getSnapshot().matches({ session: 'ended' })).toBe(true);
    expect(actor.getSnapshot().context.end).toEqual({ reason: 'error', error });
    expect(actor.getSnapshot().context.problemAt).not.toBeNull();
    actor.send({ type: 'RETRY' });
    expect(actor.getSnapshot().context.end).toBeNull();
  });

  it('shows and dismisses notices without leaving the state', () => {
    const { actor } = start();
    actor.send({ type: 'SESSION.NOTICE', message: 'tool failed' });
    expect(actor.getSnapshot().context.notice).toBe('tool failed');
    expect(actor.getSnapshot().matches({ session: 'connecting' })).toBe(true);
    actor.send({ type: 'NOTICE.DISMISS' });
    expect(actor.getSnapshot().context.notice).toBeNull();
  });

  it('adds browser-computed answers in any session state', () => {
    const { actor } = start();
    actor.send({ type: 'LOCAL.ANSWER', question: 'Kreuztabelle', finding: { title: 'X' } as never });
    expect(actor.getSnapshot().context.answers.map((a) => a.question)).toEqual(['Kreuztabelle']);
    expect(actor.getSnapshot().matches({ session: 'connecting' })).toBe(true);
  });

  it('switches views independently of the session', () => {
    const { actor } = start();
    actor.send({ type: 'VIEW.BOARD' });
    expect(actor.getSnapshot().matches({ view: 'board', session: 'connecting' })).toBe(true);
    actor.send({ type: 'VIEW.REPORT' });
    expect(actor.getSnapshot().matches({ view: 'report' })).toBe(true);
    actor.send({ type: 'VIEW.BOARD' });
    actor.send({ type: 'VIEW.ASK' });
    expect(actor.getSnapshot().matches({ view: 'ask' })).toBe(true);
  });

  it('keeps answers when the view changes', () => {
    const { actor } = start();
    actor.send({ type: 'LOCAL.ANSWER', question: 'Kreuztabelle', finding: { title: 'X' } as never });
    actor.send({ type: 'VIEW.REPORT' });
    actor.send({ type: 'VIEW.ASK' });
    expect(actor.getSnapshot().context.answers).toHaveLength(1);
  });
  describe('clearing the stream', () => {
    const answered = (id: string, q: string) => ex(id, q, `A ${q}`);

    it('hides the answers and keeps them hidden through later syncs', () => {
      const { actor } = start();
      actor.send(sync(view([answered('h1', 'Eins'), answered('h2', 'Zwei')]), 'h3'));
      actor.send({ type: 'STREAM.CLEAR' });
      expect(actor.getSnapshot().context.answers).toEqual([]);
      expect(actor.getSnapshot().context.focusId).toBeNull();

      actor.send(sync(view([answered('h1', 'Eins'), answered('h2', 'Zwei')]), 'h3'));
      expect(actor.getSnapshot().context.answers).toEqual([]);

      actor.send(sync(view([answered('h1', 'Eins'), answered('h2', 'Zwei'), answered('h3', 'Drei')]), 'h4'));
      expect(actor.getSnapshot().context.answers.map((a) => a.id)).toEqual(['h3']);
      expect(actor.getSnapshot().context.cleared).toBeNull();
    });

    it('restores session and local answers', () => {
      const { actor } = start();
      actor.send(sync(view([answered('h1', 'Eins')]), 'h2'));
      actor.send({ type: 'LOCAL.ANSWER', question: 'Lokal', finding: JSON.parse(finding) });
      actor.send({ type: 'STREAM.CLEAR' });
      expect(actor.getSnapshot().context.cleared).toHaveLength(2);

      actor.send({ type: 'STREAM.RESTORE' });
      const { context } = actor.getSnapshot();
      expect(context.answers.map((a) => a.question)).toEqual(['Eins', 'Lokal']);
      expect(context.hiddenIds).toEqual([]);
      expect(context.cleared).toBeNull();

      actor.send(sync(view([answered('h1', 'Eins')]), 'h2'));
      expect(actor.getSnapshot().context.answers).toHaveLength(2);
    });

    it('hides answers cleared before a reload', () => {
      const { actor } = start();
      actor.send(sync(view([answered('h1', 'Eins'), answered('h2', 'Zwei')]), 'h3'));
      actor.send({ type: 'STREAM.HIDE', ids: ['h1'] });
      expect(actor.getSnapshot().context.answers.map((a) => a.id)).toEqual(['h2']);
      actor.send(sync(view([answered('h1', 'Eins'), answered('h2', 'Zwei')]), 'h3'));
      expect(actor.getSnapshot().context.answers.map((a) => a.id)).toEqual(['h2']);
    });
  });
});
