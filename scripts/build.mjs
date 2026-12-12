import { createRequire } from 'node:module';
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = new URL('../', import.meta.url);
const at = (path) => new URL(path, root);
const files = await readdir(at('public/'));
const assets = Object.fromEntries(await Promise.all(files.map(async (name) => [name, await readFile(at(`public/${name}`), 'utf8')])));
const require = createRequire(import.meta.url);
assets['exceljs.min.js'] = await readFile(require.resolve('exceljs/dist/exceljs.min.js'), 'utf8');
assets['exceljs-license.txt'] = await readFile(require.resolve('exceljs/LICENSE'), 'utf8');
const worker = await readFile(at('worker/index.js'), 'utf8');
const neo4j = await readFile(at('worker/neo4j.js'), 'utf8');
const importLine = "import { assets } from './assets.js';";
const graphImport = "import { matchCatalog, neo4jConfigured, neo4jQuery } from './neo4j.js';";
if (!worker.includes(importLine) || !worker.includes(graphImport)) throw new Error('Worker build imports missing');
const bundle = worker.replace(importLine, () => `const assets = ${JSON.stringify(assets)};`)
  .replace(graphImport, () => neo4j.replace(/^export /gm, ''));

await rm(at('dist/'), { recursive: true, force: true });
await mkdir(at('dist/server/'), { recursive: true });
await writeFile(at('dist/server/index.js'), bundle);
await cp(at('drizzle/'), at('dist/drizzle/'), { recursive: true });
try {
  await cp(at('.openai/hosting.json'), at('dist/.openai/hosting.json'));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
console.log(`Built ${resolve('dist/server/index.js')}`);
