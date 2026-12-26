// The page around the application: it starts the server in a worker, shows how far that has come,
// and then shows the application, whose requests come back here through the service worker.
import config from '../site.config.js';
import { LaunchStack } from './launch_stack.js';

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

// Read by the tests.
window.nautra = { ready: false, error: null };

function call(type, value, transfer = []) {
  return new Promise((resolve, reject) => {
    const id = ++sequence;
    pending.set(id, { resolve, reject });
    worker.postMessage({ id, type, value }, transfer);
  });
}

function receive({ data }) {
  if (data.type === 'say') $('status').textContent = data.message;
  else if (data.type === 'part') {
    news.set(data.part, data);
    if (data.total) received.set(data.part, data);
    else if (data.part !== 'nautra') started.set(data.part, data.state === 'done' ? 1 : data.share);
    frame ||= requestAnimationFrame(draw);
  } else if (data.type === 'ended') fail(new Error(data.error));
  else {
    const { resolve, reject } = pending.get(data.id);
    pending.delete(data.id);
    if (data.error) reject(new Error(data.error));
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

function fail(error) {
  running = false;
  window.nautra.error = error.message;
  draw();
  stack.fail();
  document.body.dataset.state = 'failed';
  $('title').textContent = `${config.name} を動かせませんでした`;
  $('status').textContent = '';
  $('error').textContent = error.message;
}

async function answer({ data, ports: [port] }) {
  if (!port) return;
  if (data.type === 'running?') {
    if (running) port.postMessage({ result: true });
    return;
  }
  try {
    const { body } = data.value;
    const result = await call('http', data.value, body ? [body] : []);
    port.postMessage({ result }, [result.body]);
  } catch (error) {
    port.postMessage({ error: error.message });
  }
}

function visit(path) {
  $('app').src = path;
}

function follow() {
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
  if (!(await alone())) throw new Error('別のタブで動いています。そのタブを使うか、閉じてからもう一度開いてください。');
  if (!navigator.serviceWorker) throw new Error('このブラウザでは Service Worker を使えません。プライベートウィンドウなら、通常のウィンドウで開いてください。');
  navigator.serviceWorker.addEventListener('message', answer);
  navigator.serviceWorker.startMessages();
  await navigator.serviceWorker.register(`${BASE}sw.js`);
  await navigator.serviceWorker.ready;
  if (inApp) history.replaceState(null, '', BASE);
  worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = receive;
  worker.onerror = event => fail(new Error(event.message || 'Web Worker が止まりました'));
  const { memoryMiB, port, steps } = config;
  const since = performance.now();
  await call('boot', { memoryMiB, port, steps, first: opens, host: location.host });
  running = true;
  $('status').textContent = '画面を開いています';
  receive({ data: { type: 'part', part: 'screen', state: 'running', share: 0.5 } });
  await new Promise(resolve => {
    $('app').addEventListener('load', resolve, { once: true });
    visit(opens);
  });
  receive({ data: { type: 'part', part: 'screen', state: 'done' } });
  draw();
  $('app').addEventListener('load', follow);
  follow();
  $('status').textContent = `${((performance.now() - since) / 1000).toFixed(0)}秒で起動しました`;
  $('title').textContent = `${config.name} が動いています`;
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
  $('works').textContent = open ? '画面に戻る' : '仕組み';
});
$('retry').addEventListener('click', () => location.reload());
start().catch(fail);
