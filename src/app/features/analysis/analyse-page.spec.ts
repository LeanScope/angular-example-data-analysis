import { signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { DsIcon } from '@leanscope/app-kit-angular/design-system';
import { LEANSCOPE_CONFIG, LEANSCOPE_REDIRECT, LeanScopeLaunch, LeanScopeSessionService } from '@leanscope/app-kit-angular';
import { ShellContext } from '@leanscope/app-kit-angular/ui';
import { CatalogService } from '../shared/data/catalog.service';
import { ProjectScopeService } from '../shared/data/project-scope.service';
import { buildCatalog } from '../shared/data/questionnaire';
import { AnalysePage } from './analyse-page';
import { AnalysisFacade } from './state/analysis.facade';
import { ExamplesService } from './composer/examples.service';
import { SessionOpener } from '../shared/session-opener';

describe('AnalysePage', () => {
  let fixture: ComponentFixture<AnalysePage>;
  let root: HTMLElement;
  const redirect = vi.fn();
  let catalog: Pick<CatalogService, 'catalog' | 'status' | 'questionnaire' | 'load'>;
  const toggleIcon = () => fixture.debugElement.query(By.css('.catalog-toggle ds-icon')).injector.get(DsIcon).name();

  const session = signal<{ sessionToken: string } | null>(null);

  beforeEach(async () => {
    redirect.mockClear();
    session.set(null);
    catalog = {
      catalog: signal(buildCatalog(
        '| 1. | BASIS |\n| A2 | Alter |\n| | Wie alt sind Sie? |\n| A3 | KAUFFREQUENZ SÜSSWAREN - ONLINE/OFFLINE |\n| A4 | E-Mobilität |\n| S44 | Segmente |\n| | Kundensegmente |',
        ['A2', 'A3', 'A4', 'Segmente', 'lfdn'],
      )),
      status: signal<'ready'>('ready'),
      questionnaire: signal(''),
      load: vi.fn(async () => undefined),
    };
    TestBed.configureTestingModule({
      imports: [AnalysePage],
      providers: [
        provideRouter([]),
        { provide: LEANSCOPE_CONFIG, useValue: { agentServerUrl: '', choreoScenarioGuid: '', repositoryId: '' } },
        { provide: LEANSCOPE_REDIRECT, useValue: redirect },
        { provide: CatalogService, useValue: catalog },
        { provide: ProjectScopeService, useValue: { scope: signal(null), ready: async () => null } },
        { provide: SessionOpener, useValue: { open: vi.fn(async () => undefined) } },
        { provide: ExamplesService, useValue: { examples: signal([]), load: vi.fn(async () => undefined) } },
        {
          provide: LeanScopeSessionService,
          useValue: {
            start: vi.fn(async () => undefined),
            stop: vi.fn(),
            submit: vi.fn(async () => true),
            onFrame: () => () => undefined,
            state: signal('idle'),
            steps: signal([]),
            isActive: () => true,
            pendingQuestion: signal(null),
            error: signal(null),
            endReason: signal(null),
            endError: signal(null),
            notice: signal(null),
            dismissNotice: vi.fn(),
            session,
            diagnosticsUrl: signal(null),
          },
        },
      ],
    });
    fixture = TestBed.createComponent(AnalysePage);
    root = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  it('leaves logo and light to the shell, and tells it the app and the session state', async () => {
    const shell = TestBed.inject(ShellContext);
    expect(root.querySelector('img')).toBeNull();
    expect(root.querySelector('ls-session-light')).toBeNull();
    expect(shell.crumbs()).toEqual([{ label: 'Datenanalyse' }]);
    expect(shell.status()).toMatchObject({ state: 'idle', label: 'Verbinde …', appName: 'Dashboard' });
    fixture.destroy();
    expect(shell.status()).toBeNull();
  });

  it('shows the questions on "Home", and leaves the shell nothing behind', async () => {
    const shell = TestBed.inject(ShellContext);
    const facade = TestBed.inject(AnalysisFacade);
    facade.setView('report');
    shell.home()!();
    expect(facade.view()).toBe('ask');
    fixture.destroy();
    expect(shell.home()).toBeNull();
  });

  it('names its sections in tabs that stay when the catalog has no place in one', async () => {
    const tabs = [...root.querySelectorAll<HTMLButtonElement>('ls-section-bar nav button')];
    expect(tabs.map((tab) => tab.textContent!.trim())).toEqual(['Fragen', 'Dashboard', 'Report']);
    const toggle = root.querySelector<HTMLElement>('.catalog-toggle')!;
    expect(toggle.style.visibility).toBe('');
    TestBed.inject(AnalysisFacade).setView('board');
    await fixture.whenStable();
    expect(root.querySelector('.catalog-toggle')).toBe(toggle);
    expect([toggle.style.visibility, toggle.hasAttribute('inert')]).toEqual(['hidden', true]);
    expect(tabs[1].getAttribute('aria-current')).toBe('page');
  });

  it('embedded, the light sits at the right end of the bar', async () => {
    fixture.destroy();
    Object.defineProperty(TestBed.inject(ShellContext), 'embedded', { value: true });
    const embedded = TestBed.createComponent(AnalysePage);
    await embedded.whenStable();
    const end = (embedded.nativeElement as HTMLElement).querySelector('ls-section-bar .end')!;
    expect(end.lastElementChild!.localName).toBe('ls-session-light');
  });

  it('loads anew when it is opened for another app than the analysis runs for', async () => {
    session.set({ sessionToken: 't' });
    fixture.destroy();
    TestBed.createComponent(AnalysePage).destroy();
    expect(redirect).not.toHaveBeenCalled();
    TestBed.inject(LeanScopeLaunch).locate('?repo=7&app=other');
    TestBed.createComponent(AnalysePage).destroy();
    expect(redirect).toHaveBeenCalledTimes(1);
  });

  it('starts expanded with an accessible control for the catalog', () => {
    const toggle = root.querySelector<HTMLButtonElement>('.catalog-toggle button')!;
    const panel = root.querySelector<HTMLElement>('#variable-catalog')!;

    expect(toggle.getAttribute('aria-controls')).toBe(panel.id);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(toggle.getAttribute('aria-label')).toBe('Datensatz ausblenden');
    expect(toggleIcon()).toBe('panel-left-close');
    expect(panel.getAttribute('aria-hidden')).toBe('false');
    expect(panel.hasAttribute('inert')).toBe(false);
    expect(root.querySelector('.ask-view.catalog-closed')).toBeNull();
  });

  it('collapses the catalog, flips the chevron, makes its controls inert and keeps focus on the toggle', async () => {
    const toggle = root.querySelector<HTMLButtonElement>('.catalog-toggle button')!;
    const closeIconPath = toggle.querySelector('path')!.getAttribute('d');
    toggle.focus();
    toggle.click();
    await fixture.whenStable();

    expect(root.querySelector('.ask-view.catalog-closed')).not.toBeNull();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.getAttribute('aria-label')).toBe('Datensatz einblenden');
    expect(toggleIcon()).toBe('panel-left-open');
    expect(toggle.querySelector('path')!.getAttribute('d')).not.toBe(closeIconPath);
    const panel = root.querySelector<HTMLElement>('#variable-catalog')!;
    expect(panel.getAttribute('aria-hidden')).toBe('true');
    expect(panel.hasAttribute('inert')).toBe(true);
    expect(document.activeElement).toBe(toggle);
  });

  it('reopens the same catalog without losing its search or expanded question', async () => {
    const panel = root.querySelector<HTMLElement>('#variable-catalog')!;
    const search = panel.querySelector<HTMLInputElement>('input[type="search"]')!;
    search.value = 'Alter';
    search.dispatchEvent(new Event('input'));
    panel.querySelector<HTMLButtonElement>('.row')!.click();
    await fixture.whenStable();
    expect(panel.querySelector('.detail')).not.toBeNull();

    const toggle = root.querySelector<HTMLButtonElement>('.catalog-toggle button')!;
    toggle.click();
    await fixture.whenStable();
    toggle.click();
    await fixture.whenStable();

    expect(root.querySelector('#variable-catalog')).toBe(panel);
    expect(search.value).toBe('Alter');
    expect(panel.querySelector('.detail')).not.toBeNull();
    expect(panel.hasAttribute('inert')).toBe(false);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(root.querySelector('.ask-view.catalog-closed')).toBeNull();
    expect(catalog.load).toHaveBeenCalledTimes(1);
  });

  it('hides unmatched variables, including in search', async () => {
    const panel = root.querySelector<HTMLElement>('#variable-catalog')!;
    expect(panel.textContent).not.toContain('Weitere Variablen');
    expect(panel.textContent).not.toContain('lfdn');

    const search = panel.querySelector<HTMLInputElement>('input[type="search"]')!;
    search.value = 'lfdn';
    search.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    expect(panel.querySelectorAll('.row')).toHaveLength(0);
    expect(panel.querySelector('.groups .empty')?.textContent).toContain('Keine Variable passt');
  });

  it('keeps label-matched variables searchable in their question block', async () => {
    const panel = root.querySelector<HTMLElement>('#variable-catalog')!;
    const search = panel.querySelector<HTMLInputElement>('input[type="search"]')!;
    search.value = 'Kundensegmente';
    search.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    expect(panel.querySelector('h3')?.textContent).toBe('Block S');
    expect(panel.querySelectorAll('.row')).toHaveLength(1);
    expect(panel.querySelector('.row')?.textContent).toContain('Segmente');
    expect(panel.querySelector('ds-code-pill')?.textContent).toBe('S44');
  });

  it('title-cases uppercase sidebar labels without changing mixed-case labels or catalog data', async () => {
    const panel = root.querySelector<HTMLElement>('#variable-catalog')!;
    const labels = Array.from(panel.querySelectorAll('.row .label'), (label) => label.textContent?.trim());
    expect(labels).toContain('Kauffrequenz Süsswaren - Online/Offline');
    expect(labels).toContain('E-Mobilität');
    expect(catalog.catalog()?.questions.find((question) => question.code === 'A3')?.label)
      .toBe('KAUFFREQUENZ SÜSSWAREN - ONLINE/OFFLINE');

    const search = panel.querySelector<HTMLInputElement>('input[type="search"]')!;
    search.value = 'süsswaren';
    search.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(panel.querySelectorAll('.row')).toHaveLength(1);
    expect(panel.querySelector('ds-code-pill')?.textContent).toBe('A3');
  });
});
