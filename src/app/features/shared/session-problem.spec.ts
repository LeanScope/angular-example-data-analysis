import { describeSessionProblem, type SessionProblemInput } from './session-problem';

const base: SessionProblemInput = {
  state: 'ended',
  error: null,
  endReason: null,
  endError: null,
  sessionToken: 'tok-0123456789abcdefABCDEF',
  at: null,
};

describe('describeSessionProblem', () => {
  it('says nothing while the session runs', () => {
    expect(describeSessionProblem({ ...base, state: 'ready' })).toBeNull();
    expect(describeSessionProblem({ ...base, state: 'connecting' })).toBeNull();
  });

  it('names exhausted LLM credits, with the server message in the details', () => {
    const problem = describeSessionProblem({
      ...base,
      endReason: 'error',
      endError: { code: 'llm-billing', message: 'Your credit balance is too low' },
    });
    expect(problem).toMatchObject({ tone: 'error', title: 'KI-Guthaben aufgebraucht', canReconnect: false });
    expect(problem?.technical).toEqual([
      { label: 'Code', value: 'llm-billing' },
      { label: 'Meldung', value: 'Your credit balance is too low' },
      { label: 'Sitzung', value: '…ABCDEF' },
    ]);
  });

  it('falls back to a generic failure for unknown codes', () => {
    const problem = describeSessionProblem({ ...base, endReason: 'error', endError: { code: 'new-thing', message: 'x' } });
    expect(problem?.title).toBe('Sitzung abgebrochen');
  });

  it('offers to reconnect after a lost connection, not after a failure', () => {
    expect(describeSessionProblem({ ...base, endReason: 'connection-closed' })?.canReconnect).toBe(true);
    expect(describeSessionProblem({ ...base, state: 'error', error: 'weg' })).toMatchObject({ text: 'weg', canReconnect: true });
  });

  it('keeps a normal end calm', () => {
    expect(describeSessionProblem({ ...base, endReason: 'terminal' })).toMatchObject({ tone: 'info', technical: [] });
  });
});
