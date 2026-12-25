import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  output,
  signal,
} from '@angular/core';
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';
import { DsButton, DsIcon } from '@leanscope/app-kit-angular/design-system';
import { BoardService } from '../state/board.service';
import { exportJson, importJson, type Tile } from '../state/board.store';
import { BoardTile, type TilePatch } from './board-tile';
import { COLUMNS, boardRows, type Rect } from './layout';

gsap.registerPlugin(Flip);

const ROW = 64; // px per grid row; matches --row in the template styles

interface Gesture {
  id: string;
  mode: 'move' | 'resize';
  startX: number;
  startY: number;
  rect: Rect;
  cell: { w: number; h: number };
}

/** The dashboard: pinned findings on a 12-column grid. */
@Component({
  selector: 'app-board-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BoardTile, DsButton, DsIcon],
  templateUrl: './board-view.html',
  styleUrl: './board-view.scss',
})
export class BoardView {
  readonly backToAsk = output<void>();
  readonly toReport = output<void>();

  private readonly service = inject(BoardService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  protected readonly board = this.service.board;
  protected readonly tiles = this.service.tiles;
  protected readonly rows = computed(() => Math.max(boardRows(this.tiles()), 6));
  protected readonly columns = COLUMNS;
  protected readonly gesture = signal<Gesture | null>(null);
  /** Live preview rect while dragging / resizing. */
  protected readonly preview = signal<Rect | null>(null);
  protected readonly versions = this.service.versions;
  protected readonly notice = signal<string | null>(null);

  protected readonly rectOf = (tile: Tile): Rect => {
    const g = this.gesture();
    return g?.id === tile.id && this.preview() ? this.preview()! : tile;
  };

  protected edit(tile: Tile, patch: TilePatch): void {
    this.service.store.trigger.edit({ id: tile.id, patch });
  }

  protected unpin(tile: Tile): void {
    this.flip(() => this.service.store.trigger.unpin({ answerId: tile.answerId }));
  }

  protected rename(title: string): void {
    this.service.store.trigger.rename({ title });
  }

  protected start(tile: Tile, mode: Gesture['mode'], event: PointerEvent): void {
    event.preventDefault();
    const grid = this.host.querySelector<HTMLElement>('.grid');
    if (!grid) return;
    const width = grid.getBoundingClientRect().width;
    this.gesture.set({
      id: tile.id,
      mode,
      startX: event.clientX,
      startY: event.clientY,
      rect: { x: tile.x, y: tile.y, w: tile.w, h: tile.h },
      cell: { w: width / COLUMNS, h: ROW },
    });
    this.preview.set({ x: tile.x, y: tile.y, w: tile.w, h: tile.h });
    const move = (e: PointerEvent) => this.track(e);
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      this.commit();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }

  /** Arrow keys move the tile; with Shift they resize it. */
  protected keyMove(tile: Tile, event: KeyboardEvent): void {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!d) return;
    event.preventDefault();
    const rect = event.shiftKey ? { w: tile.w + d[0], h: tile.h + d[1] } : { x: tile.x + d[0], y: tile.y + d[1] };
    this.flip(() => this.service.store.trigger.place({ id: tile.id, rect }));
  }

  protected saveVersion(): void {
    const name = prompt('Name der Version', this.board().title);
    if (name === null) return;
    const v = this.service.saveVersion(name);
    this.say(v ? `Gespeichert als v${v.version}.` : 'Projekt noch nicht geladen, bitte gleich noch einmal.');
  }

  protected restore(id: string): void {
    const v = this.versions().find((x) => x.id === id);
    if (v) this.flip(() => this.service.store.trigger.restore({ board: v.board }));
  }

  protected download(): void {
    const latest = this.versions()[0];
    const blob = exportJson(latest ?? { name: this.board().title, version: 0, savedAt: Date.now(), board: this.board() });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${slug(this.board().title)}${latest ? `-v${latest.version}` : ''}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  protected async upload(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const board = importJson(await file.text());
      this.flip(() => this.service.store.trigger.restore({ board }));
      this.say('Dashboard geladen.');
    } catch (err) {
      this.say(err instanceof Error ? err.message : 'Datei nicht lesbar.');
    }
  }

  private track(e: PointerEvent): void {
    const g = this.gesture();
    if (!g) return;
    const dx = Math.round((e.clientX - g.startX) / g.cell.w);
    const dy = Math.round((e.clientY - g.startY) / g.cell.h);
    this.preview.set(
      g.mode === 'move'
        ? { ...g.rect, x: Math.max(0, Math.min(COLUMNS - g.rect.w, g.rect.x + dx)), y: Math.max(0, g.rect.y + dy) }
        : { ...g.rect, w: Math.max(3, Math.min(COLUMNS - g.rect.x, g.rect.w + dx)), h: Math.max(3, g.rect.h + dy) },
    );
  }

  private commit(): void {
    const g = this.gesture();
    const rect = this.preview();
    this.gesture.set(null);
    this.preview.set(null);
    if (g && rect) this.flip(() => this.service.store.trigger.place({ id: g.id, rect }));
  }

  /** Applies a layout change and lets GSAP Flip animate every tile to its new place. */
  private flip(change: () => void): void {
    const tiles = this.host.querySelectorAll('app-board-tile');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const state = reduced ? null : Flip.getState(tiles);
    change();
    if (!state) return;
    afterNextRender(
      () => {
        const motion = parseFloat(getComputedStyle(this.host).getPropertyValue('--motion-slow')) || 480;
        Flip.from(state, { duration: motion / 1000, ease: 'power3.inOut', absolute: false, nested: true, prune: true });
      },
      { injector: this.injector },
    );
  }

  private say(text: string): void {
    this.notice.set(text);
    setTimeout(() => this.notice.set(null), 3000);
  }
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[äöüß]/g, (c) => ({ ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' })[c] ?? c)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'dashboard';
