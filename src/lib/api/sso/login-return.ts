import { resolveDashboardHomeHref } from '@/lib/router/dashboard-home';
import { ssoStorageKeys } from './storage-keys';

const LOGIN_RETURN_TTL_MS = 10 * 60_000;
const MAX_LOGIN_RETURN_LENGTH = 2048;

type RoutePolicy = { readonly searchKeys?: readonly string[] };

let matchRoute: (pathname: string) => RoutePolicy | undefined = () => undefined;
let pendingReturn: { href: string; expiresAt: number } | undefined;

export function setSsoLoginReturnRouteMatcher(matcher: typeof matchRoute) {
  matchRoute = matcher;
}

function allowedHref(url: URL) {
  const policy = matchRoute(url.pathname);
  if (!policy) return;

  const search = new URLSearchParams();
  for (const [key, value] of url.searchParams) {
    if (key !== 'token' && key !== 'clientId' && policy.searchKeys?.includes(key)) {
      search.append(key, value);
    }
  }
  const query = search.toString();
  const href = url.pathname + (query ? '?' + query : '');
  if (href.length <= MAX_LOGIN_RETURN_LENGTH) return href;
}

export function rememberSsoLoginReturn(url: URL) {
  try {
    const href = allowedHref(url);
    if (href) {
      sessionStorage.setItem(
        ssoStorageKeys.loginReturnRoute,
        JSON.stringify({ href, expiresAt: Date.now() + LOGIN_RETURN_TTL_MS })
      );
    } else {
      sessionStorage.removeItem(ssoStorageKeys.loginReturnRoute);
    }
  } catch {}
}

/** Stages an eligible return without navigating before login and route validation. */
export function stageSsoLoginReturn(callback: URL, basepath: string, clientId: string) {
  pendingReturn = undefined;
  try {
    const value = sessionStorage.getItem(ssoStorageKeys.loginReturnRoute);
    sessionStorage.removeItem(ssoStorageKeys.loginReturnRoute);
    const pathname = callback.pathname.replace(/\/+$/, '');
    if (
      !value ||
      !clientId ||
      !callback.searchParams.get('token')?.trim() ||
      callback.searchParams.get('clientId') !== clientId ||
      (pathname !== basepath && pathname !== basepath + resolveDashboardHomeHref())
    ) {
      return false;
    }

    const { href, expiresAt } = JSON.parse(value);
    if (
      typeof href === 'string' &&
      href.startsWith('/') &&
      !href.startsWith('//') &&
      href.length <= MAX_LOGIN_RETURN_LENGTH &&
      typeof expiresAt === 'number' &&
      Number.isFinite(expiresAt) &&
      expiresAt > Date.now()
    ) {
      pendingReturn = { href, expiresAt };
      return true;
    }
  } catch {}
  return false;
}

export function consumeSsoLoginReturn() {
  const pending = pendingReturn;
  pendingReturn = undefined;
  if (!pending || pending.expiresAt <= Date.now()) return;

  try {
    const url = new URL(pending.href, window.location.origin);
    if (url.origin === window.location.origin) return allowedHref(url);
  } catch {}
}
