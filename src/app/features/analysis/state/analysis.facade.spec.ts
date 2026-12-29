import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { LeanScopeLaunch, LeanScopeSessionService } from '@leanscope/app-kit-angular';
import { ProjectScopeService } from '../../shared/data/project-scope.service';
import { SessionOpener } from '../../shared/session-opener';
import { AnalysisFacade } from './analysis.facade';

const launch = { address: () => null, sessionToken: () => null };

function stubSession() {
  return {
    start: vi.fn(async () => undefined),
    stop: vi.fn(),
    submit: vi.fn(async () => true),
    onFrame: () => () => undefined,
    isActive: () => true,
    state: signal('idle'),
    steps: signal([]),
    pendingQuestion: signal(null),
    error: signal(null),
    endReason: signal(null),
    endError: signal(null),
    notice: signal(null),
    session: signal<{ sessionToken: string } | null>(null),
  };
}

describe('AnalysisFacade', () => {
  it('is app-wide and starts the session only once', () => {
    const session = stubSession();
    TestBed.configureTestingModule({ providers: [{ provide: LeanScopeLaunch, useValue: launch }, { provide: LeanScopeSessionService, useValue: session }, { provide: ProjectScopeService, useValue: { scope: signal(null), ready: async () => null } }, { provide: SessionOpener, useValue: { open: session.start } }] });
    const facade = TestBed.inject(AnalysisFacade);
    facade.start();
    facade.start();
    expect(session.start).toHaveBeenCalledTimes(1);
    expect(TestBed.inject(AnalysisFacade)).toBe(facade);
  });

  it('switches to the report view and back', () => {
    const session = stubSession();
    TestBed.configureTestingModule({ providers: [{ provide: LeanScopeLaunch, useValue: launch }, { provide: LeanScopeSessionService, useValue: session }, { provide: ProjectScopeService, useValue: { scope: signal(null), ready: async () => null } }, { provide: SessionOpener, useValue: { open: session.start } }] });
    const facade = TestBed.inject(AnalysisFacade);
    facade.start();
    facade.setView('report');
    expect(facade.view()).toBe('report');
    facade.setView('ask');
    expect(facade.view()).toBe('ask');
  });
  it('keeps cleared answers hidden per session in storage', () => {
    localStorage.setItem('mindline.hidden.tok', JSON.stringify(['h9']));
    const session = stubSession();
    session.session.set({ sessionToken: 'tok' });
    TestBed.configureTestingModule({ providers: [{ provide: LeanScopeLaunch, useValue: launch }, { provide: LeanScopeSessionService, useValue: session }, { provide: ProjectScopeService, useValue: { scope: signal(null), ready: async () => null } }, { provide: SessionOpener, useValue: { open: session.start } }] });
    const facade = TestBed.inject(AnalysisFacade);
    facade.start();
    TestBed.tick();
    expect(facade.context().hiddenIds).toEqual(['h9']);
    facade.addLocal('Lokal', { v: 1, title: 'T', takeaway: 'K' } as never);
    TestBed.tick();
    void facade.clearStream();
    TestBed.tick();
    expect(facade.answers()).toEqual([]);
    expect(JSON.parse(localStorage.getItem('mindline.hidden.tok') ?? '[]')).toHaveLength(2);
    localStorage.removeItem('mindline.hidden.tok');
  });
});
