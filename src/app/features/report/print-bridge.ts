// Cmd/Ctrl+P on the host page would print the host with this app cut to its iframe box. So while
// the report is open, the app tells the host, and the host forwards the shortcut as a message.

/** App → host: the report is open (or closed), so Cmd/Ctrl+P should go to the app. */
export const REPORT_OPEN = 'mindline-dashboard:report-open';
/** Host → app: the user pressed Cmd/Ctrl+P; export the report. */
export const PRINT_REPORT = 'mindline-dashboard:print-report';

export interface ReportOpenMessage {
  type: typeof REPORT_OPEN;
  open: boolean;
}

/** Whether a keydown is the print shortcut (Cmd+P on macOS, Ctrl+P elsewhere). */
export function isPrintShortcut(e: KeyboardEvent): boolean {
  return (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'p';
}

/** Tells the embedding page whether the report is open. No-op when not embedded. */
export function announceReportOpen(win: Window, open: boolean): void {
  if (win.parent === win) return;
  const message: ReportOpenMessage = { type: REPORT_OPEN, open };
  // Carries no data, so any host origin may receive it.
  win.parent.postMessage(message, '*');
}

/** Whether a message is the host asking to print the report. */
export function isPrintRequest(e: MessageEvent, win: Window): boolean {
  return e.source === win.parent && win.parent !== win && (e.data as { type?: unknown } | null)?.type === PRINT_REPORT;
}
