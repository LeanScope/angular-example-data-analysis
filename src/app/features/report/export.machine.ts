import { assign, fromPromise, setup } from 'xstate';

// PDF export as a small statechart: wait until fonts and every chart have finished drawing, then
// open the browser's print dialog (Save as PDF). The report page's print CSS does the layout.

export interface ExportInput {
  /** Resolves when the page is ready to print (fonts + charts). */
  ready: () => Promise<void>;
  /** Opens the print dialog and resolves when it closes. */
  print: () => Promise<void>;
}

export const exportMachine = setup({
  types: {
    input: {} as ExportInput,
    context: {} as ExportInput & { error: string | null },
    events: {} as { type: 'EXPORT' } | { type: 'RESET' },
  },
  actors: {
    prepare: fromPromise<void, ExportInput>(({ input }) => input.ready()),
    print: fromPromise<void, ExportInput>(({ input }) => input.print()),
  },
}).createMachine({
  id: 'export',
  initial: 'idle',
  context: ({ input }) => ({ ...input, error: null }),
  states: {
    idle: { on: { EXPORT: 'preparing' } },
    preparing: {
      entry: assign({ error: null }),
      invoke: {
        src: 'prepare',
        input: ({ context }) => context,
        onDone: 'printing',
        onError: { target: 'idle', actions: assign({ error: () => 'Der Report konnte nicht vorbereitet werden.' }) },
      },
    },
    printing: {
      invoke: {
        src: 'print',
        input: ({ context }) => context,
        onDone: 'idle',
        onError: { target: 'idle', actions: assign({ error: () => 'Der Druckdialog ließ sich nicht öffnen.' }) },
      },
    },
  },
});
