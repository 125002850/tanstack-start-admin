// @vitest-environment node
import { gzipSync } from 'node:zlib';
import { expect, it } from 'vitest';
import { measure, readRoutes, routeFiles, staticFiles } from './bundle-graph.mjs';

it('按 UTF-8 字节统计并独立压缩每个文件', () => {
  const code = '仪表盘';
  expect(measure(code)).toEqual({ bytes: 9, gzipBytes: gzipSync(Buffer.from(code)).length });
});

it('入口静态依赖遇到环和共享文件时只计一次', () => {
  const chunks = new Map([
    ['main', { imports: ['shared', 'vendor'], dynamicImports: ['page'] }],
    ['vendor', { imports: ['shared'] }],
    ['shared', { imports: ['vendor'] }]
  ]);
  expect([...staticFiles(chunks, ['main', 'shared'])]).toEqual(['main', 'shared', 'vendor']);
  expect(() => staticFiles(chunks, ['missing'])).toThrow(/missing/);
});

it('累计父布局和二次懒加载，排除错误页及同一分包中其他路由的动态依赖', () => {
  const source = `
import { Route as rootRouteImport } from './routes/__root'
import { Route as AppRouteImport } from './routes/_app'
import { Route as HomeRouteImport } from './routes/_app/home'
id: '/_app'
path: ''
fullPath: '/'
preLoaderRoute: typeof AppRouteImport
parentRoute: typeof rootRouteImport
id: '/_app/home'
path: '/home'
fullPath: '/home'
preLoaderRoute: typeof HomeRouteImport
parentRoute: typeof AppRoute`;
  const modules = new Map([
    ['__root', 'root'],
    ['_app', 'layout'],
    ['_app/home', 'home']
  ]);
  const routes = readRoutes(source, modules);
  const split = 'home?tsr-split=component';
  const dynamic = new Map([
    ['layout', ['shell', 'layout?tsr-split=errorComponent']],
    ['home', [split]],
    [split, ['page']]
  ]);
  const chunks = new Map(
    ['shell', split, 'page', 'shared'].map((fileName) => [
      fileName,
      {
        fileName,
        moduleIds: [fileName],
        imports: fileName === 'shared' ? [] : ['shared'],
        dynamicImports: ['other']
      }
    ])
  );
  expect(routeFiles(chunks, dynamic, routes, 'HomeRouteImport')).toEqual(
    new Set(['shell', split, 'page', 'shared'])
  );
  expect(() => readRoutes(source.replace('fullPath', 'renamed'), modules)).toThrow(/Incomplete/);
});
