import { buildRoute, type Frame, type Piece, type Reach, type Stop } from '../lib/route.ts';
import { createDisc, lineWidth, type DiscView } from './disc.ts';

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

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const figures = marked.filter(e => e.dataset.line === 'disc');
  const [views] = await Promise.all([Promise.all(figures.map(createDisc)), document.fonts.ready]);
  const finished = new Set<DiscView>();
  let parts: Part[] = [];
  let total = 0, drawn = 0, last = 0, frame = 0;
  const playing = new Set<DiscView>();

  function measure(): { stops: Stop[]; frame: Frame } {
    const origin = body.getBoundingClientRect(), width = lineWidth();
    /** Moves the middle of the line so that both of its edges fall between screen pixels. */
    const snap = (v: number): number => Math.round((v - width / 2) * devicePixelRatio) / devicePixelRatio + width / 2;
    const stops = marked.map((e): Stop => {
      const r = e.getBoundingClientRect(), left = r.left - origin.left, top = r.top - origin.top;
      switch (e.dataset.line) {
        case 'start': return { kind: 'start', y: top };
        case 'down': return { kind: 'down', y: top + r.height };
        case 'track': return { kind: 'track', y: top };
        case 'at': {
          const em = parseFloat(getComputedStyle(e).fontSize);
          return { kind: 'at', cx: left + r.width / 2, y: snap(top + r.height - 0.076 * em), r: 0.66 * em, stem: 0.085 * em };
        }
        default: {
          const from = snap(left), to = snap(left + r.width);
          return { kind: 'disc', cx: (from + to) / 2, cy: top + r.height / 2, r: (to - from) / 2 };
        }
      }
    });
    const page = Math.min(origin.width, 1600), track = parseFloat(getComputedStyle(root).getPropertyValue('--track'));
    return { stops, frame: { right: snap((origin.width + page) / 2 - track), corner: 2 * track, lineWidth: width } };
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
    if (piece.kind === 'path') {
      const path = element('path', { d: piece.d, fill: 'none', stroke: 'currentColor', 'stroke-width': lineWidth() });
      layer.append(path);
      addLine(path, piece.start.y, piece.reach);
      return;
    }
    // The @ is a filled shape, uncovered by a thick line that follows its centre.
    const mask = element('mask', { id: 'at-mask', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: '100%', height: '100%' });
    const spine = element('path', { d: piece.spine, fill: 'none', stroke: '#fff', 'stroke-width': 24 });
    mask.append(spine);
    layer.append(mask, element('path', { d: piece.outline, fill: 'currentColor', mask: 'url(#at-mask)' }));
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

  /** Length of the line from its start down to a height on the page. */
  function lengthAt(y: number): number {
    for (const { path, reach, offset, length, top } of parts) {
      const beyond = path ? reach.findIndex(r => r.y > y) : -1;
      if (beyond < 0) continue;
      const to = reach[beyond], from = reach[beyond - 1] ?? { at: 0, y: top };
      const share = from.y >= y ? 0 : (y - from.y) / (to.y - from.y);
      return offset + Math.min(length, from.at + share * (to.at - from.at));
    }
    return total;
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
    for (const { disc, bottom } of parts) {
      if (disc && !finished.has(disc) && bottom < scrollY) { disc.finish(); finished.add(disc); }
    }
    const atEnd = scrollY + innerHeight >= root.scrollHeight - 2;
    const pen = atEnd ? Infinity : scrollY + PEN * innerHeight;
    const waiting = parts.filter(p => p.disc && !finished.has(p.disc)), next = waiting.at(0);
    const goal = Math.min(next ? next.offset : total, lengthAt(pen)); // the line waits for a disc that is still being drawn
    drawn = Math.max(drawn, Math.min(lengthAt(scrollY), goal)); // anything above the screen is simply there
    if (goal > drawn) {
      const elapsed = Math.min(100, last ? now - last : 16.7);
      drawn += (goal - drawn) * (1 - (1 - EASE) ** (elapsed / 16.7));
      if (goal - drawn < 1) drawn = goal;
    }
    show();
    if (next && drawn >= next.offset - 0.5 && next.top < scrollY + innerHeight) {
      // The portrait has the stage to itself. After a jump, all the project pictures on screen wind up together.
      const group = next.disc === views[0] ? [next] : waiting.filter(p => p === next || (p.top + p.bottom) / 2 <= pen);
      for (const { disc } of group) {
        if (!disc || playing.has(disc)) continue;
        playing.add(disc);
        disc.play().then(() => { finished.add(disc); wake(); });
      }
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
