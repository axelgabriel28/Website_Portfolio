import { buildRoute, type Doodle, type Frame, type Piece, type Reach, type Stop } from '../lib/route.ts';
import { createDisc, LINE_WIDTH, type DiscView } from './disc.ts';

const SVG = 'http://www.w3.org/2000/svg';
const PEN = 0.75;       // how far down the screen the line is drawn to
const EASE = 0.12;      // share of the remaining distance covered in one 60 Hz frame
const SETTLE_MS = 150;

/** One stretch of line, or one disc. Discs have no length of their own; the line waits for them. */
interface Part {
  offset: number; length: number;
  top: number; bottom: number;
  reach: Reach[];
  path?: SVGPathElement;
  disc?: DiscView | null;
}

export async function startLine(): Promise<void> {
  const root = document.documentElement, body = document.body;
  const layer = document.querySelector<SVGSVGElement>('[data-line-layer]');
  const marked = [...document.querySelectorAll<HTMLElement>('[data-line]')];
  if (!layer || !marked.length) return;

  const narrow = matchMedia('(width < 900px)');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const figures = marked.filter(e => e.dataset.line === 'disc');
  const [views] = await Promise.all([Promise.all(figures.map(createDisc)), document.fonts.ready]);
  const finished = new Set<DiscView>();
  let parts: Part[] = [];
  let total = 0, drawn = 0, last = 0, frame = 0;
  let playing: DiscView | undefined;

  function measure(): { stops: Stop[]; frame: Frame } {
    const origin = body.getBoundingClientRect();
    const box = (e: HTMLElement) => {
      const r = e.getBoundingClientRect();
      return { left: r.left - origin.left, top: r.top - origin.top, bottom: r.bottom - origin.top, width: r.width, height: r.height };
    };
    const stops: Stop[] = [];
    const lastRule = () => {
      const stop = stops.at(-1);
      return stop?.kind === 'rule' ? stop : undefined;
    };
    for (const e of marked) {
      const b = box(e), y = b.bottom - LINE_WIDTH / 2;
      switch (e.dataset.line) {
        case 'start': stops.push({ kind: 'start', x: b.left, y }); break;
        case 'rule': stops.push({ kind: 'rule', y }); break;
        case 'cross': stops.push({ kind: 'rule', y, onlyFrom: 'left' }); break;
        case 'tone': stops.push({ kind: 'tone', y: b.top }); break;
        case 'disc': stops.push({ kind: 'disc', cx: b.left + b.width / 2, cy: b.top + b.height / 2, r: b.width / 2 }); break;
        case 'at': {
          const em = parseFloat(getComputedStyle(e).fontSize);
          stops.push({ kind: 'at', cx: b.left + b.width / 2, y: b.bottom - 0.076 * em, r: 0.66 * em, stem: 0.1 * em });
          break;
        }
        case 'doodle': {
          const doodle: Doodle = { shape: e.dataset.shape as Doodle['shape'], x: b.left, width: b.width, height: b.height };
          const rule = lastRule();
          if (rule && Math.abs(rule.y - y) < 4) (rule.doodles ??= []).push(doodle);
          else stops.push({ kind: 'rule', y, doodles: [doodle] });
          break;
        }
        case 'step': {
          const rule = lastRule();
          if (rule && !narrow.matches) (rule.steps ??= []).push({ x: b.left, y });
          else stops.push({ kind: 'rule', y });
        }
      }
    }
    const page = Math.min(origin.width, 1600), side = (origin.width - page) / 2, track = narrow.matches ? 12 : 24;
    return { stops, frame: { left: side + track, right: side + page - track, corner: narrow.matches ? 24 : 40, lineWidth: LINE_WIDTH } };
  }

  function element<K extends keyof SVGElementTagNameMap>(name: K, attributes: Record<string, string | number>): SVGElementTagNameMap[K] {
    const e = document.createElementNS(SVG, name);
    for (const [key, value] of Object.entries(attributes)) e.setAttribute(key, String(value));
    return e;
  }

  // The route reports its own heights, because asking the browser for points along a path froze the page for half a second.
  function addLine(path: SVGPathElement, top: number, reach: Reach[]): void {
    const length = path.getTotalLength();
    parts.push({ offset: total, length, top, bottom: reach.at(-1)?.y ?? top, reach, path });
    path.setAttribute('stroke-dasharray', `${length} ${length + 10}`);
    total += length;
  }

  function add(piece: Piece, layer: SVGSVGElement): void {
    if (piece.kind === 'disc') {
      const disc = views[parts.filter(p => !p.path).length];
      disc?.layout(piece.r, piece.mirrored);
      parts.push({ offset: total, length: 0, top: piece.cy - piece.r, bottom: piece.cy + piece.r, reach: [], disc });
      return;
    }
    const color = `var(--${piece.tone})`;
    if (piece.kind === 'path') {
      const path = element('path', { d: piece.d, fill: 'none', stroke: color, 'stroke-width': LINE_WIDTH });
      layer.append(path);
      addLine(path, piece.start.y, piece.reach);
      return;
    }
    // The @ is a filled shape, uncovered by a thick line that follows its centre.
    const mask = element('mask', { id: 'at-mask', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: '100%', height: '100%' });
    const spine = element('path', { d: piece.spine, fill: 'none', stroke: '#fff', 'stroke-width': 24 });
    mask.append(spine);
    layer.append(mask, element('path', { d: piece.outline, fill: color, mask: 'url(#at-mask)' }));
    addLine(spine, piece.start.y, piece.reach);
  }

  function build(): void {
    const progress = total ? drawn / total : 0, { stops, frame } = measure();
    const pieces = buildRoute(stops, frame);
    layer!.replaceChildren();
    parts = [];
    total = 0;
    for (const piece of pieces) add(piece, layer!);
    drawn = progress * total;
    root.classList.add('line-on');
    wake();
  }

  /** Where the line may go now: down to the pen, but not past a disc that is still being drawn. */
  function target(): number {
    const atEnd = scrollY + innerHeight >= root.scrollHeight - 2;
    const pen = atEnd ? Infinity : scrollY + PEN * innerHeight;
    let reached = 0;
    for (const part of parts) {
      if (part.disc && !finished.has(part.disc)) {
        if (part.bottom >= scrollY) return part.offset;
        part.disc.finish(); // already scrolled past
        finished.add(part.disc);
      }
      if (!part.path) continue;
      const beyond = part.reach.findIndex(r => r.y > pen);
      if (beyond >= 0) {
        const to = part.reach[beyond], from = part.reach[beyond - 1] ?? { at: 0, y: part.top };
        const share = from.y >= pen ? 0 : (pen - from.y) / (to.y - from.y);
        return part.offset + Math.min(part.length, from.at + share * (to.at - from.at));
      }
      reached = part.offset + part.length;
    }
    return reached;
  }

  function show(): void {
    for (const { path, offset, length } of parts) {
      path?.setAttribute('stroke-dashoffset', String(length - Math.min(length, Math.max(0, drawn - offset))));
    }
    const complete = drawn >= total - 0.5 && parts.every(p => !p.disc || finished.has(p.disc));
    if (complete) root.dataset.lineDone = '';
  }

  function tick(now: number): void {
    frame = 0;
    if (calm.matches) {
      for (const { disc } of parts) if (disc) { disc.finish(); finished.add(disc); }
      drawn = total;
      show();
      return;
    }
    const elapsed = Math.min(100, last ? now - last : 16.7), goal = target();
    const above = parts.reduce((sum, p) => (p.path && p.bottom < scrollY ? p.offset + p.length : sum), 0);
    drawn = Math.max(drawn, Math.min(above, goal));
    if (goal > drawn) {
      drawn += (goal - drawn) * (1 - (1 - EASE) ** (elapsed / 16.7));
      if (goal - drawn < 1) drawn = goal;
    }
    show();
    const next = parts.find(p => p.disc && !finished.has(p.disc));
    if (next?.disc && !playing && drawn >= next.offset - 0.5 && next.top < scrollY + innerHeight) {
      const disc = playing = next.disc;
      disc.play().then(() => {
        finished.add(disc);
        playing = undefined;
        wake();
      });
    }
    last = drawn < goal ? now : 0;
    if (drawn < goal) wake();
  }

  function wake(): void {
    frame ||= requestAnimationFrame(tick);
  }

  build();
  addEventListener('scroll', wake, { passive: true });
  calm.addEventListener('change', wake);
  let pause = 0, size = `${body.clientWidth} ${body.clientHeight}`;
  new ResizeObserver(() => {
    clearTimeout(pause);
    pause = window.setTimeout(() => {
      const now = `${body.clientWidth} ${body.clientHeight}`;
      if (now !== size) { size = now; build(); } else wake();
    }, SETTLE_MS);
  }).observe(body);
}
