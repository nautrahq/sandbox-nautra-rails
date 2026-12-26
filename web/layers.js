// The image's layers, unpacked into the browser's own storage as they arrive and read from there in
// the parts the kernel comes to. Nothing holds a whole layer in memory, and one that is kept is not
// fetched again. A browser that keeps nothing (a private window, a full disk) gets them in memory.
// The demos are served from one origin, so each has a place of its own.
const PLACE = `nautra-layers${import.meta.env.BASE_URL.replaceAll('/', '-')}`;
const LIST = 'kept.json';

async function* unpacked({ file }, fetchOk, onBytes) {
  const { body } = await fetchOk(file);
  const counted = new TransformStream({
    transform(chunk, controller) {
      onBytes(chunk.byteLength);
      controller.enqueue(chunk);
    }
  });
  yield* body.pipeThrough(counted).pipeThrough(new DecompressionStream('gzip'));
}

async function text(handle) {
  return (await handle.getFile()).text();
}

async function open() {
  const root = await navigator.storage.getDirectory();
  const place = await root.getDirectoryHandle(PLACE, { create: true });
  let kept = {};
  try {
    kept = JSON.parse(await text(await place.getFileHandle(LIST)));
  } catch {
    /* nothing kept, or a list that was not finished */
  }
  return { place, kept };
}

async function list({ place, kept }) {
  const file = await (await place.getFileHandle(LIST, { create: true })).createSyncAccessHandle();
  try {
    file.truncate(0);
    file.write(new TextEncoder().encode(JSON.stringify(kept)), { at: 0 });
    file.flush();
  } finally {
    file.close();
  }
}

const reader = (name, file, size) => ({
  name,
  size,
  read(from, count) {
    const part = new Uint8Array(Math.max(0, Math.min(count, size - from)));
    return part.subarray(0, file.read(part, { at: from }));
  }
});

async function stored(shelf, layer, name, fetchOk, onBytes) {
  const { file: key } = layer;
  const file = await (await shelf.place.getFileHandle(key, { create: true })).createSyncAccessHandle();
  try {
    if (key in shelf.kept && file.getSize() === shelf.kept[key]) {
      onBytes(layer.size);
      return reader(name, file, shelf.kept[key]);
    }
    file.truncate(0);
    let at = 0;
    for await (const chunk of unpacked(layer, fetchOk, onBytes)) {
      for (let done = 0; done < chunk.byteLength; ) {
        const wrote = file.write(chunk.subarray(done), { at });
        if (!wrote) throw new DOMException('the storage took no more', 'QuotaExceededError');
        done += wrote;
        at += wrote;
      }
    }
    file.flush();
    // Only a layer that is whole is in the list.
    shelf.kept[key] = at;
    return reader(name, file, at);
  } catch (error) {
    file.close();
    throw error;
  }
}

async function held(layer, name, fetchOk, onBytes) {
  const chunks = [];
  for await (const chunk of unpacked(layer, fetchOk, onBytes)) chunks.push(chunk);
  return { name, data: new Uint8Array(await new Blob(chunks).arrayBuffer()) };
}

// `received(part)` gives what counts the bytes of that part of the picture.
export async function layersOf(image, fetchOk, received) {
  const names = image.layers.map((_, n) => `layer${n}.tar`);
  let shelf = null;
  try {
    shelf = await open();
    const wanted = new Set(image.layers.map(({ file }) => file));
    for (const key of Object.keys(shelf.kept)) if (!wanted.has(key)) delete shelf.kept[key];
    // What an image that was here before left.
    for await (const name of shelf.place.keys()) if (name !== LIST && !(name in shelf.kept)) await shelf.place.removeEntry(name);
  } catch {
    shelf = null;
  }
  // An image may have the same layer twice, and a file is opened once.
  const opened = new Map();
  const layers = await Promise.all(
    image.layers.map((layer, n) => {
      const onBytes = received(layer.part);
      const before = opened.get(layer.file);
      if (before) {
        onBytes(layer.size);
        return before.then(same => ({ ...same, name: names[n] }));
      }
      let seen = 0;
      const count = bytes => {
        seen += bytes;
        onBytes(bytes);
      };
      const got = !shelf
        ? held(layer, names[n], fetchOk, count)
        : stored(shelf, layer, names[n], fetchOk, count).catch(error => {
            // The network's failure is the page's to tell; the storage's is not.
            if (error.said) throw error;
            onBytes(-seen);
            return held(layer, names[n], fetchOk, onBytes);
          });
      opened.set(layer.file, got);
      return got;
    })
  );
  if (shelf) await list(shelf).catch(() => {});
  return layers;
}
