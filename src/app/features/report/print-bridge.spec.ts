import { PRINT_REPORT, REPORT_OPEN, announceReportOpen, isPrintRequest, isPrintShortcut } from './print-bridge';

const key = (init: KeyboardEventInit) => new KeyboardEvent('keydown', init);

describe('print bridge', () => {
  it('recognises Cmd+P and Ctrl+P, nothing else', () => {
    expect(isPrintShortcut(key({ key: 'p', metaKey: true }))).toBe(true);
    expect(isPrintShortcut(key({ key: 'p', ctrlKey: true }))).toBe(true);
    expect(isPrintShortcut(key({ key: 'P', metaKey: true }))).toBe(true);
    expect(isPrintShortcut(key({ key: 'p' }))).toBe(false);
    expect(isPrintShortcut(key({ key: 'p', metaKey: true, altKey: true }))).toBe(false);
    expect(isPrintShortcut(key({ key: 'o', metaKey: true }))).toBe(false);
  });

  it('tells the host page when embedded', () => {
    const parent = { postMessage: vi.fn() };
    const win = { parent } as unknown as Window;

    announceReportOpen(win, true);

    expect(parent.postMessage).toHaveBeenCalledWith({ type: REPORT_OPEN, open: true }, '*');
  });

  it('stays quiet when not embedded', () => {
    const win = { postMessage: vi.fn() } as unknown as Window & { postMessage: ReturnType<typeof vi.fn> };
    (win as { parent: Window }).parent = win;

    announceReportOpen(win, true);

    expect(win.postMessage).not.toHaveBeenCalled();
  });

  it('accepts print requests from the host page only', () => {
    const parent = {} as Window;
    const win = { parent } as unknown as Window;
    const msg = (source: unknown, data: unknown) => ({ source, data }) as MessageEvent;

    expect(isPrintRequest(msg(parent, { type: PRINT_REPORT }), win)).toBe(true);
    expect(isPrintRequest(msg({}, { type: PRINT_REPORT }), win)).toBe(false);
    expect(isPrintRequest(msg(parent, { type: 'other' }), win)).toBe(false);
    expect(isPrintRequest(msg(parent, null), win)).toBe(false);
  });
});
