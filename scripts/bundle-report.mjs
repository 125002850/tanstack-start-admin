import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { build, normalizePath } from 'vite';
import { measure, readRoutes, routeFiles, staticFiles } from './bundle-graph.mjs';

const {
  values: { mode }
} = parseArgs({ options: { mode: { type: 'string', default: 'production' } } });
if (!['production', 'trial'].includes(mode)) throw new Error('Expected --mode production or trial');

const rootDir = normalizePath(process.cwd()) + '/';
const dynamic = new Map();
const routeModules = new Map();
const packages = new Map();
function packageFor(id) {
  const marker = '/node_modules/';
  const index = id.lastIndexOf(marker);
  if (index < 0 || id.includes('\0')) return;
  const path = id.slice(index + marker.length);
  const name = path.match(/^(@[^/]+\/)?[^/]+/)?.[0];
  if (!name || name.startsWith('.')) return;
  const root = id.slice(0, index + marker.length) + name;
  if (!packages.has(root)) {
    const { version } = JSON.parse(readFileSync(`${root}/package.json`, 'utf8'));
    packages.set(root, { name, version, parsed: 0, rendered: 0, renderedLength: 0 });
  }
  return packages.get(root);
}

const { output } = await build({
  mode,
  logLevel: 'error',
  build: { write: false },
  plugins: [
    {
      name: 'bundle-report',
      generateBundle() {
        for (const id of this.getModuleIds()) {
          const pkg = packageFor(id);
          if (pkg) pkg.parsed++;
          if (!id.startsWith(rootDir + 'src/routes/')) continue;
          dynamic.set(id, this.getModuleInfo(id).dynamicallyImportedIds);
          const path = id.split('/src/routes/')[1];
          if (/\.tsx?$/.test(path)) routeModules.set(path.replace(/\.tsx?$/, ''), id);
        }
      }
    }
  ]
});
const chunks = new Map(output.filter((c) => c.type === 'chunk').map((c) => [c.fileName, c]));
const html = String(output.find((c) => c.fileName === 'index.html').source);
const sizes = new Map();
const generated = [];
const testModules = new Set();
for (const [name, chunk] of chunks) {
  sizes.set(name, measure(chunk.code));
  for (const [id, m] of Object.entries(chunk.modules)) {
    if (!m.renderedLength) continue;
    const pkg = packageFor(id);
    if (pkg) {
      pkg.rendered++;
      pkg.renderedLength += m.renderedLength;
    } else if (id.startsWith(rootDir + 'src/')) {
      const file = id.slice(rootDir.length);
      if (
        /^src\/test\/|\/__tests__\/|\.(test|spec|test-support|test-harness|test-mocks)\./.test(file)
      )
        testModules.add(file);
      if (file.includes('/generated/') && file.endsWith('.ts')) {
        const functions = [
          ...readFileSync(file, 'utf8').matchAll(/^export (?:async )?function (\w+)/gm)
        ];
        const retained = new Set(m.renderedExports);
        if (functions.length)
          generated.push({
            file,
            declared: functions.length,
            retained: functions.filter(([, fn]) => retained.has(fn)).length
          });
      }
    }
  }
}
function total(files) {
  let bytes = 0,
    gzipBytes = 0;
  for (const file of files) {
    const size = sizes.get(file);
    bytes += size.bytes;
    gzipBytes += size.gzipBytes;
  }
  return { files: files.size, bytes, gzipBytes };
}
const entry = staticFiles(
  chunks,
  [...chunks.values()]
    .filter((c) => c.isEntry || html.includes('/' + c.fileName + '"'))
    .map((c) => c.fileName)
);
if (!entry.size) throw new Error('Missing JS entry');
const routes = readRoutes(readFileSync('src/routeTree.gen.ts', 'utf8'), routeModules);
const pages = [];
for (const [name, route] of routes) {
  if (!route.path) continue;
  const extra = routeFiles(chunks, dynamic, routes, name).difference(entry);
  pages.push({
    id: route.id,
    path: route.fullPath,
    cold: total(entry.union(extra)),
    extra: total(extra),
    extraFiles: [...extra].sort()
  });
}
pages.sort((a, b) => b.cold.gzipBytes - a.cold.gzipBytes || a.id.localeCompare(b.id));
const dependencies = [...packages.values()].sort(
  (a, b) => b.renderedLength - a.renderedLength || a.name.localeCompare(b.name)
);
const emitted = dependencies.filter((p) => p.rendered);
const duplicates = emitted.filter((p) =>
  emitted.some((other) => other !== p && other.name === p.name)
);
const report = {
  mode,
  js: total(new Set(chunks.keys())),
  entry: total(entry),
  entryFiles: [...entry].sort(),
  routes: pages,
  duplicates,
  dependencies,
  generated,
  testModules: [...testModules],
  assets: Object.fromEntries(sizes)
};
mkdirSync('artifacts', { recursive: true });
const file = `artifacts/bundle-${mode}.json`;
writeFileSync(file, JSON.stringify(report, null, 2) + '\n');
console.table({ js: report.js, entry: report.entry });
console.table(
  pages
    .slice(0, 10)
    .map(({ path, cold, extra }) => ({ path, ...cold, extraGzipBytes: extra.gzipBytes }))
);
console.log(
  `${pages.length} routes, ${duplicates.length} package copies in duplicate groups, ${testModules.size} test modules. Report: ${file}`
);
