// Builds the arm64 Linux image and lays its layers out as static files: public/image/.
import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';

const OCI = '.build/oci';
const OUT = 'public/image';
const blob = digest => `${OCI}/blobs/${digest.replace(':', '/')}`;
const json = async path => JSON.parse(await readFile(path, 'utf8'));

await rm('.build', { recursive: true, force: true });
await rm(OUT, { recursive: true, force: true });
await mkdir(OCI, { recursive: true });
await mkdir(OUT, { recursive: true });
execFileSync(
  'docker',
  ['buildx', 'build', '--platform', 'linux/arm64', '--provenance=false', '-f', 'image/Dockerfile', '-o', 'type=oci,dest=.build/image.tar', '.'],
  { stdio: 'inherit' }
);
execFileSync('tar', ['-xf', '.build/image.tar', '-C', OCI]);

let manifest = await json(`${OCI}/index.json`);
while (manifest.manifests) manifest = await json(blob(manifest.manifests[0].digest));
const { config, architecture, history } = await json(blob(manifest.config.digest));
if (architecture !== 'arm64') throw new Error(`arm64 expected, got ${architecture}`);

// Which part of the picture on the loading screen a layer belongs to.
const rules = (await json('image/parts.json')).map(([pattern, part]) => [new RegExp(pattern), part]);
const partOf = step => rules.find(([pattern]) => pattern.test(step))[1];
const steps = history.filter(step => !step.empty_layer).map(step => step.created_by);
if (steps.length !== manifest.layers.length) throw new Error('the image history does not match its layers');

const layers = [];
for (const [index, { digest, mediaType }] of manifest.layers.entries()) {
  if (!/gzip$/.test(mediaType)) throw new Error(`unexpected layer type ${mediaType}`);
  // Not .gz: some static servers would add Content-Encoding and unpack it early.
  const file = `layer${index}-${digest.slice(7, 19)}.bin`;
  await copyFile(blob(digest), `${OUT}/${file}`);
  layers.push({ file, part: partOf(steps[index]), size: (await stat(`${OUT}/${file}`)).size });
}
await writeFile(
  `${OUT}/image.json`,
  JSON.stringify({ env: config.Env, args: config.Cmd, workdir: config.WorkingDir, kernelSize: (await stat('engine/kernel.wasm')).size, layers }, null, 2)
);
console.log(`${layers.length} layers, ${(layers.reduce((n, l) => n + l.size, 0) / 1e6).toFixed(1)} MB`);
