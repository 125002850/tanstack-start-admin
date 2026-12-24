// @vitest-environment node
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'vite';
import { expect, it } from 'vitest';
import { createPreloadFilter } from '../../../vite.code-splitting';

it('保留入口和异步页面独有的预加载资源，去除已加载的共享 JS', async () => {
  const root = mkdtempSync(join(realpathSync(tmpdir()), 'oig-preload-'));
  try {
    const files = {
      'index.html': '<script type="module" src="/main.js"></script>',
      'main.js': "import './shared.js'; window.openPage = () => import('./page.js')",
      'shared.js': "console.log('shared')",
      'page.js':
        "import './shared.js'; import './detail.js'; import './page.css'; console.log('page')",
      'detail.js': "console.log('detail')",
      'page.css': '.page { color: red }'
    };
    for (const [name, content] of Object.entries(files)) writeFileSync(join(root, name), content);
    const preload = createPreloadFilter();
    const result = await build({
      root,
      configFile: false,
      logLevel: 'error',
      plugins: [preload.plugin],
      build: {
        write: false,
        modulePreload: { resolveDependencies: preload.resolveDependencies },
        rolldownOptions: {
          output: {
            chunkFileNames: '[name].js',
            assetFileNames: '[name][extname]',
            codeSplitting: {
              groups: [
                { name: 'shared', test: /shared\.js$/ },
                { name: 'detail', test: /detail\.js$/ }
              ]
            }
          }
        }
      }
    });
    if (!('output' in result)) throw new Error('预期单次构建产物');
    const { output } = result;
    const entry = output.find((file) => file.type === 'chunk' && file.isEntry);
    const html = output.find((file) => file.fileName === 'index.html');
    if (entry?.type !== 'chunk' || html?.type !== 'asset') throw new Error('缺少入口产物');
    expect(html.source).toContain('/shared.js');
    expect(entry.imports).toContain('shared.js');
    expect(entry.code.match(/shared\.js/g)).toHaveLength(1);
    expect(entry.code).toContain('detail.js');
    expect(entry.code).toContain('page.css');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
