import { expect, test } from '@playwright/test';
import { mockLoginInfo } from './support/mock-login-info';
import { ssoClientId, ssoTokenStorageKey } from './support/sso-storage';

const logoutPath = '/sso-test-logout';

test('@workspace-v2 SSO 初始化 401 必须确认后退出，Esc 和遮罩不可关闭', async ({
  page,
  baseURL
}) => {
  await mockLoginInfo(page);
  await page.route('**/api/getLoginInfo', (route) =>
    route.fulfill({
      status: 401,
      json: { data: { logoutUrl: `${baseURL}${logoutPath}` } }
    })
  );
  await page.route(`**${logoutPath}`, (route) =>
    route.fulfill({ contentType: 'text/html', body: '<h1>已退出</h1>' })
  );
  await page.goto('/overview');
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toBeVisible();
  await expect(page.getByRole('heading', { name: '系统异常' })).toHaveCount(0);
  await expect(page).toHaveURL(/\/overview$/);
  await page.keyboard.press('Escape');
  await page.locator('[data-slot="alert-dialog-overlay"]').click({ position: { x: 5, y: 5 } });
  await expect(dialog).toBeVisible();
  expect(await page.evaluate((key) => localStorage.getItem(key), ssoTokenStorageKey)).toBeNull();
  await page.screenshot({ path: '/tmp/oig-sso-session-expired.png' });
  await dialog.getByRole('button', { name: '确认', exact: true }).click();
  await expect(page).toHaveURL(`${baseURL}${logoutPath}`);
});

test('@workspace-v2 旧公共 token 不影响本项目无 token 时自动换票', async ({ page, baseURL }) => {
  await mockLoginInfo(page);
  await page.addInitScript((key) => {
    localStorage.removeItem(key);
    localStorage.setItem('sso_token', 'legacy-other-app');
  }, ssoTokenStorageKey);
  let authHeader: string | undefined;
  await page.route('**/api/getLoginInfo', (route) => {
    authHeader = route.request().headers().authorization;
    return route.fulfill({
      status: 401,
      json: { data: { loginUrl: `${baseURL}/sso-test-login` } }
    });
  });
  await page.route('**/sso-test-login', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<h1>SSO 换票</h1>' })
  );
  await page.goto('/overview?tab=orders');
  await expect(page).toHaveURL(`${baseURL}/sso-test-login`);
  expect(authHeader).toBeUndefined();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
});

test('@workspace-v2 业务接口 401 显示一个全局提示且不自动退出', async ({ page }) => {
  await mockLoginInfo(page);
  await page.route('**/api/system/dict/global/types/list-all', (route) =>
    route.fulfill({ status: 401, json: { message: 'Unauthorized' } })
  );
  await page.goto('/system-management/dictionaries');
  await expect(page.getByRole('alertdialog')).toHaveCount(1);
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await expect(page).toHaveURL(/\/system-management\/dictionaries$/);
  await expect(page.locator('[data-sonner-toast]')).toHaveCount(0);
});

for (const field of ['code', 'rspCode']) {
  test(`@workspace-v2 HTTP 200 的 ${field}=401 统一显示失效确认`, async ({ page }) => {
    await mockLoginInfo(page);
    await page.route('**/api/getLoginInfo', (route) =>
      route.fulfill({ json: { [field]: '401' }, headers: { Authorization: 'must-not-restore' } })
    );
    await page.goto('/overview');
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await expect(page.getByRole('heading', { name: '系统异常' })).toHaveCount(0);
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(0);
    expect(await page.evaluate((key) => localStorage.getItem(key), ssoTokenStorageKey)).toBeNull();
  });
}

test('@workspace-v2 首次登录缺少地址时显示重试而不是 500', async ({ page }) => {
  await mockLoginInfo(page);
  await page.addInitScript((key) => localStorage.removeItem(key), ssoTokenStorageKey);
  await page.route('**/api/getLoginInfo', (route) => route.fulfill({ status: 401, json: {} }));
  await page.goto('/overview');
  await expect(page.getByText('暂时无法登录', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: '重试', exact: true })).toBeVisible();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await expect(page.locator('[data-sonner-toast]')).toHaveCount(0);
});

for (const allowed of [true, false]) {
  test(
    '@workspace-v2 SSO 恢复站内地址 ' + (allowed ? '一次性恢复' : '仍校验菜单权限'),
    async ({ page, baseURL }) => {
      await mockLoginInfo(page);
      await page.addInitScript((key) => localStorage.removeItem(key), ssoTokenStorageKey);
      await page.route('**/api/getLoginInfo', (route) => {
        if (!route.request().headers().authorization) {
          return route.fulfill({
            status: 401,
            json: { data: { loginUrl: baseURL + '/sso-test-login' } }
          });
        }
        if (allowed) return route.fallback();
        return route.fulfill({
          json: {
            rspCode: '200',
            msg: 'ok',
            success: true,
            data: { userId: 'workspace-e2e', userName: 'tester', realName: '测试', menuData: [] }
          }
        });
      });
      await page.route('**/sso-test-login', (route) =>
        route.fulfill({ contentType: 'text/html', body: '<h1>SSO 换票</h1>' })
      );
      await page.route('**/api/system/operation-audit/**', (route) =>
        route.fulfill({ json: { code: 200, data: { list: [], total: 0 } } })
      );
      await page.goto('/system-management/operation-audit?ignored=value');
      await expect(page).toHaveURL(baseURL + '/sso-test-login');

      const callbackQuery = new URLSearchParams({
        token: 'e2e-return-token',
        clientId: ssoClientId
      });
      await page.goto('/overview?' + callbackQuery);
      await expect(page).toHaveURL(baseURL + '/system-management/operation-audit');
      if (allowed) {
        await expect(page.getByRole('tab', { name: /^操作审计/ })).toBeVisible();
        await page.goto('/overview?' + callbackQuery);
        await expect(page).toHaveURL(/\/overview\?/);
        await expect(page.getByRole('tab', { name: /^仪表盘/ })).toBeVisible();
      } else {
        await expect(page.getByText('无权限访问', { exact: true })).toBeVisible();
      }
    }
  );
}
