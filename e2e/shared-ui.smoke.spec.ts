import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  // KBar 通过登录信息读取菜单权限，共享组件预览无需连接真实 SSO。
  await page.route('**/api/getLoginInfo', (route) =>
    route.fulfill({ json: { rspCode: '200', success: true, data: { menuData: [] } } })
  );
  // Vite 开发模式的模块请求会超过浏览器默认的 250 条资源记录。
  await page.addInitScript(() => performance.setResourceTimingBufferSize(3000));
  await page.goto('/src/test/fixtures/shared-ui-preview.html');
  await expect(page.getByRole('button', { name: '打开附件详情' })).toBeVisible();
  await expect(
    page
      .getByRole('region', { name: '条件画布编辑示例' })
      .locator('.react-flow__node[data-id="example-amount"]')
  ).toBeVisible();
});

test('共享选择器保留头部操作、搜索空态和 Escape 焦点恢复', async ({ page }) => {
  const trigger = page.getByRole('button', { name: '分类选择' });
  await trigger.click();
  await page.getByRole('button', { name: '选择全部候选' }).click();
  await expect(trigger).toContainText('候选 B');
  await page.getByRole('combobox').last().fill('没有对应候选');
  await expect(page.getByRole('status').filter({ hasText: '未找到匹配项' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
});

for (const mobile of [false, true]) {
  test(`图片预览支持缩放切图、嵌套 Escape 与焦点恢复 ${mobile ? 'mobile' : 'desktop'}`, async ({
    page
  }) => {
    await page.setViewportSize(mobile ? { width: 390, height: 844 } : { width: 1280, height: 900 });
    await page.getByRole('button', { name: '打开附件详情' }).click();
    const opener = page.getByRole('button', { name: '查看分组图片' });
    await opener.click();
    const preview = page.getByRole('dialog', { name: '图片预览' });
    await expect(preview.locator('[data-slot="image-preview-viewer"] img').first()).toBeVisible();
    await expect(preview.getByText('1 / 2', { exact: true })).toBeVisible();
    const image = preview.locator('[data-slot="image-preview-viewer"] img').first();
    const initialWidth = (await image.boundingBox())!.width;
    await preview.getByRole('button', { name: '缩放图片' }).click();
    await expect
      .poll(async () => (await image.boundingBox())?.width ?? 0)
      .toBeGreaterThan(initialWidth * 1.05);
    await page.keyboard.press('ArrowRight');
    await expect(preview.getByText('2 / 2', { exact: true })).toBeVisible();
    await page.screenshot({
      path: `/tmp/oig-backport-preview-${mobile ? 'mobile' : 'desktop'}.png`
    });
    await page.keyboard.press('Escape');
    await expect(preview).not.toBeVisible();
    await expect(page.getByRole('dialog', { name: '附件详情' })).toBeVisible();
    await expect(opener).toBeFocused();
  });
}

test('错误导航激活分区再聚焦，未保存导航可取消或确认', async ({ page }) => {
  await page.getByRole('button', { name: '定位首个错误' }).click();
  await expect(page.getByRole('textbox', { name: '邮箱' })).toBeFocused();
  await page.getByRole('textbox', { name: '未保存内容' }).fill('尚未保存');
  await page.getByRole('button', { name: '离开示例页' }).click();
  await expect(page.getByRole('alertdialog')).toContainText('未保存更改');
  await page.getByRole('button', { name: '留在页面' }).click();
  await expect(page.getByRole('textbox', { name: '未保存内容' })).toHaveValue('尚未保存');
  await page.getByRole('button', { name: '离开示例页' }).click();
  await page.getByRole('button', { name: '放弃更改并离开' }).click();
  await expect(page.getByText('已离开示例页', { exact: true })).toBeVisible();
});

test('明细表复用行列虚拟化，滚动可达末行并保留固定列', async ({ page }) => {
  const viewport = page.getByTestId('virtual-detail');
  await expect(viewport.getByText('R-0000', { exact: true })).toBeVisible();
  expect(await viewport.locator('tbody tr[data-row-index]').count()).toBeGreaterThan(0);
  expect(await viewport.locator('tbody tr[data-row-index]').count()).toBeLessThan(100);
  const firstPinned = viewport.getByText('R-0000', { exact: true });
  const pinnedLeft = (await firstPinned.boundingBox())!.x;
  await viewport.evaluate((element) => {
    element.scrollLeft = element.scrollWidth;
  });
  await expect
    .poll(async () => Math.abs(((await firstPinned.boundingBox())?.x ?? 0) - pinnedLeft))
    .toBeLessThan(2);
  await viewport.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
    element.scrollLeft = element.scrollWidth;
  });
  await expect(viewport.getByText('R-0399', { exact: true })).toBeVisible();
  await expect(viewport.getByText('399:27', { exact: true })).toBeVisible();
  await expect(page.locator('[data-component="text-diff"] [data-diff-kind="added"]')).toContainText(
    'new'
  );
  await expect(
    page.locator('[data-component="text-diff"] [data-diff-kind="removed"]')
  ).toContainText('old');
});

test('时长输入保留原文，条件树编辑支持撤销与只读', async ({ page }) => {
  await page.getByRole('textbox', { name: '超时时长', exact: true }).fill('001.25');
  await page.getByRole('combobox', { name: '超时时长单位' }).click();
  await page.getByRole('option', { name: '小时', exact: true }).click();
  await expect(page.getByLabel('时长结果')).toContainText('"value":"001.25","unit":"hour"');

  const tree = page.getByRole('region', { name: '条件树编辑示例' });
  await tree.getByRole('textbox', { name: '比较值', exact: true }).fill('250.000001');
  await expect(tree.getByLabel('条件结果')).toContainText('"rightValue":"250.000001"');
  await tree.getByRole('button', { name: '撤销条件修改' }).click();
  await expect(tree.getByRole('textbox', { name: '比较值', exact: true })).toHaveValue('100');
  await tree.getByRole('button', { name: '重做条件修改' }).click();
  await expect(tree.getByRole('textbox', { name: '比较值', exact: true })).toHaveValue(
    '250.000001'
  );
  await tree.getByRole('button', { name: '切换只读' }).click();
  await expect(tree.getByRole('textbox', { name: '待比较值' })).toBeDisabled();
  await expect(tree.getByRole('button', { name: '添加条件', exact: true })).toBeDisabled();
});

for (const mobile of [false, true]) {
  test(`介于分别编辑上下限，表达式选择和窄屏布局 ${mobile ? 'mobile' : 'desktop'}`, async ({
    page
  }) => {
    await page.setViewportSize(mobile ? { width: 390, height: 844 } : { width: 1280, height: 900 });
    const tree = page.getByRole('region', { name: '条件树编辑示例' });
    const left = tree.getByRole('textbox', { name: '待比较值' });
    await expect(left).toHaveAttribute('placeholder', '输入值…');
    const leftExpression = tree.getByRole('combobox', { name: '为待比较值插入表达式' });
    expect((await leftExpression.locator('span').boundingBox())!.width).toBeGreaterThan(12);
    await leftExpression.click();
    await expect(page.getByRole('option', { name: /金额/ })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(leftExpression).toBeFocused();
    await tree.getByRole('button', { name: '条件操作符' }).click();
    await page.getByRole('menuitem', { name: '数字', exact: true }).click();
    await page.getByRole('menuitemradio', { name: '介于', exact: true }).click();
    const lower = tree.getByRole('textbox', { name: '下限', exact: true });
    const upper = tree.getByRole('textbox', { name: '上限', exact: true });
    await expect(lower).toHaveValue('100');
    await expect(upper).toHaveAccessibleDescription('请输入上限。');
    await lower.fill('001.000000000000000001');
    await lower.focus();
    await page.keyboard.press('Tab');
    await expect(tree.getByRole('combobox', { name: '为下限插入表达式' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(upper).toBeFocused();
    const upperExpression = tree.getByRole('combobox', { name: '为上限插入表达式' });
    await upperExpression.click();
    await page.getByRole('option', { name: /金额/ }).click();
    await expect(upper).toHaveValue('{{ $json.amount }}');
    await expect(tree.getByRole('alert')).toHaveCount(0);
    await expect(tree.getByLabel('条件结果')).toContainText('001.000000000000000001');
    const bounds = await tree.boundingBox();
    for (const input of [left, lower, upper]) {
      const box = (await input.boundingBox())!;
      expect(box.width).toBeGreaterThan(40);
      expect(box.x).toBeGreaterThanOrEqual(bounds!.x);
      expect(box.x + box.width).toBeLessThanOrEqual(bounds!.x + bounds!.width + 1);
    }
    await tree.scrollIntoViewIfNeeded();
    await tree.screenshot({
      path: `/tmp/oig-condition-range-${mobile ? 'mobile' : 'desktop'}.png`
    });
    await tree.getByRole('button', { name: '使用区间表达式' }).click();
    await tree.getByRole('textbox', { name: '区间表达式' }).fill('{{ $json.range }}');
    await expect(tree.getByRole('alert')).toHaveCount(0);
  });
}

test('条件画布全屏保留节点与缩放，下拉 Escape 先关闭内层', async ({ page }) => {
  const canvas = page.getByRole('region', { name: '条件画布编辑示例' });
  const node = canvas.locator('.react-flow__node[data-id="example-amount"]');
  await expect(node).toBeVisible();
  await node.getByRole('textbox', { name: '条件值', exact: true }).fill('123.4500');
  await node.evaluate((element) => element.setAttribute('data-instance-proof', 'persistent'));
  const initialZoom = await canvas
    .locator('.react-flow__viewport')
    .evaluate((element) => new DOMMatrix(getComputedStyle(element).transform).a);
  await canvas.getByRole('button', { name: '放大画布', exact: true }).click();
  await expect(canvas.getByLabel('当前缩放比例')).toHaveText(
    `${Math.round(Math.min(1.6, initialZoom * 1.2) * 100)}%`
  );
  const zoom = await canvas.getByLabel('当前缩放比例').textContent();
  await canvas.getByRole('button', { name: '放大编辑画布' }).click();
  const fullscreen = page.getByRole('dialog', { name: '放大编辑：示例条件' });
  await expect(fullscreen).toBeVisible();
  await expect(fullscreen.locator('[data-id="example-amount"]')).toHaveAttribute(
    'data-instance-proof',
    'persistent'
  );
  await expect(fullscreen.getByRole('textbox', { name: '条件值', exact: true })).toHaveValue(
    '123.4500'
  );
  await expect(fullscreen.getByLabel('当前缩放比例')).toHaveText(zoom!);
  await fullscreen.getByRole('button', { name: '条件字段', exact: true }).click();
  await page.getByRole('menuitem', { name: '业务数据', exact: true }).click();
  await expect(page.getByRole('menuitemradio', { name: /^地区 / })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(fullscreen).toBeVisible();
  await expect(page.getByRole('menuitemradio', { name: /^地区 / })).not.toBeVisible();
  await page.screenshot({ path: '/tmp/oig-shared-foundation-canvas.png' });
  await page.keyboard.press('Escape');
  await expect(fullscreen).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(fullscreen).not.toBeVisible();
  await expect(canvas.getByRole('button', { name: '放大编辑画布' })).toBeFocused();
  await expect(canvas.locator('[data-id="example-amount"]')).toHaveAttribute(
    'data-instance-proof',
    'persistent'
  );
  await expect(canvas.getByRole('textbox', { name: '条件值', exact: true })).toHaveValue(
    '123.4500'
  );
});

for (const orientation of ['horizontal', 'vertical'] as const) {
  test(`滚动条 ${orientation} 透明热区可拖拽且不触发单元格选择`, async ({ page }) => {
    const example = page.getByTestId('foundation-scrollbars');
    const area = example.locator('[data-slot="scroll-area"]');
    const viewport = example.locator('[data-slot="scroll-area-viewport"]');
    const bar = area.locator(
      `[data-slot="scroll-area-scrollbar"][data-orientation="${orientation}"]`
    );
    const thumb = bar.locator('[data-slot="scroll-area-thumb"]');
    const vertical = orientation === 'vertical';
    await area.hover();
    await thumb.scrollIntoViewIfNeeded();
    const box = (await thumb.boundingBox())!;
    expect(vertical ? box.width : box.height).toBe(16);
    const x = box.x + (vertical ? 1 : box.width / 2);
    const y = box.y + (vertical ? box.height / 2 : 1);
    const thickness = () =>
      thumb.evaluate(
        (element, isVertical) =>
          parseFloat(getComputedStyle(element, '::before')[isVertical ? 'width' : 'height']),
        vertical
      );
    await page.mouse.move(vertical ? x - 32 : x, vertical ? y : y - 32);
    await expect.poll(thickness).toBe(7);
    await page.mouse.move(x, y);
    await expect.poll(thickness).toBe(9);
    const before = await viewport.evaluate(
      (element, isVertical) => (isVertical ? element.scrollTop : element.scrollLeft),
      vertical
    );
    await page.mouse.down();
    await page.mouse.move(vertical ? x - 32 : x + 50, vertical ? y + 50 : y - 32, { steps: 8 });
    await expect
      .poll(() =>
        viewport.evaluate(
          (element, isVertical) => (isVertical ? element.scrollTop : element.scrollLeft),
          vertical
        )
      )
      .toBeGreaterThan(before);
    await page.mouse.up();
    await expect.poll(thickness).toBe(7);
    await expect(example.locator('td[data-cell-selected="true"]')).toHaveCount(0);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(
      await thumb.evaluate((element) => getComputedStyle(element, '::before').transitionDuration)
    ).toBe('0s');
  });
}

test('滚动条旁操作按钮右边缘可点击，工作区错误页不额外撑高', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  const table = page.getByTestId('foundation-scrollbars');
  const action = table.getByRole('button', { name: '查看记录', exact: true }).first();
  await action.scrollIntoViewIfNeeded();
  const box = (await action.boundingBox())!;
  await action.click({ position: { x: box.width - 1, y: box.height / 2 } });
  await expect(table.getByLabel('记录操作结果')).toContainText('F-0');
  const frame = page.getByTestId('workspace-error-frame');
  await frame.scrollIntoViewIfNeeded();
  const bounds = await frame.evaluate((element) => {
    const available = element.clientHeight - element.querySelector('header')!.clientHeight;
    return {
      available,
      errorHeight: element.querySelector('main')!.getBoundingClientRect().height
    };
  });
  expect(bounds.errorHeight).toBeLessThanOrEqual(bounds.available + 1);
});

for (const mobile of [false, true]) {
  test(`高级筛选可搜索单选保留提交语义和嵌套焦点 ${mobile ? 'mobile' : 'desktop'}`, async ({
    page
  }) => {
    await page.setViewportSize(mobile ? { width: 390, height: 844 } : { width: 1280, height: 900 });
    const example = page.getByRole('region', { name: '高级筛选选择示例' });
    const result = example.getByLabel('高级筛选提交结果');
    await example.getByRole('button', { name: '高级搜索 1' }).click();
    const popup = page.getByTestId('data-table-advanced-search-popover');
    const field = popup.getByRole('button', { name: '查询字段' });
    await field.click();
    await page.getByPlaceholder('搜索字段名称或标识').fill('deliveryChannel');
    await expect(page.getByRole('option', { name: '状态', exact: true })).toHaveCount(0);
    await page.getByRole('option', { name: '发送渠道', exact: true }).click();
    await expect(field).toBeFocused();
    await expect(field).toBeInViewport();
    const value = popup.getByRole('button', { name: '发送渠道条件值' });
    await expect(value).toHaveText(/选择发送渠道/);
    await expect(result).toContainText('"value":"enable"');
    await value.click();
    await page.getByPlaceholder('搜索发送渠道').fill('mail');
    await page.getByRole('option', { name: '邮件', exact: true }).click();
    await expect(value).toBeFocused();
    await value.click();
    await expect(page.getByPlaceholder('搜索发送渠道')).toHaveValue('');
    await expect(page.getByPlaceholder('搜索发送渠道')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(popup).toBeVisible();
    await expect(value).toBeFocused();
    await popup.getByRole('button', { name: '应用', exact: true }).click();
    await expect(result).toContainText('"field":"deliveryChannel","op":"EQ","value":"email"');

    await example.getByRole('button', { name: '高级搜索 1' }).click();
    await popup.getByRole('button', { name: '查询字段' }).click();
    await page.getByPlaceholder('搜索字段名称或标识').fill('状态');
    await page.getByRole('option', { name: '状态', exact: true }).click();
    await popup.getByRole('combobox', { name: '比较方式' }).click();
    await page.getByRole('option', { name: '不属于', exact: true }).click();
    await popup.getByRole('button', { name: '状态多选值' }).click();
    const search = page.getByPlaceholder('搜索状态');
    await search.fill('启');
    await page.getByRole('option', { name: '启用', exact: true }).click();
    await search.fill('停');
    await page.getByRole('option', { name: '停用', exact: true }).click();
    await page.keyboard.press('Escape');
    await popup.getByRole('button', { name: '应用', exact: true }).click();
    await expect(result).toContainText('"op":"NOT_IN","values":["enable","disable"]');
  });
}

test('回灌组件支持原位编辑、员工扩展内容和精确 JSON 预览', async ({ page }) => {
  await page.getByRole('button', { name: '修改示例名称' }).click();
  await page.getByRole('textbox', { name: '示例名称', exact: true }).fill('更新名称');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: '修改示例名称' })).toHaveText('更新名称');
  const opener = page.getByRole('button', { name: '打开员工选择器' });
  await opener.click();
  await page.getByRole('checkbox', { name: '选择张一' }).check();
  await expect(page.getByText('附加配置 A001')).toBeVisible();
  await page.getByRole('button', { name: '确认选择' }).click();
  await expect(page.getByLabel('已确认员工')).toHaveText('张一');
  await expect(opener).toBeFocused();
  await expect(page.getByRole('textbox', { name: '精确 JSON 示例' })).toContainText(
    '9007199254740993'
  );
  await page.screenshot({
    path: '/tmp/oig-template-backport-20261116/shared-components.png',
    fullPage: true
  });
});

test('长选择列表滚动时清除操作始终可见', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const trigger = page.getByRole('button', { name: '分类选择' });
  await trigger.click();
  const options = page.locator('[data-slot="choice-combobox-options"]');
  const clear = page.getByRole('option', { name: '清除选择' });
  await expect(clear).toBeInViewport();
  expect(await options.getByRole('option', { name: '清除选择' }).count()).toBe(0);
  await options.evaluate((list) => {
    list.scrollTop = list.scrollHeight;
  });
  await expect.poll(() => options.evaluate((list) => list.scrollTop)).toBeGreaterThan(0);
  await expect(clear).toBeInViewport();
  await clear.click();
  await expect(trigger).toContainText('选择分类');
});

test('列面板纵向换列，搜索保留全部列并支持拖拽换序', async ({ page }) => {
  await page.setViewportSize({ width: 920, height: 640 });
  const trigger = page
    .getByTestId('virtual-columns')
    .getByRole('button', { name: '切换表格列显示' });
  await trigger.click();
  const panel = page.locator('[data-table-view-options-content]');
  const items = panel.locator('[data-column-id]');
  const ids = () =>
    items.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-column-id')));
  const initial = await ids();
  expect(initial.length).toBeGreaterThan(20);
  await expect
    .poll(() =>
      items.evaluateAll(
        (nodes) => new Set(nodes.map((node) => node.getBoundingClientRect().left)).size
      )
    )
    .toBeGreaterThan(1);
  const search = panel.getByPlaceholder('搜索列...');
  await search.fill('字段 27');
  await expect(panel.locator('[data-search-match]')).toHaveText('字段 27');
  await expect(panel.locator('[data-column-id="c27"]')).toBeInViewport();
  expect(await ids()).toEqual(initial);
  await search.fill('字段 0');
  const cell = page
    .getByTestId('virtual-detail')
    .locator('tbody tr[data-index="0"] [data-column-id="c0"]');
  await expect(cell).toBeVisible();
  await search.press('Enter');
  await expect(cell).toHaveCount(0);
  await search.press('Enter');
  await expect(cell).toBeVisible();
  await search.fill('');
  const source = panel.locator(
    '[data-column-id="c0"] [data-slot="data-table-view-option-drag-handle"]'
  );
  const target = panel.locator('[data-column-id="c1"]');
  await source.hover();
  const box = (await target.boundingBox())!;
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
  await expect(target).toHaveAttribute('data-drop-target', 'true');
  expect(await ids()).toEqual(initial);
  await page.mouse.up();
  await expect.poll(async () => (await ids()).indexOf('c1')).toBe(initial.indexOf('c0'));
  await panel.getByRole('button', { name: '重置顺序' }).click();
  await expect.poll(ids).toEqual(initial);
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(trigger).toBeFocused();
});

test('虚拟明细表按内容测量行高并对齐后续行', async ({ page }) => {
  await page.goto('/src/test/fixtures/shared-ui-preview.html?measureRowHeight');
  const viewport = page.getByTestId('virtual-detail');
  const firstRow = viewport.locator('tbody[data-virtual-enabled="true"] tr[data-index="0"]');
  await expect(firstRow).toContainText('需要完整显示的明细备注');
  await expect
    .poll(() =>
      firstRow.evaluate((row) => {
        const first = row.getBoundingClientRect();
        const next = row.nextElementSibling?.getBoundingClientRect();
        return (
          next !== undefined && first.height > next.height && Math.abs(first.bottom - next.top) < 1
        );
      })
    )
    .toBe(true);

  const toggle = page.getByRole('button', { name: '切换动态行高' });
  await toggle.click();
  await expect(firstRow).toHaveCSS('height', '48px');
  await toggle.click();
  await expect.poll(async () => (await firstRow.boundingBox())?.height).toBeGreaterThan(48);
  await expect
    .poll(async () => (await firstRow.locator('td').first().boundingBox())?.height)
    .toBe((await firstRow.boundingBox())!.height);
  await viewport.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  await expect(viewport.getByText('R-0399', { exact: true })).toBeVisible();
});

test('抽屉内搜索下拉框开关时底部按钮位置保持不变', async ({ page }) => {
  await page.getByRole('button', { name: '打开聚焦示例' }).click();
  const sheet = page.getByRole('dialog', { name: '聚焦示例' });
  await expect(sheet.getByLabel('首个字段')).toBeFocused();
  const save = sheet.getByText('保存选择', { exact: true });
  const buttonTop = () => save.evaluate((el) => el.getBoundingClientRect().top);
  const initialTop = await buttonTop();
  const trigger = sheet.getByLabel('抽屉搜索');
  await trigger.click();
  const option = sheet.getByRole('option', { name: '候选 A' });
  await expect(option).toBeVisible();
  expect(await buttonTop()).toBe(initialTop);
  await option.click();
  await expect(option).toBeHidden();
  await expect(trigger).toContainText('候选 A');
  expect(await buttonTop()).toBe(initialTop);
});

test('抽屉入场后聚焦，选择器在指定容器展开并逐层关闭', async ({ page }) => {
  const trigger = page.getByRole('button', { name: '打开聚焦示例' });
  await page.addStyleTag({
    content:
      '[data-slot="sheet-content"][data-state="open"] { animation-play-state: paused !important; }'
  });
  await trigger.click();
  const sheet = page.getByRole('dialog', { name: '聚焦示例' });
  await expect(sheet).toBeFocused();
  const resume = () => sheet.evaluate((el) => el.getAnimations().forEach((a) => a.play()));
  await resume();
  await expect(sheet.getByLabel('首个字段')).toBeFocused();
  const choice = sheet.getByRole('button', { name: '抽屉分类' });
  await choice.click();
  const popup = sheet.getByTestId('choice-host').locator('[data-slot="popover-content"]');
  await expect(popup).toHaveAttribute('data-side', 'bottom');
  await expect(popup.getByRole('combobox')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(choice).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(sheet).toBeFocused();
  const other = sheet.getByLabel('另一个字段');
  await other.focus();
  await resume();
  await sheet.evaluate((el) =>
    Promise.all(el.getAnimations().map((a) => a.finished)).then(() => true)
  );
  await expect(other).toBeFocused();
});

test('首次按快捷键加载命令搜索并可再次打开', async ({ page }) => {
  const results = () =>
    page.evaluate(
      () =>
        performance
          .getEntriesByType('resource')
          .filter((r) => r.name.includes('/kbar/render-result.tsx')).length
    );
  expect(await results()).toBe(0);
  for (let i = 0; i < 2; i++) {
    await page.keyboard.press('ControlOrMeta+k');
    const search = page.getByPlaceholder('输入命令或搜索...');
    await expect(search).toBeFocused();
    await search.fill('切换主题');
    await expect(page.getByText('切换主题', { exact: true }).first()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(search).toBeHidden();
  }
  expect(await results()).toBe(1);
});

test('小视口可滚动到时间输入和完成按钮，选日后保留时间', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 380 });
  const trigger = page.getByRole('button', { name: '示例开始' });
  await trigger.click();
  const popup = page.locator('[data-slot="popover-content"]');
  await popup.getByRole('button', { name: /15日/ }).click();
  const time = popup.getByLabel('示例开始时间');
  await expect(time).toHaveValue('09:30');
  await time.fill('10:45');
  await popup.getByRole('button', { name: '完成' }).click();
  await expect(trigger).toContainText('2026-12-15 10:45');
});
