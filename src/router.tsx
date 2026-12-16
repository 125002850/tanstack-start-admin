import { RouteErrorPage } from '@/components/layout/route-error-page';
import { createRouter as createTanStackRouter } from '@tanstack/react-router';
import { routerWithQueryClient } from '@tanstack/react-router-with-query';
import { Icons } from '@/components/icons';
import { DefaultErrorPage } from '@/components/layout/default-error-page';
import { getQueryClient } from '@/lib/query-client';
import { hydrateFromUrl } from '@/lib/api/sso/session';
import { setSsoLoginReturnRouteMatcher } from '@/lib/api/sso/login-return';
import { getAppRouteStaticData } from '@/lib/router/app-route-meta';
import { resolveDashboardHomeHref } from '@/lib/router/dashboard-home';
import { parseSearch, stringifySearch } from '@/lib/router/search-params';
import { routeTree } from './routeTree.gen';

const DEFAULT_PENDING_MS = 2500;

function getRouterBasepath(): string | undefined {
  const baseUrl = import.meta.env.BASE_URL;

  if (!baseUrl || baseUrl === '/' || baseUrl === './') {
    return undefined;
  }

  const pathname = baseUrl.startsWith('http') ? new URL(baseUrl).pathname : baseUrl;
  const normalized = `/${pathname.replace(/^\/+|\/+$/g, '')}`;

  return normalized === '/' ? undefined : normalized;
}

function DefaultRouterNotFoundComponent() {
  return (
    <DefaultErrorPage
      code='404'
      title='页面不存在'
      description='访问的页面不存在或已被移动。'
      alertTitle='路由未匹配'
      alertDescription='请检查地址是否正确，或返回工作台继续操作。'
      action={{
        label: '返回工作台',
        icon: Icons.arrowRight,
        href: resolveDashboardHomeHref()
      }}
    />
  );
}

export function createRouter() {
  const basepath = getRouterBasepath();
  hydrateFromUrl(basepath);

  const queryClient = getQueryClient();

  const router = createTanStackRouter({
    routeTree,
    parseSearch,
    stringifySearch,
    ...(basepath ? { basepath } : {}),
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
    defaultPendingMs: DEFAULT_PENDING_MS,
    context: { queryClient },
    defaultErrorComponent: RouteErrorPage,
    defaultNotFoundComponent: DefaultRouterNotFoundComponent
  });

  setSsoLoginReturnRouteMatcher((pathname) => {
    const base = basepath ?? '';
    if (!pathname.startsWith(base + '/')) return;

    const { foundRoute, routeParams } = router.getMatchedRoutes(pathname.slice(base.length));
    if (!foundRoute?.id.startsWith('/_app/') || routeParams['**'] || routeParams['_splat']) return;

    const meta = getAppRouteStaticData(foundRoute);
    if (meta?.feature?.enabled !== false) return meta?.ssoLoginReturn;
  });
  return routerWithQueryClient(router, queryClient);
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createRouter>;
  }
}
