import { effect, untracked, type Injector } from '@angular/core';
import { fromCallback } from 'xstate';
import type { LeanScopeSessionService } from '@leanscope/app-kit-angular';
import type { MachineToSession, SessionToMachine } from './analysis.machine';
import { exchangesFromSteps } from './session-exchanges';

/**
 * The `session` actor of the analysis machine, backed by LeanScopeSessionService.
 *
 * It mirrors the session instead of counting events: every change of the session's steps sends
 * SESSION.SYNC with all questions and answers read from them (`exchangesFromSteps`). So a window
 * that attaches to a running session shows its history, and two windows on one session agree.
 */
export function sessionLogic(service: LeanScopeSessionService, open: () => Promise<void>, injector: Injector) {
  return fromCallback<MachineToSession>(({ sendBack, receive }) => {
    const send = (event: SessionToMachine) => sendBack(event);
    let reported: 'error' | 'ended' | null = null;

    const watcher = effect(
      () => {
        const state = service.state();
        const steps = service.steps();
        const question = service.pendingQuestion();
        untracked(() => {
          const openGuid = state === 'asking' && question ? question.guid : null;
          send({ type: 'SESSION.SYNC', view: exchangesFromSteps(steps, question?.guid ?? null), openGuid });
          if (state === 'error' && reported !== 'error') {
            reported = 'error';
            send({ type: 'SESSION.ERROR', message: service.error() ?? 'Die Sitzung wurde unterbrochen.' });
          } else if (state === 'ended' && reported !== 'ended') {
            reported = 'ended';
            send({ type: 'SESSION.ENDED', reason: service.endReason() ?? 'terminal', error: service.endError() });
          }
        });
      },
      { injector },
    );

    const noticeWatcher = effect(
      () => {
        const message = service.notice();
        untracked(() => send({ type: 'SESSION.NOTICE', message }));
      },
      { injector },
    );

    const stopFrames = service.onFrame((frame) => {
      if (frame.event !== 'tool_activity') return;
      const beat = frame.data as { phase?: string; title?: string; toolName?: string };
      if (beat.phase === 'start') send({ type: 'SESSION.ACTIVITY', title: activityLabel(beat.toolName, beat.title) });
    });

    receive(async (event) => {
      if (event.type !== 'SUBMIT') return;
      const ok = await service.submit({ message: event.text });
      if (ok) return;
      // Still following the session (e.g. another window asked first): not fatal, the next sync
      // shows what the session does instead.
      if (service.isActive()) send({ type: 'SESSION.REJECTED' });
      else send({ type: 'SESSION.ERROR', message: service.error() ?? 'Die Frage konnte nicht gesendet werden.' });
    });

    // Attach to the session the app was opened for, or start one (see SessionOpener).
    void open();

    return () => {
      watcher.destroy();
      noticeWatcher.destroy();
      stopFrames();
      service.stop();
    };
  });
}

/** German labels for the data tools, so "thinking" says what happens. */
export function activityLabel(tool?: string, title?: string): string {
  switch (tool) {
    case 'get_questionnaire_context':
      return 'Fragebogen lesen';
    case 'get_table_schema':
      return 'Datenstruktur prüfen';
    case 'execute_readonly_query':
      return 'Abfrage auf den Daten ausführen';
    default: {
      // The agent server falls back to the tool's name as its title: no raw tool name shows.
      const own = title?.trim();
      return own && own !== tool ? own : 'Arbeitet';
    }
  }
}
