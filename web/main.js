// The page around the application: it starts the server in a worker, shows how far that has come,
// and then shows the application, whose requests come back here through the service worker.
import page from '../page.json';
import config from '../site.config.js';
import { LaunchStack } from './launch_stack.js';
import { choose, current, LANGUAGES, Said, say } from './words.js';

const $ = id => document.getElementById(id);
const BASE = import.meta.env.BASE_URL;
const APP = `${BASE}app`;
const PHASES = ['download', 'start'];
const inApp = location.pathname.startsWith(`${APP}/`) ? location.pathname + location.search : null;
const opens = inApp || APP + config.opens;

const stack = new LaunchStack($('stack'), config.parts);
const pending = new Map();
const received = new Map();
const started = new Map();
const news = new Map();
let worker;
let sequence = 0;
let running = false;
let frame = 0;
// What the title, the line under it and the error say, kept to be said again in another language.
let title = ['starting'];
let status = ['preparing'];
let error = null;

// Read by the tests.
window.nautra = { ready: false, error: null };

function speak() {
  document.documentElement.lang = { zh: 'zh-Hans' }[current()] ?? current();
  for (const element of document.querySelectorAll('[data-t]')) element.textContent = say(element.dataset.t);
  for (const element of document.querySelectorAll('[data-label]')) element.setAttribute('aria-label', say(element.dataset.label));
  $('title').textContent = say(title[0], { name: page.NAME });
  $('status').textContent = status ? say(...status) : '';
  $('error').textContent = error ? (error.said ? say(error.said.what, error.said.values) : error.message) : '';
  $('hint').textContent = say(page.HINT);
  $('help').textContent = say(page.HELP);
  $('works').textContent = say(document.body.dataset.state === 'explaining' ? 'close' : 'works');
}

function tell(...what) {
  status = what;
  speak();
}

const fromWorker = data => Object.assign(new Error(data.error), { said: data.said });

function call(type, value, transfer = []) {
  return new Promise((resolve, reject) => {
    const id = ++sequence;
    pending.set(id, { resolve, reject });
    worker.postMessage({ id, type, value }, transfer);
  });
}

function receive({ data }) {
  if (data.type === 'say') tell(data.what);
  else if (data.type === 'part') {
    news.set(data.part, data);
    if (data.total) received.set(data.part, data);
    else if (data.part !== 'nautra') started.set(data.part, data.state === 'done' ? 1 : data.share);
    // Every drawing leaves layout behind for the browser to collect: ten a second are enough.
    frame ||= setTimeout(draw, 100);
  } else if (data.type === 'ended') fail(fromWorker(data));
  else {
    const { resolve, reject } = pending.get(data.id);
    pending.delete(data.id);
    if (data.error) reject(fromWorker(data));
    else resolve(data.result);
  }
}

function draw() {
  frame = 0;
  for (const one of news.values()) stack.show(one);
  news.clear();
  const sum = (list, key) => list.reduce((n, one) => n + one[key], 0);
  const bytes = [...received.values()];
  const shares = {
    download: sum(bytes, 'loaded') / (sum(bytes, 'total') || 1),
    // Everything but Nautra itself has to come up.
    start: [...started.values()].reduce((n, share) => n + share, 0) / (config.parts.length - 1)
  };
  const percent = Math.floor(((shares.download + shares.start) / 2) * 100);
  $('percent').textContent = percent;
  $('bar').setAttribute('aria-valuenow', String(percent));
  for (const phase of PHASES) {
    $('bar').querySelector(`[data-phase="${phase}"] b`).style.transform = `scaleX(${shares[phase]})`;
    $('phases').querySelector(`[data-phase="${phase}"]`).dataset.state = shares[phase] >= 1 ? 'done' : shares[phase] > 0 ? 'running' : 'waiting';
  }
}

function fail(cause) {
  running = false;
  error = cause;
  title = ['failed'];
  status = null;
  draw();
  stack.fail();
  document.body.dataset.state = 'failed';
  speak();
  window.nautra.error = $('error').textContent;
}

async function answer({ data, ports: [port] }) {
  if (!port) return;
  if (data.type === 'running?') {
    if (running) port.postMessage({ result: true });
    return;
  }
  try {
    const { body, headers } = data.value;
    if (/text\/html/.test(headers.accept)) told = current();
    const result = await call('http', { ...data.value, headers: { ...headers, 'accept-language': current() } }, body ? [body] : []);
    port.postMessage({ result }, [result.body]);
  } catch (error) {
    port.postMessage({ error: error.message });
  }
}

// The path asked for and not yet shown: a reload in between would drop it.
let wanted = null;
// The language the application was last asked for a page in. A page on its way when another is chosen
// comes in the one before, and takes the place of the reload: it is loaded again, once for each choice.
let told = null;
let chosen = false;
function visit(path) {
  wanted = path;
  $('app').src = path;
}

function follow() {
  wanted = null;
  const late = chosen && told !== current();
  chosen = false;
  if (late) return $('app').contentWindow.location.reload();
  const at = $('app').contentWindow.location;
  if (at.href !== 'about:blank') $('path').value = (at.pathname + at.search).slice(APP.length) || '/';
}

// One server for all tabs: each takes hundreds of megabytes.
function alone() {
  return new Promise(resolve => {
    navigator.locks.request(`${config.id}-server`, { ifAvailable: true }, lock => {
      resolve(lock !== null);
      return lock && new Promise(() => {});
    });
  });
}

async function start() {
  stack.reset();
  speak();
  if (!(await alone())) throw new Said('otherTab');
  if (!navigator.serviceWorker) throw new Said('noWorker');
  navigator.serviceWorker.addEventListener('message', answer);
  navigator.serviceWorker.startMessages();
  await navigator.serviceWorker.register(`${BASE}sw.js`);
  await navigator.serviceWorker.ready;
  if (inApp) history.replaceState(null, '', BASE);
  worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = receive;
  worker.onerror = event => fail(new Error(event.message || 'Web Worker'));
  const { memoryMiB, port, steps } = config;
  const since = performance.now();
  await call('boot', { memoryMiB, port, steps, first: opens, headers: { Host: location.host, Accept: 'text/html', 'accept-language': current() } });
  running = true;
  tell('opening');
  receive({ data: { type: 'part', part: 'screen', state: 'running', share: 0.5 } });
  await new Promise(resolve => {
    $('app').addEventListener('load', resolve, { once: true });
    visit(opens);
  });
  receive({ data: { type: 'part', part: 'screen', state: 'done' } });
  draw();
  $('app').addEventListener('load', follow);
  follow();
  title = ['running'];
  tell('took', { seconds: ((performance.now() - since) / 1000).toFixed(0) });
  await new Promise(resolve => setTimeout(resolve, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 900));
  document.body.dataset.state = 'running';
  window.nautra.ready = true;
}

$('go').addEventListener('submit', event => {
  event.preventDefault();
  visit(APP + ($('path').value.startsWith('/') ? '' : '/') + $('path').value);
});
$('back').addEventListener('click', () => $('app').contentWindow.history.back());
$('reload').addEventListener('click', () => $('app').contentWindow.location.reload());
$('works').addEventListener('click', () => {
  const open = document.body.dataset.state === 'running';
  document.body.dataset.state = open ? 'explaining' : 'running';
  $('works').setAttribute('aria-expanded', String(open));
  speak();
});
$('retry').addEventListener('click', () => location.reload());
$('language').innerHTML = Object.entries(LANGUAGES).map(([tag, name]) => `<option value="${tag}" lang="${tag}">${name}</option>`).join('');
$('language').value = current();
$('language').addEventListener('change', () => {
  choose($('language').value);
  chosen = true;
  speak();
  stack.speak();
  // The application is told by the request.
  if (running && wanted) $('app').contentWindow.location.replace(wanted);
  else if (running) $('app').contentWindow.location.reload();
});
start().catch(fail);
