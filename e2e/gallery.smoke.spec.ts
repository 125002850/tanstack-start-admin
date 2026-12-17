import { test, expect } from '@playwright/test';
import { mockIamSession } from './support/mock-iam-session';
test.beforeEach(async ({ page }) => {
  await mockIamSession(page);
});
test('@workspace-v2 组件目录可定位、切换、查看源码及刷新还原', async ({ page }) => {
  await page.goto('/components');
  await page.getByLabel('搜索组件').fill('明细');
  await page.getByRole('link', { name: '行内明细' }).click();
  await expect(page.getByText('SO-1024')).toBeVisible();
  await page.getByRole('button', { name: '示例代码' }).click();
  await expect(page.locator('pre code')).toContainText('rowDetail');
  await page.reload();
  await expect(page.getByText('SO-1024')).toBeVisible();
  await page.getByRole('link', { name: '树形表格' }).click();
  await expect(page.getByRole('button', { name: '全部展开' })).toBeVisible();
});
test('@workspace-v2 各组件可加载预览与对应源码', async ({ page }) => {
  await page.goto('/components');
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  for (const name of [
    '时间与时长',
    '员工选择',
    '业务对象选择',
    '部门树选择',
    '时间线',
    '图片预览',
    '分步表单',
    '可编辑表格',
    '文本差异',
    '抽屉与弹窗',
    '按钮与反馈'
  ]) {
    await page.getByRole('link', { name, exact: true }).click();
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
    await expect(page.getByText('加载示例…')).toHaveCount(0);
    await page.getByRole('button', { name: '示例代码' }).click();
    await expect(page.locator('pre code')).toContainText('import');
    expect(errors).toEqual([]);
  }
});
test('@workspace-v2 标准列表可区分加载、空态和失败，重试恢复内容', async ({ page }) => {
  await page.goto('/components?component=DataTable&example=list');
  await page.getByRole('button', { name: '加载中', exact: true }).click();
  const loading = page.getByRole('status').filter({ hasText: '正在加载客户列表' });
  await expect(loading.locator('svg')).toBeVisible();
  const skeleton = page.locator('[data-slot="data-table-skeleton"]');
  await expect(skeleton).toBeVisible();
  await expect(page.getByText(/暂无数据|暂无客户|没有匹配的客户/)).toHaveCount(0);
  await page.getByRole('button', { name: '空数据', exact: true }).click();
  await expect(loading).toHaveCount(0);
  await expect(skeleton).toHaveCount(0);
  await expect(page.getByText('暂无客户')).toBeVisible();
  await page.getByRole('button', { name: '失败', exact: true }).click();
  await expect(page.getByText('客户列表加载失败')).toBeVisible();
  await page.getByRole('button', { name: '重新加载', exact: true }).click();
  const view = page
    .getByRole('row')
    .filter({ hasText: '星河科技' })
    .getByRole('button', { name: '查看', exact: true });
  await expect(view.locator('svg')).toBeVisible();
  await view.click();
  await expect(page.getByText('星河科技 · 陈晓')).toBeVisible();
});

test('@workspace-v2 时间与时长的切月箭头对齐月份标题，选日和改时后回显', async ({ page }) => {
  await page.goto('/components?example=date-time');
  const trigger = page.locator('#gallery-time');
  await trigger.click();
  const panel = page.getByRole('dialog');
  const caption = panel.getByText('2026年12月', { exact: true });
  await expect(caption).toBeVisible();
  const buttons = panel.locator('nav button');
  await expect(buttons).toHaveCount(2);
  // 同一帧读取标题与按钮，避免弹层入场动画在两次测量之间改变位置。
  const offsets = await caption.evaluate((title) => {
    const centerY = (element: Element) => {
      const rect = element.getBoundingClientRect();
      return rect.top + rect.height / 2;
    };
    const titleY = centerY(title);
    return Array.from(title.closest('[role="dialog"]')!.querySelectorAll('nav button'), (button) =>
      Math.abs(centerY(button) - titleY)
    );
  });
  expect(offsets).toHaveLength(2);
  for (const offset of offsets) expect(offset).toBeLessThan(2);
  await buttons.last().click();
  await expect(panel.getByText('2027年1月', { exact: true })).toBeVisible();
  await buttons.first().click();
  await panel.getByText('19', { exact: true }).click();
  await panel.locator('input[type=time]').fill('14:35');
  await panel.getByRole('button', { name: '完成' }).click();
  await expect(trigger).toContainText('2026-12-19 14:35');
});

test('@workspace-v2 可编辑表格在普通、扩大和窄屏预览中完整展示分页', async ({ page }) => {
  await page.goto('/components?example=editing');
  const demo = page.getByTestId('data-table-editing-example');
  await expect(demo.getByText('记录 001', { exact: true })).toBeVisible();
  const checkLayout = async () => {
    const next = demo.getByRole('button', { name: '前往下一页' });
    await expect(next).toBeVisible();
    await next.scrollIntoViewIfNeeded();
    await expect(next).toBeInViewport({ ratio: 1 });
    expect(
      await demo.evaluate((el) => {
        const panel = el.parentElement!;
        return panel.scrollHeight - panel.clientHeight;
      })
    ).toBeLessThanOrEqual(1);
    await next.click({ trial: true, timeout: 3000 });
  };
  await checkLayout();
  await page.getByLabel('扩大预览').click();
  await checkLayout();
  await page.getByLabel('收起预览').click();
  await page.setViewportSize({ width: 390, height: 844 });
  await demo.locator('summary').click();
  await checkLayout();
});

test('@workspace-v2 树形表格完整展示操作区，展开后可在表内滚动到最后一行', async ({ page }) => {
  await page.goto('/components?example=tree');
  const demo = page.getByTestId('data-table-tree-example');
  const viewport = demo.locator('[data-slot="scroll-area-viewport"]').first();
  await demo.getByRole('button', { name: '全部展开' }).click();
  await expect(demo.getByText('张三').first()).toBeVisible();
  const checkLayout = async () => {
    expect(
      await demo.evaluate((el) => el.parentElement!.scrollHeight - el.parentElement!.clientHeight)
    ).toBeLessThanOrEqual(1);
    await viewport.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    await expect(demo.getByText('业务资源 30')).toBeVisible();
    await viewport.evaluate((el) => {
      el.scrollTop = 0;
    });
  };
  await checkLayout();
  const height = await viewport.evaluate((el) => el.clientHeight);
  await page.getByLabel('扩大预览').click();
  await expect.poll(() => viewport.evaluate((el) => el.clientHeight)).toBeGreaterThan(height);
  await checkLayout();
  await page.getByLabel('收起预览').click();
  await page.setViewportSize({ width: 390, height: 844 });
  await checkLayout();
  await demo.getByRole('button', { name: '全部收起' }).click();
  await expect(demo.getByText('张三')).toHaveCount(0);
  await expect(demo.getByText('客户数据')).toBeVisible();
});

test('@workspace-v2 业务对象跨页选择后确认回填', async ({ page }) => {
  await page.goto('/components?example=object-picker');
  await page.getByRole('button', { name: '选择客户' }).click();
  const dialog = page.getByRole('dialog');
  const first = dialog.getByLabel('选择行', { exact: true }).first();
  await first.click();
  await dialog.getByRole('button', { name: '前往下一页' }).click();
  await first.click();
  await dialog.getByRole('button', { name: '确认选择（2）' }).click();
  await expect(page.getByText(/示例客户 1、示例客户 \d+/)).toBeVisible();
});

test('@workspace-v2 员工可跨部门选择并按工号搜索', async ({ page }) => {
  await page.goto('/components?example=employee');
  await page.getByRole('button', { name: '选择员工' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByText('设计部').click();
  await expect(dialog.getByLabel('选择陈晓')).toHaveCount(0);
  await dialog.getByLabel('选择林悦').click();
  await dialog.getByText('销售部').click();
  await dialog.getByPlaceholder('搜索姓名或工号').fill('E002');
  await expect(dialog.getByLabel('选择周宁')).toHaveCount(0);
  await dialog.getByLabel('选择陈晓').click();
  await dialog.getByRole('button', { name: '确认选择' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText('林悦', { exact: true })).toBeVisible();
  await expect(page.getByText('陈晓', { exact: true })).toBeVisible();
});

test('@workspace-v2 标准列表和行内明细随内容增高，状态提示和末行无需在预览内滚动', async ({
  page
}) => {
  await page.goto('/components?example=list');
  const preview = page.locator('[data-slot="card"]').filter({ hasText: '交互预览' });
  const viewport = preview.locator('[data-slot="scroll-area-viewport"]').first();
  const checkFit = async () => {
    await expect
      .poll(() => viewport.evaluate((el) => el.scrollHeight - el.clientHeight))
      .toBeLessThanOrEqual(1);
    expect(await preview.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  };
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 720 });
    await page.getByRole('link', { name: '标准列表' }).click();
    for (const state of ['默认', '空数据', '失败']) {
      await preview.getByRole('button', { name: state, exact: true }).click();
      await checkFit();
    }
    await page.getByRole('link', { name: '行内明细' }).click();
    for (const id of [1024, 1025, 1026])
      await preview.getByRole('button', { name: '展开 SO-' + id }).click();
    await expect(preview.getByText(/工作站 × 2/)).toBeVisible();
    await checkFit();
    await page.getByLabel('扩大预览').click();
    await checkFit();
    await page.getByLabel('收起预览').click();
  }
});

test('@workspace-v2 组件规范切换工作区页签后保留当前示例与输入', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (/Could not find an active match|WorkspaceSlotErrorBoundary/.test(message.text()))
      errors.push(message.text());
  });
  await page.goto('/components');
  await page.getByRole('link', { name: '文本差异' }).click();
  const input = page.getByLabel('修改后的内容');
  await input.fill('切换页签后保留的草稿');
  await page.getByRole('tab', { name: /^仪表盘/ }).click();
  await expect(page).toHaveURL(/\/overview$/);
  expect(errors).toEqual([]);
  await page.getByRole('tab', { name: '组件规范', exact: true }).click();
  await expect(page).toHaveURL(/example=diff/);
  await expect(input).toHaveValue('切换页签后保留的草稿');
  expect(errors).toEqual([]);
});

test('@workspace-v2 分步表单重置和提交按钮对齐并可提交', async ({ page }) => {
  await page.goto('/forms/multi-step');
  const name = page.getByRole('textbox', { name: '配置项名称' });
  await name.fill('待重置');
  const reset = page.getByRole('button', { name: '重置', exact: true });
  await reset.click();
  await expect(name).toHaveValue('');
  await name.fill('示例配置');
  await page.getByRole('combobox', { name: '分类' }).click();
  await page.getByRole('option', { name: '系统配置' }).click();
  await page.getByRole('spinbutton', { name: '优先级' }).fill('1');
  const next = page.getByRole('button', { name: /下一步/ });
  await next.click();
  await page.getByRole('textbox', { name: '描述' }).fill('用于验证分步表单按钮对齐的配置说明');
  await next.click();
  const submit = page.getByRole('button', { name: '提交', exact: true });
  await expect(submit).toBeVisible();
  const bounds = (button: HTMLElement) => {
    const { y, width, height } = button.getBoundingClientRect();
    return { y, width, height };
  };
  expect(await reset.evaluate(bounds)).toEqual(await submit.evaluate(bounds));
  await submit.click();
  await expect(page.getByText('配置项创建成功！')).toBeVisible();
});
