import { Injectable, Injector, computed, effect, inject, signal, untracked } from '@angular/core';
import { createActor } from 'xstate';
import { LeanScopeLaunch, LeanScopeSessionService } from '@leanscope/app-kit-angular';
import { SessionOpener } from '../../shared/session-opener';
import { describeSessionProblem } from '../../shared/session-problem';
import type { Finding } from '../../shared/finding/finding.types';
import { fromActor } from '../../shared/state/from-actor';
import { ViewTransitionService } from '../../shared/state/view-transition.service';
import { MAX_QUESTION, analysisMachine, type AnalysisEvent, type AnalysisView } from './analysis.machine';
import { BoardService } from './board.service';
import { sessionLogic } from './session.actor';

/**
 * The analysis screen's state: the statechart actor plus signals for templates. Every event that
 * changes what's on screen runs inside a view transition. App-wide, so the session and the
 * answers survive route changes; `start()` runs once.
 */
@Injectable({ providedIn: 'root' })
export class AnalysisFacade {
  private readonly transitions = inject(ViewTransitionService);
  private readonly boardService = inject(BoardService);
  private readonly session = inject(LeanScopeSessionService);
  private readonly launch = inject(LeanScopeLaunch);
  private readonly opener = inject(SessionOpener);
  private readonly actor = createActor(
    analysisMachine.provide({ actors: { session: sessionLogic(this.session, () => this.opener.open(), inject(Injector)) } }),
  );

  private readonly snapshot = fromActor(this.actor);
  readonly context = computed(() => this.snapshot().context);
  readonly answers = computed(() => this.context().answers);
  readonly view = computed<AnalysisView>(() => {
    const s = this.snapshot();
    if (s.matches({ view: 'board' })) return 'board';
    if (s.matches({ view: 'report' })) return 'report';
    return 'ask';
  });
  readonly sessionState = computed(() => {
    const s = this.snapshot();
    if (s.matches({ session: { ready: 'thinking' } })) return 'thinking';
    if (s.matches({ session: 'ready' })) return 'ready';
    if (s.matches({ session: 'error' })) return 'error';
    if (s.matches({ session: 'ended' })) return 'ended';
    return 'connecting';
  });
  readonly canAsk = computed(() => this.sessionState() === 'ready');
  /** What to tell the user when the session can't go on; null while it runs. */
  readonly problem = computed(() => {
    const context = this.context();
    return describeSessionProblem({
      state: this.sessionState(),
      error: context.error,
      endReason: context.end?.reason ?? null,
      endError: context.end?.error ?? null,
      sessionToken: this.session.session()?.sessionToken ?? null,
      at: context.problemAt,
    });
  });
  /** The agent server UI's log page for this session (operators); null when not configured. */
  readonly diagnosticsUrl = this.session.diagnosticsUrl;
  readonly tiles = this.boardService.tiles;
  readonly pinnedIds = this.boardService.pinnedIds;
  readonly maxQuestion = MAX_QUESTION;
  /** The stream was just cleared and can be restored. */
  readonly canRestore = computed(() => !!this.context().cleared);

  private started = false;
  /** The app and session `start()` was for (`openedFor`). */
  private startedFor = '';
  private readonly running = signal(false);

  constructor() {
    // Cleared answers stay hidden after a reload: their ids are kept per session.
    let loaded: string | null = null;
    effect(() => {
      const token = this.session.session()?.sessionToken ?? null;
      const ids = this.context().hiddenIds;
      if (!token || !this.running()) return;
      if (token !== loaded) {
        loaded = token;
        untracked(() => this.actor.send({ type: 'STREAM.HIDE', ids: readHidden(token) }));
        return; // the HIDE changes hiddenIds, which runs this effect again to save them
      }
      writeHidden(token, ids);
    });
  }

  /** Starts the session the first time; later calls do nothing. */
  start(): void {
    if (this.started) return;
    this.started = true;
    this.startedFor = this.openedFor();
    this.actor.start();
    this.running.set(true);
  }

  /**
   * The analysis runs for another app or session than the page is opened for now (the user went
   * "Home" and picked another app), or it never got a session (it asked for the login first). It
   * runs once per page load, so only a new load shows the right one.
   */
  outdated(): boolean {
    return this.started && (this.startedFor !== this.openedFor() || !this.session.session());
  }

  private openedFor(): string {
    const address = this.launch.address();
    return JSON.stringify([address?.repositoryId, address?.app, this.launch.sessionToken()]);
  }

  ask(text: string): void {
    this.send({ type: 'ASK', text });
  }

  /** Shows a finding computed in the browser as an answer (with a card-enter animation). */
  addLocal(question: string, finding: Finding): void {
    this.actor.send({ type: 'LOCAL.ANSWER', question, finding });
  }

  /** Clears the answer stream (the session and the dashboard keep everything). */
  clearStream(): Promise<void> {
    return this.transition({ type: 'STREAM.CLEAR' });
  }

  restoreStream(): Promise<void> {
    return this.transition({ type: 'STREAM.RESTORE' });
  }

  retry(): void {
    this.actor.send({ type: 'RETRY' });
  }

  dismissNotice(): void {
    this.session.dismissNotice();
    this.actor.send({ type: 'NOTICE.DISMISS' });
  }

  showBoard(): Promise<void> {
    return this.transition({ type: 'VIEW.BOARD' });
  }

  showAsk(): Promise<void> {
    return this.transition({ type: 'VIEW.ASK' });
  }

  showReport(): Promise<void> {
    return this.transition({ type: 'VIEW.REPORT' });
  }

  /** Switches without a view transition (initial view from the URL). */
  setView(view: AnalysisView): void {
    if (view === this.view()) return;
    this.actor.send({ type: view === 'board' ? 'VIEW.BOARD' : view === 'report' ? 'VIEW.REPORT' : 'VIEW.ASK' });
  }

  focus(id: string | null): void {
    this.actor.send({ type: 'FOCUS', id });
  }

  async togglePin(answerId: string, question: string, finding: Finding): Promise<void> {
    await this.boardService.ready();
    const store = this.boardService.store;
    return this.transitions.run(() =>
      this.pinnedIds().has(answerId) ? store.trigger.unpin({ answerId }) : store.trigger.pin({ answerId, question, finding }),
    );
  }

  private send(event: AnalysisEvent): void {
    this.actor.send(event);
  }

  private transition(event: AnalysisEvent): Promise<void> {
    return this.transitions.run(() => this.actor.send(event));
  }
}

const hiddenKey = (token: string) => `mindline.hidden.${token}`;

function readHidden(token: string): string[] {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(hiddenKey(token)) ?? '[]');
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function writeHidden(token: string, ids: string[]): void {
  try {
    localStorage.setItem(hiddenKey(token), JSON.stringify(ids));
  } catch {
    // Storage unavailable (private window, blocked): the clear lasts until the reload.
  }
}
