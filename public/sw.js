// Hands every request under app/ to the page that runs the server, and its answer back.
const BASE = new URL(self.registration.scope).pathname;
const APP = `${BASE}app`;
const DROPPED = new Set(['connection', 'content-length', 'keep-alive', 'transfer-encoding', 'x-frame-options', 'strict-transport-security']);
const inApp = path => path === APP || path.startsWith(`${APP}/`);

// A frame made from a blob is outside every service worker, and what it asks for would miss the
// server (the editor of WordPress is one). Such a blob is handed over here, and served from app/.
const FRAMES = `${APP}/.frame/`;
const SHIM = new TextEncoder().encode(
  `<script>(()=>{const make=URL.createObjectURL;URL.createObjectURL=o=>{const c=navigator.serviceWorker&&navigator.serviceWorker.controller;if(!c||!(o instanceof Blob)||!/^text\\/html/.test(o.type))return make.call(URL,o);const id=crypto.randomUUID();c.postMessage({type:'frame',id,blob:o});return ${JSON.stringify(FRAMES)}+id}})()</script>`
);
const frames = new Map();
const frame = id => {
  if (!frames.has(id)) frames.set(id, Promise.withResolvers());
  return frames.get(id);
};
self.addEventListener('message', ({ data }) => {
  if (data.type === 'frame') frame(data.id).resolve(data.blob);
});

async function shimmed(body) {
  const head = /<head[^>]*>/i.exec(new TextDecoder('latin1').decode(body.slice(0, 4096)));
  if (!head) return body;
  const at = head.index + head[0].length;
  return new Blob([body.slice(0, at), SHIM, body.slice(at)]);
}

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (url.origin === location.origin && inApp(url.pathname)) event.respondWith(answer(event.request, url));
});

function ask(client, message, limit, transfer = []) {
  return new Promise((resolve, reject) => {
    const { port1, port2 } = new MessageChannel();
    const timer = limit && setTimeout(() => reject(new Error('no answer')), limit);
    port1.onmessage = ({ data }) => {
      clearTimeout(timer);
      if (data.error) reject(new Error(data.error));
      else resolve(data.result);
    };
    client.postMessage(message, [port2, ...transfer]);
  });
}

async function host() {
  // Asked rather than told by its address: that stays the one it was opened with, which may be under app/.
  const pages = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  return Promise.any(pages.map(page => ask(page, { type: 'running?' }, 2000).then(() => page))).catch(() => null);
}

async function answer(request, url) {
  if (url.pathname.startsWith(FRAMES))
    return new Response(await frame(url.pathname.slice(FRAMES.length)).promise, { headers: { 'content-type': 'text/html; charset=utf-8' } });
  const server = await host();
  // No page runs the server: the starting page does, and then opens this one.
  if (!server) return request.mode === 'navigate' ? fetch(BASE) : Response.error();
  const headers = Object.fromEntries(request.headers);
  // Firefox leaves it out here, and applications decide by it (WordPress, whether its editor works).
  headers['user-agent'] ??= navigator.userAgent;
  headers.host = url.host;
  headers['x-forwarded-proto'] = url.protocol.slice(0, -1);
  headers['x-forwarded-host'] = url.host;
  if (request.referrer.startsWith('http')) headers.referer = request.referrer;
  const reads = request.method === 'GET' || request.method === 'HEAD';
  if (!reads) headers.origin = url.origin;
  const body = reads ? null : await request.arrayBuffer();
  try {
    const got = await ask(server, { type: 'http', value: { method: request.method, path: url.pathname + url.search, headers, body } }, 0, body ? [body] : []);
    const empty = [204, 205, 304].includes(got.status) || request.method === 'HEAD';
    const page = request.mode === 'navigate' && got.headers.some(([name, value]) => name === 'content-type' && value.startsWith('text/html'));
    return new Response(empty ? null : page ? await shimmed(got.body) : got.body, { status: got.status, headers: got.headers.filter(([name]) => !DROPPED.has(name)) });
  } catch (error) {
    return new Response(`Nautra: ${error.message}`, { status: 502, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  }
}
