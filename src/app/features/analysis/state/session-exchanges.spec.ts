import type { Step } from '@leanscope/app-kit-angular';
import { exchangesFromSteps } from './session-exchanges';

const step = (guid: string, line: string, actor = 'agent', before: string | null = null): Step => ({
  action: 'CREATE',
  guid,
  scenarioGuid: 's',
  listIndex: null,
  title: null,
  line,
  actorSymbolRef: actor,
  predecessorRefs: before ? [before] : null,
  questions: null,
  actions: null,
});
const ask = (text: string) => JSON.stringify({ message: text });

describe('exchangesFromSteps', () => {
  it('has no exchanges while the session only greets', () => {
    const steps = [step('g', 'Hallo!'), step('h1', '', 'human', 'g')];
    expect(exchangesFromSteps(steps, 'h1')).toEqual({ exchanges: [], thinking: null });
  });

  it('pairs each question with the agent line before the next user step', () => {
    const steps = [
      step('g', 'Hallo!'),
      step('h1', ask('Wie viele?'), 'human', 'g'),
      step('tool', 'Abfrage …', 'agent', 'h1'),
      step('a1', '42 Personen', 'agent', 'tool'),
      step('h2', ask('Und Frauen?'), 'human', 'a1'),
      step('a2', '20 Frauen', 'agent', 'h2'),
      step('h3', '', 'human', 'a2'),
    ];
    expect(exchangesFromSteps(steps, 'h3')).toEqual({
      exchanges: [
        { id: 'h1', question: 'Wie viele?', answer: '42 Personen' },
        { id: 'h2', question: 'Und Frauen?', answer: '20 Frauen' },
      ],
      thinking: null,
    });
  });

  it('reports the last question as thinking until it is answered', () => {
    const steps = [step('g', 'Hallo!'), step('h1', ask('Wie viele?'), 'human', 'g'), step('t', 'Abfrage …', 'agent', 'h1')];
    expect(exchangesFromSteps(steps, null)).toEqual({
      exchanges: [],
      thinking: { id: 'h1', question: 'Wie viele?', answer: null },
    });
  });

  it('skips stale empty user steps', () => {
    const steps = [
      step('g', 'Hallo!'),
      step('h1', ask('Wie viele?'), 'human', 'g'),
      step('stale', '', 'human', 'h1'),
      step('a1', '42', 'agent', 'h1'),
      step('h2', '', 'human', 'a1'),
    ];
    expect(exchangesFromSteps(steps, 'h2').exchanges).toEqual([{ id: 'h1', question: 'Wie viele?', answer: '42' }]);
  });

  it('falls back to the last agent line without predecessor links', () => {
    const steps = [step('h1', ask('Wie viele?'), 'human'), step('a1', '42'), step('h2', '', 'human')];
    expect(exchangesFromSteps(steps, 'h2').exchanges).toEqual([{ id: 'h1', question: 'Wie viele?', answer: '42' }]);
  });

  it('reads questions the server wrapped as a review', () => {
    const line = JSON.stringify({ kind: 'review', schema: {}, data: { message: 'Wie viele?' } });
    const steps = [step('h1', line, 'human'), step('a1', '42', 'agent', 'h1'), step('h2', '', 'human', 'a1')];
    expect(exchangesFromSteps(steps, 'h2').exchanges[0].question).toBe('Wie viele?');
  });
});
