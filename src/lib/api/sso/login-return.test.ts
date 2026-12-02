import { beforeEach, describe, expect, it } from 'vitest';
import {
  consumeSsoLoginReturn,
  rememberSsoLoginReturn,
  setSsoLoginReturnRouteMatcher,
  stageSsoLoginReturn
} from './login-return';
import { ssoStorageKeys } from './storage-keys';

const returnPath = '/portal/records/D-001';
const clientId = 'test-client';

function callback(pathname = '/portal/overview', id = clientId) {
  return new URL(pathname + '?clientId=' + id + '&token=test', window.location.origin);
}

beforeEach(() => {
  sessionStorage.clear();
  stageSsoLoginReturn(callback(), '/portal', clientId);
  setSsoLoginReturnRouteMatcher((pathname) =>
    pathname === returnPath ? { searchKeys: ['tab', 'token'] } : undefined
  );
});

describe('SSO login return', () => {
  it('restores only configured query keys once under the app base path', () => {
    rememberSsoLoginReturn(
      new URL(returnPath + '?tab=details&token=discard&ignored=hidden', window.location.origin)
    );

    expect(stageSsoLoginReturn(callback(), '/portal', clientId)).toBe(true);
    expect(consumeSsoLoginReturn()).toBe(returnPath + '?tab=details');
    expect(consumeSsoLoginReturn()).toBeUndefined();
    expect(sessionStorage.getItem(ssoStorageKeys.loginReturnRoute)).toBeNull();
  });

  it('discards expired targets and callbacks from other clients or routes', () => {
    sessionStorage.setItem(
      ssoStorageKeys.loginReturnRoute,
      JSON.stringify({ href: returnPath, expiresAt: Date.now() - 1 })
    );
    expect(stageSsoLoginReturn(callback(), '/portal', clientId)).toBe(false);

    for (const response of [callback('/portal/overview', 'other'), callback('/records/D-001')]) {
      rememberSsoLoginReturn(new URL(returnPath, window.location.origin));
      expect(stageSsoLoginReturn(response, '/portal', clientId)).toBe(false);
      expect(sessionStorage.getItem(ssoStorageKeys.loginReturnRoute)).toBeNull();
    }
    expect(consumeSsoLoginReturn()).toBeUndefined();
  });

  it('checks the current policy again before resolving a stored route', () => {
    rememberSsoLoginReturn(new URL(returnPath, window.location.origin));
    expect(stageSsoLoginReturn(callback('/portal'), '/portal', clientId)).toBe(true);
    setSsoLoginReturnRouteMatcher(() => undefined);
    expect(consumeSsoLoginReturn()).toBeUndefined();
  });
});
