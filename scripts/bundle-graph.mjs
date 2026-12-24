import { gzipSync } from 'node:zlib';

export function measure(code) {
  return { bytes: Buffer.byteLength(code), gzipBytes: gzipSync(code).length };
}

export function staticFiles(chunks, roots) {
  const files = new Set(roots);
  for (const name of files) {
    const chunk = chunks.get(name);
    if (!chunk) throw new Error(`Unknown JS chunk: ${name}`);
    for (const dependency of chunk.imports) files.add(dependency);
  }
  return files;
}

// Only follow lazy imports declared by route modules, including TanStack's virtual splits.
// A shared output chunk can also contain imports belonging to unrelated pages.
export function routeFiles(chunks, dynamic, routes, name) {
  const roots = new Set();
  const modules = new Set();
  while (name !== 'rootRouteImport') {
    const route = routes.get(name);
    if (!route || modules.has(route.module)) throw new Error(`Invalid route hierarchy: ${name}`);
    modules.add(route.module);
    name = route.parent;
  }
  for (const id of modules) {
    if (!dynamic.has(id)) throw new Error(`Unknown route module: ${id}`);
    for (const target of dynamic.get(id)) {
      if (target.includes('?tsr-split=errorComponent')) continue;
      if (target.includes('?tsr-split=')) modules.add(target);
      const chunk =
        [...chunks.values()].find((c) => c.facadeModuleId === target) ??
        [...chunks.values()].find((c) => c.moduleIds.includes(target));
      if (!chunk) throw new Error(`Missing route chunk: ${target}`);
      roots.add(chunk.fileName);
    }
  }
  return staticFiles(chunks, roots);
}

export function readRoutes(source, routeModules) {
  const imports = new Map();
  for (const [, name, path] of source.matchAll(
    /import \{ Route as (\w+) \} from ['"]\.\/routes\/([^'"]+)['"]/g
  )) {
    imports.set(name, path);
  }
  const routes = new Map();
  const pattern =
    /id: '([^']+)'\s+path: '([^']*)'\s+fullPath: '([^']+)'\s+preLoaderRoute: typeof (\w+)\s+parentRoute: typeof (\w+)/g;
  for (const [, id, path, fullPath, name, parent] of source.matchAll(pattern)) {
    const module = routeModules.get(imports.get(name));
    if (!module) throw new Error(`Missing module for route ${id}`);
    routes.set(name, {
      id,
      path,
      fullPath,
      module,
      parent: parent.replace(/Route$/, 'RouteImport')
    });
  }
  if (!routes.size || routes.size !== imports.size - 1 || routes.size !== routeModules.size - 1) {
    throw new Error('Incomplete route mapping. Check src/routeTree.gen.ts format.');
  }
  return routes;
}
