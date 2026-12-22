import { readFileSync, readdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { mockIamSession } from './support/mock-iam-session';

test('@workspace-v2 缺省图小图和高清图保持同一画面', async ({ page }) => {
  const assets = 'src/assets';
  const compact = `${assets}/empty-state-720`;
  for (const name of readdirSync(compact).filter((file) => file.endsWith('.webp'))) {
    const pair = [compact, assets].map((folder) =>
      readFileSync(`${folder}/${name}`).toString('base64')
    );
    const difference = await page.evaluate(async (sources) => {
      // 在同一底色上比较缩略图，避免透明边缘的不可见 RGB 差异干扰结果。
      const canvas = document.createElement('canvas');
      canvas.width = 48;
      canvas.height = 32;
      const context = canvas.getContext('2d')!;
      context.fillStyle = '#808080';
      const frames = [];
      for (const source of sources) {
        const response = await fetch(`data:image/webp;base64,${source}`);
        const image = await createImageBitmap(await response.blob(), {
          resizeWidth: canvas.width,
          resizeHeight: canvas.height,
          resizeQuality: 'high'
        });
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0);
        image.close();
        frames.push(context.getImageData(0, 0, canvas.width, canvas.height).data);
      }
      const [small, large] = frames;
      return small.reduce((sum, value, i) => sum + Math.abs(value - large[i]), 0) / small.length;
    }, pair);
    expect(difference, name).toBeLessThan(5);
  }
});

for (const dpr of [1, 2]) {
  test.describe(`普通错误页 ${dpr}x`, () => {
    test.use({ viewport: { width: 1366, height: 850 }, deviceScaleFactor: dpr });

    test('@workspace-v2 工作台不下载缺省图，404 只下载对应清晰度的一张', async ({ page }) => {
      await mockIamSession(page);
      await page.addInitScript(() => localStorage.setItem('active_theme', 'whatsapp'));
      const images: string[] = [];
      page.on('request', (request) => {
        if (request.resourceType() === 'image' && request.url().includes('empty-state-')) {
          images.push(request.url());
        }
      });

      await page.goto('/overview');
      await expect(page.getByRole('button', { name: '切换主题模式' })).toBeVisible();
      expect(images).toHaveLength(0);

      await page.goto('/missing-illustration-test');
      const illustration = page.getByTestId('default-error-illustration');
      const width = await illustration.evaluate(async (image: HTMLImageElement) => {
        await image.decode();
        return image.naturalWidth;
      });
      expect(images).toHaveLength(1);
      expect(width).toBe(dpr === 1 ? 720 : 1080);
    });
  });
}

test('@workspace-v2 缺省图靠近视口才加载，滚动后保持占位高度', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/elements/empty-states');

  const figures = page.locator('main figure');
  const first = figures.first().locator('img[src]');
  const last = figures.last();
  await expect(first).toBeVisible();
  await expect(last).not.toBeInViewport();
  await expect(last.locator('img[src]')).toHaveCount(0);
  const measureHeight = () => last.evaluate((figure) => figure.getBoundingClientRect().height);
  const height = await measureHeight();

  await last.scrollIntoViewIfNeeded();
  await last.locator('img[src]').evaluate((image: HTMLImageElement) => image.decode());
  expect(await measureHeight()).toBe(height);
  await expect(first).toHaveCount(1);
});
