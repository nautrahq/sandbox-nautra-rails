// Runs the image off the main thread: Nautra boots it, and answers `http` messages by asking the
// server that listens inside.
import { createLinux } from '../engine/nautra.mjs';
import kernel from '../engine/kernel.wasm?url';
import { Cookies, exchange } from './http.js';

const IMAGE = `${import.meta.env.BASE_URL}image/`;
const part = (name, state, detail = {}) => postMessage({ type: 'part', part: name, state, ...detail });
const say = message => postMessage({ type: 'say', message });
const cookies = new Cookies();
let vm;
let ended;
let port;
let log = '';

async function fetchOk(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} を取得できませんでした（${response.status}）`);
  return response;
}

function counted(body, onBytes) {
  return body.pipeThrough(
    new TransformStream({
      transform(chunk, controller) {
        onBytes(chunk.byteLength);
        controller.enqueue(chunk);
      }
    })
  );
}

// Reports the bytes received of each part of the picture.
function meter(sizes) {
  const loaded = {};
  for (const [name, total] of Object.entries(sizes)) part(name, 'loading', { loaded: 0, total });
  return name => bytes => {
    loaded[name] = (loaded[name] || 0) + bytes;
    part(name, loaded[name] >= sizes[name] ? 'loaded' : 'loading', { loaded: loaded[name], total: sizes[name] });
  };
}

// Follows the start by what the guest does: the arm64 code translated so far, and what it prints.
function follow(steps) {
  const all = steps.at(-1).count;
  let count = 0;
  let at = -1;
  const enter = next => {
    if (at >= 0) part(steps[at].part, 'done');
    at = next;
    if (steps[at]) {
      part(steps[at].part, 'running', { share: 0 });
      say(steps[at].say);
    }
  };
  return {
    translated(more) {
      count += more;
      part('nautra', 'running', { count, share: Math.min(1, count / all) });
      if (at < 0) {
        part('linux', 'done');
        enter(0);
      }
      const step = steps[at];
      if (!step) return;
      const from = steps[at - 1]?.count ?? 0;
      part(step.part, 'running', { share: Math.min(0.98, Math.max(0, (count - from) / (step.count - from))) });
    },
    said(text) {
      while (steps[at]?.until && text.includes(steps[at].until)) {
        console.debug(`${steps[at].part}: ${count}`);
        enter(at + 1);
      }
    },
    answered() {
      console.debug(`answered: ${count}`);
      while (steps[at]) enter(at + 1);
    }
  };
}

async function boot({ memoryMiB, port: listens, steps, first, host }) {
  if (typeof WebAssembly.Suspending !== 'function' || typeof WebAssembly.promising !== 'function')
    throw new Error('このブラウザには、Nautra の実行に必要な WebAssembly の機能（JSPI）がありません。パソコンの新しい Chrome か Edge で開いてください。');
  port = listens;
  const image = await (await fetchOk(`${IMAGE}image.json`)).json();
  const sizes = { nautra: image.kernelSize };
  for (const layer of image.layers) sizes[layer.part] = (sizes[layer.part] || 0) + layer.size;
  say('Nautra と Linux イメージをダウンロードしています');
  const received = meter(sizes);
  const [engine, ...layers] = await Promise.all([
    fetchOk(kernel)
      .then(({ body }) => new Response(counted(body, received('nautra'))).arrayBuffer())
      .then(wasm => URL.createObjectURL(new Blob([wasm], { type: 'application/wasm' }))),
    ...image.layers.map(async ({ file, part: name }) => {
      const { body } = await fetchOk(IMAGE + file);
      const tar = counted(body, received(name)).pipeThrough(new DecompressionStream('gzip'));
      return { name: file, data: new Uint8Array(await new Response(tar).arrayBuffer()) };
    })
  ]);
  say('Nautra で Linux を起動しています');
  part('nautra', 'running', { count: 0, share: 0 });
  part('linux', 'running', { share: 0.5 });
  const started = follow(steps);
  vm = await createLinux({
    kernel: engine,
    layers,
    memoryMiB,
    publish: [port],
    workdir: image.workdir || '/',
    args: image.args,
    env: [...image.env, 'HOME=/root'],
    translated: started.translated,
    write(text) {
      log = (log + text).slice(-2000);
      console.debug(text.trimEnd());
      started.said(text);
    }
  });
  URL.revokeObjectURL(engine);
  ended = vm.done.then(code => {
    throw new Error(`Linux が終了しました（終了コード ${code}）：${log.slice(-600)}`);
  });
  ended.catch(error => postMessage({ type: 'ended', error: error.message }));
  // Waits for the server to listen, and for the application to answer.
  const answer = await http({ method: 'GET', path: first, headers: { Host: host, Accept: 'text/html' } });
  if (answer.status >= 500) throw new Error(`最初のページが ${answer.status} を返しました：${log.slice(-600)}`);
  started.answered();
}

async function http({ headers, ...request }) {
  const answer = await Promise.race([ended, exchange(vm.open(port), { ...request, headers: { ...headers, ...cookies.header } })]);
  cookies.take(answer.headers);
  return { ...answer, headers: answer.headers.filter(([name]) => name !== 'set-cookie') };
}

self.onmessage = async ({ data: { id, type, value } }) => {
  try {
    const result = await (type === 'boot' ? boot(value) : http(value));
    postMessage({ id, result }, result?.body ? [result.body] : []);
  } catch (error) {
    console.error(error);
    postMessage({ id, error: error.message || String(error) });
  }
};
