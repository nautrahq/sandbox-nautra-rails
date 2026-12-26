// What this page runs on, as slabs stacked from Nautra up to the screen. A slab fills as its bytes
// arrive, and takes its full colour once it runs.
import { current, say } from './words.js';

const DEPTH = 130;
const THICK = 20;
// Lays a 100 × 100 drawing on the top of a slab.
const ON_TOP = 'matrix(1.5 .65 -1.5 .65 150 0)';

// A frame of small squares around Nautra's symbol, lit one after another as code is translated.
const SIDE = 14;
const cells = Array.from({ length: SIDE * SIDE }, (_, n) => ({ x: n % SIDE, y: Math.floor(n / SIDE) }))
  .filter(({ x, y }) => Math.min(x, y, SIDE - 1 - x, SIDE - 1 - y) < 2)
  .sort((a, b) => Math.atan2(a.y - 6.5, a.x - 6.5) - Math.atan2(b.y - 6.5, b.x - 6.5))
  .map(({ x, y }) => `<rect class="cell" x="${3 + x * 6.75}" y="${3 + y * 6.75}" width="5" height="5" rx="1"/>`)
  .join('');
const SCREEN =
  '<path class="line" d="M4 14H96"/><circle class="mark" cx="9" cy="8" r="1.8"/><circle class="mark" cx="15" cy="8" r="1.8"/><circle class="mark" cx="21" cy="8" r="1.8"/><rect class="mark" x="10" y="24" width="46" height="9"/><path class="text" d="M10 44H88M10 56H80M10 68H86M10 80H60"/>';

const art = { nautra: cells, screen: SCREEN };

function slab({ id, logos = [] }) {
  const mid = DEPTH / 2;
  const top = `M150 0 300 ${mid} 150 ${DEPTH} 0 ${mid}Z`;
  const body = `<path class="left" d="M0 ${mid} 150 ${DEPTH}V${DEPTH + THICK}L0 ${mid + THICK}Z"/><path class="right" d="M300 ${mid} 150 ${DEPTH}V${DEPTH + THICK}L300 ${mid + THICK}Z"/><path class="top" d="${top}"/>`;
  const images = logos.map(([href, x, y, size]) => `<image href="${href}" x="${x}" y="${y}" width="${size}" height="${size}"/>`).join('');
  return `<svg viewBox="-2 -2 304 ${DEPTH + THICK + 4}" aria-hidden="true"><clipPath id="fill-${id}"><rect x="-2" y="-2" width="0" height="${DEPTH + THICK + 4}"/></clipPath>
<path class="shade" d="${top}" transform="translate(0 ${THICK + 12})"/><g class="ghost">${body}</g>
<g class="solid" clip-path="url(#fill-${id})">${body}<path class="edge" d="M0 ${mid} 150 ${DEPTH} 300 ${mid}"/><g transform="${ON_TOP}">${art[id] || ''}${images}</g></g></svg>`;
}

const megabytes = bytes => (bytes / 1e6).toFixed(bytes < 1e6 ? 2 : 1);

export class LaunchStack {
  #root;
  #parts;
  #rows = new Map();
  #last = new Map();

  constructor(root, parts) {
    this.#root = root;
    this.#parts = parts;
  }

  reset() {
    this.#last.clear();
    this.#root.innerHTML = this.#parts
      .map(
        (part, n) =>
          `<li data-part="${part.id}" data-state="waiting" style="z-index:${this.#parts.length - n};--top:${part.colors[0]};--left:${part.colors[1]};--right:${part.colors[2]}">${slab(part)}<div class="words"><strong></strong><span class="about"></span><span class="figure"></span></div></li>`
      )
      .join('');
    this.#rows = new Map(
      [...this.#root.children].map(row => [
        row.dataset.part,
        { row, fill: row.querySelector('clipPath rect'), figure: row.querySelector('.figure'), cells: [...row.querySelectorAll('.cell')] }
      ])
    );
    this.speak();
  }

  // Puts every row into the language of the moment.
  speak() {
    for (const part of this.#parts) {
      const { row, figure } = this.#rows.get(part.id);
      row.querySelector('strong').textContent = say(part.name);
      row.querySelector('.about').textContent = say(part.about);
      row.querySelector('.words').dataset.inside = say('inside');
      figure.textContent = say('waiting');
    }
    for (const news of this.#last.values()) this.show(news);
  }

  show(news) {
    this.#last.set(news.part, news);
    const { part, state, loaded, total, share, count } = news;
    const { row, fill, figure, cells: squares } = this.#rows.get(part);
    row.dataset.state = state;
    fill.setAttribute('width', String(state === 'loading' ? (loaded / total) * 304 : 304));
    if (state === 'loading') figure.textContent = `${megabytes(loaded)} / ${megabytes(total)} MB`;
    else if (state === 'loaded') figure.textContent = say('received', { size: megabytes(total) });
    else if (count !== undefined) {
      figure.textContent = say('translated', { count: count.toLocaleString(current()) });
      squares.forEach((square, n) => square.classList.toggle('on', n < share * squares.length));
    } else figure.textContent = say({ failed: 'stopped', done: part === 'screen' ? 'shown' : 'up' }[state] ?? 'coming');
  }

  // The parts a failed start had come to.
  fail() {
    for (const [part, { row, figure }] of this.#rows)
      if (row.dataset.state === 'loading' || (row.dataset.state === 'running' && part !== 'nautra')) {
        row.dataset.state = 'failed';
        figure.textContent = say('stopped');
        this.#last.set(part, { part, state: 'failed' });
      }
  }
}
