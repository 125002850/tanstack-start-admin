import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  defaultParseSearch,
  defaultStringifySearch
} from '@tanstack/react-router';
import { expect, it } from 'vitest';
import { parseSearch, stringifySearch } from './search-params';

it('带长整数的链接首次打开和后续导航均保留原始 clientId，不附加引号', async () => {
  const id = '2125182559419351042';
  const history = createMemoryHistory({
    initialEntries: [`/portal/overview?clientId=${id}`]
  });
  const root = createRootRoute();
  const dashboard = createRoute({ getParentRoute: () => root, path: '/overview' });
  const router = createRouter({
    routeTree: root.addChildren([dashboard]),
    basepath: '/portal',
    history,
    parseSearch,
    stringifySearch
  });
  await router.load();
  expect(router.state.location.search).toEqual({ clientId: id });
  await router.navigate({ to: '.', search: (prev) => ({ ...prev, page: 2 }) });
  expect(history.location.search).toBe(`?clientId=${id}&page=2`);
});

it('保留安全整数边界以外的正负整数和重复参数', () => {
  const query =
    '?id=9007199254740992&id=42&id=2125182559419351042&other=-9007199254740993&max=9007199254740991';
  const parsed = parseSearch(query);
  expect(parsed).toEqual({
    id: ['9007199254740992', 42, '2125182559419351042'],
    other: '-9007199254740993',
    max: Number.MAX_SAFE_INTEGER
  });
  expect(parseSearch(stringifySearch(parsed))).toEqual(parsed);
});

it('普通参数沿用 Router 默认的读写规则', () => {
  const query =
    '?page=2&flag=true&price=1.5&codes=%5B1%2C2%5D&filter=%7B%22a%22%3A1%7D&code=0012&empty=&name=abc';
  const parsed = defaultParseSearch(query);
  expect(parseSearch(query)).toEqual(parsed);
  expect(stringifySearch(parsed)).toBe(defaultStringifySearch(parsed));
});
