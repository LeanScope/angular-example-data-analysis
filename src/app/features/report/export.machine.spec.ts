import { createActor, waitFor } from 'xstate';
import { exportMachine } from './export.machine';

describe('exportMachine', () => {
  it('prepares, then prints, then is idle again', async () => {
    const calls: string[] = [];
    const actor = createActor(exportMachine, {
      input: { ready: async () => void calls.push('ready'), print: async () => void calls.push('print') },
    }).start();
    actor.send({ type: 'EXPORT' });
    expect(actor.getSnapshot().value).toBe('preparing');
    await waitFor(actor, (s) => s.matches('idle'));
    expect(calls).toEqual(['ready', 'print']);
    expect(actor.getSnapshot().context.error).toBeNull();
  });

  it('reports a failed preparation', async () => {
    const actor = createActor(exportMachine, {
      input: { ready: () => Promise.reject(new Error('x')), print: async () => undefined },
    }).start();
    actor.send({ type: 'EXPORT' });
    await waitFor(actor, (s) => s.matches('idle'));
    expect(actor.getSnapshot().context.error).toContain('vorbereitet');
  });
});
