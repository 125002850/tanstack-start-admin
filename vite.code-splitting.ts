import type { Plugin, ResolveModulePreloadDependenciesFn } from 'vite';

export const viteCodeSplitting = { minSize: 32 * 1024 };

/** 动态导入执行时，发起模块和单页入口的静态依赖已加载，无需重复写进预加载表。 */
export function createPreloadFilter() {
  const imports = new Map<string, readonly string[]>();
  let entry: string | undefined;

  const plugin: Plugin = {
    name: 'oig:preload-graph',
    apply: 'build',
    generateBundle: {
      // Vite 在 generateBundle 阶段解析动态导入前需要拿到最终分包文件名。
      order: 'pre',
      handler(_, bundle) {
        imports.clear();
        const entries: string[] = [];
        for (const chunk of Object.values(bundle)) {
          if (chunk.type !== 'chunk') continue;
          imports.set(chunk.fileName, chunk.imports);
          if (chunk.isEntry) entries.push(chunk.fileName);
        }
        entry = entries.length === 1 ? entries[0] : undefined;
      }
    }
  };

  const resolveDependencies: ResolveModulePreloadDependenciesFn = (
    _,
    deps,
    { hostId, hostType }
  ) => {
    if (hostType !== 'js' || !imports.has(hostId)) return deps;
    const loaded = new Set([hostId]);
    if (entry) loaded.add(entry);
    for (const file of loaded) {
      for (const dependency of imports.get(file) ?? []) {
        if (imports.has(dependency)) loaded.add(dependency);
      }
    }
    return deps.filter((file) => !loaded.has(file));
  };

  return { plugin, resolveDependencies };
}
