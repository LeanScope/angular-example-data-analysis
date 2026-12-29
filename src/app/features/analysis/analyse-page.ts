import {
  afterNextRender,
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  effect,
  OnInit,
  computed,
  inject,
  signal,
  untracked,
  viewChild,
  viewChildren,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { LsChatExamples, LsChatExamplesDrawer, LsChatThinkingCard } from '@leanscope/app-kit-angular/chat';
import { LEANSCOPE_REDIRECT, LeanScopeLaunch } from '@leanscope/app-kit-angular';
import { DsButton, DsIcon, type DsStatusState } from '@leanscope/app-kit-angular/design-system';
import { NavTabs, PanelToggle, SectionBar, SessionLight, ShellContext } from '@leanscope/app-kit-angular/ui';
import { APP_VERSION } from '../shared/app-version';
import { ReportView } from '../report/report-view';
import { AnswerCard } from './answer/answer-card';
import { AskBar } from './composer/ask-bar';
import { ExamplesService } from './composer/examples.service';
import { type DraggedValue, ValueDragService } from './composer/value-drag.service';
import { BoardView } from './board/board-view';
import { CrosstabBuilder, type BuilderResult } from './builder/crosstab-builder';
import { CatalogPanel } from './catalog/catalog-panel';
import { SessionProblemBanner } from './session-problem/session-problem-banner';
import type { AnalysisView, AnswerRecord } from './state/analysis.machine';
import { AnalysisFacade } from './state/analysis.facade';

/** What the session's light shows, by the session's state. */
const STATUS: Record<ReturnType<AnalysisFacade['sessionState']>, [DsStatusState, string]> = {
  connecting: ['idle', 'Verbinde …'],
  thinking: ['thinking', 'Analysiert …'],
  ready: ['ready', 'Bereit'],
  error: ['error', 'Unterbrochen'],
  ended: ['idle', 'Beendet'],
};

@Component({
  selector: 'app-analyse-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AnswerCard, AskBar, BoardView, CatalogPanel, CrosstabBuilder, DsButton, DsIcon, LsChatExamples, LsChatExamplesDrawer, LsChatThinkingCard, NavTabs, PanelToggle, ReportView, SectionBar, SessionLight, SessionProblemBanner],
  templateUrl: './analyse-page.html',
  styleUrl: './analyse-page.scss',
})
export class AnalysePage implements OnInit {
  protected readonly facade = inject(AnalysisFacade);
  protected readonly examples = inject(ExamplesService);
  protected readonly shell = inject(ShellContext);
  private readonly launch = inject(LeanScopeLaunch);
  /** The session's light, in the shell's header (embedded: in the section bar). */
  protected readonly status = computed(() => {
    const failed = this.facade.problem()?.tone === 'error';
    const [state, label] = STATUS[this.facade.sessionState()];
    return {
      state: failed ? ('error' as const) : state,
      label: failed && this.facade.sessionState() === 'ended' ? 'Fehler' : label,
      appName: 'Dashboard',
      appVersion: APP_VERSION,
    };
  });
  protected readonly draft = signal('');
  protected readonly catalogOpen = signal(true);
  /** The answer being refined ("Vertiefen"), null for a fresh question. */
  protected readonly refineId = signal<string | null>(null);
  /** Which drawer above the ask bar is open; only one at a time. */
  protected readonly drawer = signal<'none' | 'examples' | 'builder'>('none');

  private readonly askBar = viewChild(AskBar);
  private readonly builder = viewChild(CrosstabBuilder, { read: ElementRef });
  private readonly valueDrag = inject(ValueDragService);
  private readonly injector = inject(Injector);
  private readonly stream = viewChild<ElementRef<HTMLElement>>('stream');
  private readonly turnCards = viewChildren('turn', { read: ElementRef });
  /**
   * The turn the view follows: the question in progress, else the latest answer; `null` when
   * nothing is shown.
   */
  private readonly latest = computed(() => {
    const pending = this.facade.context().pending;
    return pending ? `q:${pending}` : this.lastId();
  });

  protected readonly refining = computed(() => this.facade.answers().find((a) => a.id === this.refineId()) ?? null);
  protected readonly refineTitle = computed(() => this.refining()?.finding?.title ?? null);
  /** The welcome screen (with the sample questions) shows until the first question. */
  protected readonly welcome = computed(() => this.facade.answers().length === 0 && !this.facade.context().pending);
  protected readonly lastId = computed(() => this.facade.answers().at(-1)?.id ?? null);

  constructor() {
    this.followLatest();
    const shell = this.shell;
    effect(() => shell.status.set(this.status()));
    effect(() => shell.crumbs.set([{ label: this.launch.app()?.title || 'Datenanalyse' }]));
    // "Home" and the logo: the questions, in the same session.
    shell.home.set(() => this.facade.setView('ask'));
    inject(DestroyRef).onDestroy(() => {
      shell.status.set(null);
      shell.home.set(null);
      shell.crumbs.set([]);
    });

    // Dragging an answer value: the builder drawer hides the question field, so it closes.
    effect(() => {
      if (this.valueDrag.dragged() && untracked(this.drawer) === 'builder') this.drawer.set('none');
    });

    // The view lives in the URL (?view=board|report), so reloads and links keep it.
    const route = inject(ActivatedRoute);
    const router = inject(Router);
    if (this.facade.outdated()) inject(LEANSCOPE_REDIRECT)(window.location.href.split('#')[0]);
    this.facade.start(); // once per app; the actor must run before it takes the view
    const fromUrl = route.snapshot.queryParamMap.get('view');
    if (isView(fromUrl)) this.facade.setView(fromUrl);
    effect(() => {
      const view = this.facade.view();
      void router.navigate([], { relativeTo: route, queryParams: { view: view === 'ask' ? null : view }, queryParamsHandling: 'merge', replaceUrl: true });
    });
  }

  /**
   * Keeps the latest turn in view. The history first shown (a reload) lands at its end; after
   * that, a new question and then its answer scroll to their top, so a long answer reads from its
   * beginning. Mirrors the behavior timeline's Analyse tab.
   */
  private followLatest(): void {
    let followed: string | null | undefined;
    afterRenderEffect(() => {
      const latest = this.latest();
      const cards = this.turnCards();
      if (latest === followed) return;
      const first = !followed;
      followed = latest;
      const card = cards.at(-1)?.nativeElement as HTMLElement | undefined;
      const stream = this.stream()?.nativeElement;
      if (latest === null || !card || !stream) return;
      if (first && this.facade.answers().length > 1) {
        stream.scrollTop = stream.scrollHeight;
        return;
      }
      const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
      card.scrollIntoView?.({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
    });
  }

  ngOnInit(): void {
    void this.examples.load();
  }

  protected ask(text: string): void {
    this.facade.ask(text);
    this.refineId.set(null);
    this.draft.set('');
  }

  /** A sample question goes into the input, so it can be changed before sending. */
  protected useExample(text: string): void {
    this.refineId.set(null);
    this.draft.set(text);
    this.drawer.set('none');
    this.askBar()?.focus();
  }

  /** Opens the cross-tab drawer and scrolls it into view, as far as it fits. */
  protected openBuilder(): void {
    this.drawer.set('builder');
    afterNextRender(() => {
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      // 'nearest': shows the whole drawer if it fits, otherwise its top.
      this.builder()?.nativeElement.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
    }, { injector: this.injector });
  }

  protected builderResult(result: BuilderResult): void {
    this.facade.addLocal(result.question, result.finding);
    this.drawer.set('none');
  }

  protected suggestSegments(text: string): void {
    this.drawer.set('none');
    this.ask(text);
  }

  protected startRefine(answer: AnswerRecord): void {
    this.refineId.set(answer.id);
    this.facade.focus(answer.id);
    this.askBar()?.focus();
  }

  /** "+" next to an answer value in the catalog: same as dropping it on the question field. */
  protected narrow(value: DraggedValue): void {
    this.drawer.set('none');
    // The ask bar may only appear after the builder drawer closes.
    afterNextRender(() => this.askBar()?.narrowWith(value.q, value.o), { injector: this.injector });
  }

  protected clearStream(): void {
    this.refineId.set(null);
    this.drawer.set('none');
    void this.facade.clearStream();
  }

  protected pin(answer: AnswerRecord): void {
    if (answer.finding) void this.facade.togglePin(answer.id, answer.question, answer.finding);
  }
}

function isView(value: string | null): value is AnalysisView {
  return value === 'ask' || value === 'board' || value === 'report';
}
