import { test as raw_test, type Page } from '@playwright/test';
import { billOf, btn, expect, keys, record, row, tab, test } from './helpers';

const KEY = 'kapi-bookkeeping';
const raw = (p: Page) => p.evaluate((k) => localStorage.getItem(k)!, KEY);
const dialogs = (p: Page) => p.getByRole('dialog');
const WAYS: Record<string, (p: Page) => Promise<void>> = {
  X: (p) => btn(p, '关闭弹层').last().click(),
  灰色区域: (p) => p.locator('.mask').last().click({ position: { x: 180, y: 8 } }),
  Esc: (p) => p.keyboard.press('Escape'),
};
type Case = [name: string, open: (p: Page) => Promise<void>];

/** 打开弹层后用三种方式取消：存储必须逐字节不变，且没有提示、没有崩溃 */
const cancelAll = async (p: Page, cases: Case[]) => {
  for (const [name, open] of cases) {
    for (const [way, cancel] of Object.entries(WAYS)) {
      await test.step(`${name} / ${way}`, async () => {
        const n = await dialogs(p).count();
        await open(p);
        await expect(dialogs(p), `${name} 应打开弹层`).toHaveCount(n + 1);
        const before = await raw(p);
        await cancel(p);
        await expect(dialogs(p)).toHaveCount(n);
        await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        expect.soft(await raw(p) === before, `${name} / ${way}：取消后存储被改动`).toBe(true);
        expect.soft(await p.locator('.toast').allTextContents(), `${name} / ${way}：不应有提示`).toEqual([]);
        await expect(p.locator('.page'), `${name} / ${way}：页面崩溃`).toHaveCount(1);
      });
    }
  }
};
const openRow = (label: string): Case => [label, (p) => row(p, label).click()];
const pageRow = (label: string): Case => [label, (p) => p.locator('button.row', { hasText: label }).first().click()];
const named = (label: string): Case => [label, (p) => btn(p, label).first().click()];

for (const [part, cases] of Object.entries({
  金额分类账本时间账户: ['实付金额', '分类', '所属账本', '账单时间', '付款账户'].map(openRow),
  优惠退款交易方标签备注: [...['优惠金额', '退款', '交易方', '标签'].map(openRow), named('编辑备注')],
})) {
  test(`取消：账单详情 ${part}`, async ({ page }) => {
    await billOf(page, '支付70元').getByRole('button').first().click();
    await cancelAll(page, cases);
    await expect(page.getByTestId('hero-amount')).toHaveText('6300.75');
  });
}

test('取消：退款表单内的弹层', async ({ page }) => {
  await billOf(page, '支付70元').getByRole('button').first().click();
  await row(page, '退款').click();
  await cancelAll(page, ['退款金额', '退款账户', '退款时间', '备注'].map(openRow));
  await btn(page, '确认').click();
  await expect(page.getByTestId('hero-amount')).toHaveText('6370.75');
});

test('取消：首页与预算', async ({ page }) => {
  await cancelAll(page, [['选择月份', (p) => p.getByTestId('home-month').click()], named('记录')]);
  await page.goto('/#/budget');
  await cancelAll(page, [named('编辑月预算'), ['日预算', (p) => p.getByTestId('day-budget-2026-06-13').click()], ['分类预算', (p) => btn(p, /暂未设置分类预算/).click()]]);
});

test('取消：统计', async ({ page }) => {
  await page.goto('/#/stats');
  await tab(page, '自定义').click();
  await cancelAll(page, [named('开始日期'), named('结束日期')]);
  await expect(page.getByTestId('stats-expense')).toHaveText('¥47709.73');
  await page.goto('/#/stats/category?cat=food');
  await cancelAll(page, [['切换分类', (p) => p.locator('.title-b').click()]]);
});

test('取消：攒钱与标签', async ({ page }) => {
  await page.goto('/#/goals');
  await cancelAll(page, [named('新建计划')]);
  await btn(page, '新建计划').click();
  await page.getByRole('textbox', { name: '攒钱目标' }).fill('旅行');
  await btn(page, '确认').click();
  await keys(page, '100');
  await btn(page, '完成').click();
  await btn(page, '存入').click();
  await keys(page, '30');
  await btn(page, '完成').click();
  await cancelAll(page, [named('存入'), named('取出')]);
  await expect(page.getByTestId('goals')).toContainText('¥30.00 / ¥100.00');
  await page.goto('/#/tags');
  await cancelAll(page, [named('添加标签'), named('重命名')]);
});

test('取消：分类管理', async ({ page }) => {
  await page.goto('/#/categories');
  const icon: Case = ['新分类的图标选择', async (p) => { await btn(p, '添加').click(); await p.getByRole('textbox', { name: '添加分类' }).fill('测试'); await btn(p, '确认').click(); }];
  await cancelAll(page, [named('添加'), icon]);
  await btn(page, '宠物').click();
  await cancelAll(page, [openRow('名称与图标'), openRow('添加子分类')]);
});

test('取消：账户与账本', async ({ page }) => {
  await page.goto('/#/assets/edit?tpl=debit');
  await cancelAll(page, [['选择银行', (p) => p.locator('.bank').click()], ...['起始余额', '起始时间', '账户名称', '卡号后4位', '备注'].map(pageRow)]);
  await page.goto('/#/ledger?id=main');
  await cancelAll(page, [pageRow('月统计起始日')]);
});

test('取消：设置与个人', async ({ page }) => {
  await page.goto('/#/settings');
  await cancelAll(page, ['月统计起始日', '胖咔回复设置', '货币单位', '应用图标', '帮助与反馈'].map(pageRow));
  await page.goto('/#/profile');
  await cancelAll(page, [...['昵称', '性别', '手机'].map(pageRow), named('更多')]);
  await expect(page.getByTestId('profile')).toBeVisible();
});

test('取消：搜索与小票', async ({ page }) => {
  await page.goto('/#/search');
  await cancelAll(page, [named('筛选')]);
  await btn(page, '筛选').click();
  await cancelAll(page, [openRow('开始日期'), openRow('结束日期')]);
  await btn(page, '确认').click();
  await expect(page.getByRole('heading', { name: '搜索', exact: true })).toBeVisible();
  await page.goto('/#/receipt');
  await cancelAll(page, [['小票日期', (p) => btn(p, /2026-06-12/).click()]]);
});

test('取消：语音选择不会打开错误的记账内容', async ({ page }) => {
  await cancelAll(page, [named('语音记账')]);
});

for (const [way, cancel] of Object.entries(WAYS)) {
  test(`记一笔：各选项用「${way}」取消后重选，仍能保存、刷新并搜到`, async ({ page }) => {
    await btn(page, '点击这里记一笔').click();
    const d = page.getByRole('dialog', { name: '记一笔' });
    await d.locator('.cat', { hasText: '餐饮' }).click();
    const chips = d.locator('.rec-pad .chips').first().getByRole('button');
    for (const name of [/6月12日/, /总账本/, /无账户/, /^优惠/, /标签/]) { await chips.filter({ hasText: name }).click(); await cancel(page); }
    await d.getByRole('button', { name: '更多分类' }).click();
    await cancel(page);
    await expect(d.getByRole('button', { name: '餐饮', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await chips.filter({ hasText: '6月12日' }).click();
    await btn(page, '2026-06-11').click();
    await btn(page, '确定').click();
    await d.getByLabel('备注').fill('取消后重选');
    await keys(page, '5.5');
    await btn(page, '完成').click();
    await expect(page.getByText('已记一笔')).toBeVisible();
    await page.reload();
    await btn(page, '搜索账单').click();
    await page.getByLabel('搜索历史账单').fill('取消后重选');
    await expect(page.getByTestId('search-count')).toHaveText('1');
    const saved = JSON.parse(await raw(page)).bills.at(-1);
    expect(saved).toMatchObject({ type: 'expense', cat: 'food', amount: 550, date: '2026-06-11', ledgerId: 'main', discount: 0, tags: [] });
    expect(Object.keys(saved).filter((k) => /target|native|_/.test(k))).toEqual([]);
  });
}

test('存储写满：提示准确、不丢数据，恢复后可继续保存', async ({ page }) => {
  const before = await raw(page);
  await page.evaluate(() => {
    const w = window as unknown as { real: Storage['setItem'] };
    w.real = Storage.prototype.setItem;
    Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); };
  });
  await btn(page, '点击这里记一笔').click();
  const d = page.getByRole('dialog', { name: '记一笔' });
  await d.locator('.cat', { hasText: '餐饮' }).click();
  await keys(page, '9');
  await btn(page, '完成').click();
  await expect(page.locator('.toast')).toContainText('存储空间不足');
  await expect(d).toBeVisible();
  expect(await raw(page)).toBe(before);
  await expect(page.getByTestId('hero-amount')).toHaveText('6300.75');
  await page.evaluate(() => { Storage.prototype.setItem = (window as unknown as { real: Storage['setItem'] }).real; });
  await btn(page, '完成').click();
  await expect(page.getByTestId('hero-amount')).toHaveText('6291.75');
});

test('已损坏的数据：先备份再修复，其余数据不变', async ({ page }) => {
  await record(page, { cat: '购物', amount: '20', note: '用户自建' });
  const damaged = await page.evaluate((k) => {
    const s = JSON.parse(localStorage.getItem(k)!);
    for (const b of s.bills) if (b.note === '支付70元' || b.note === '用户自建') { delete b.type; delete b.cat; delete b.sub; }
    s.goals = [{ id: 'g1', name: '旅行', target: 10000, saved: null }];
    s.stats = { ...s.stats, mode: 'custom' };
    delete s.stats.from;
    const t = JSON.stringify(s);
    localStorage.setItem(k, t);
    return t;
  }, KEY);
  await page.reload();
  const note = page.getByRole('alertdialog');
  await expect(note).toContainText('2 笔账单');
  await expect(note).toContainText('旅行');
  await note.getByRole('button', { name: '知道了' }).click();
  await expect(page.getByTestId('hero-amount')).toHaveText('6280.75');
  const now = JSON.parse(await raw(page));
  const old = JSON.parse(damaged);
  const pick = (s: typeof now, n: string) => s.bills.find((b: { note: string }) => b.note === n);
  expect(pick(now, '支付70元')).toMatchObject({ type: 'expense', cat: 'food', amount: 7000 });
  expect(pick(now, '用户自建')).toMatchObject({ type: 'expense', cat: 'other', amount: 2000, tags: ['待核对'] });
  const others = (s: typeof now) => s.bills.filter((b: { note: string }) => !['支付70元', '用户自建'].includes(b.note));
  expect(others(now)).toEqual(others(old));
  expect(await page.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith('kapi-bookkeeping-backup')).map(([, v]) => v))).toEqual([damaged]);
  await page.goto('/#/stats');
  await expect(page.getByTestId('stats-expense')).toHaveText('¥47729.73');
  await page.reload();
  await expect(page.getByTestId('stats')).toBeVisible();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
});

test('无法解析的数据：重置演示数据前保留原文', async ({ page }) => {
  await page.evaluate((k) => localStorage.setItem(k, '{broken'), KEY);
  await page.reload();
  await expect(page.getByRole('alertdialog')).toContainText('无法读取');
  expect(await page.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith('kapi-bookkeeping-backup')).map(([, v]) => v))).toEqual(['{broken']);
});

test('随机操作：夹杂取消，各页面始终与独立计算结果一致', async ({ page }) => {
  let seed = 7;
  const rnd = (n: number) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  /** 不使用应用代码，直接从存储重新计算 */
  const oracle = async () => {
    const s = JSON.parse(await raw(page));
    const ok = s.bills.filter((b: { type: string; noStat: boolean; date: string }) => b.type === 'expense' && !b.noStat && b.date.startsWith('2026-06'));
    const sum = (l: { amount: number; refund?: { amount: number } }[]) => l.reduce((a, b) => a + b.amount - (b.refund?.amount ?? 0), 0);
    return { month: sum(ok), today: sum(ok.filter((b: { date: string }) => b.date === '2026-06-12')), count: s.bills.length, bad: s.bills.filter((b: { type?: string; amount: unknown }) => !b.type || !Number.isInteger(b.amount)).length };
  };
  const yuan = (c: number) => (c / 100).toFixed(2);
  const ways = Object.values(WAYS);
  let live: string[] = [];
  let count = (await oracle()).count;
  for (let i = 0; i < 24; i++) {
    const op = live.length ? rnd(4) : 0;
    if (op === 0) { const note = `随机${i}`; await record(page, { cat: ['餐饮', '购物', '交通'][rnd(3)], amount: `${1 + rnd(90)}.${10 + rnd(90)}`, note }); live.push(note); count++; }
    else {
      const note = live[rnd(live.length)];
      await billOf(page, note).getByRole('button').first().click();
      if (op === 1) { await row(page, ['分类', '优惠金额', '账单时间', '实付金额'][rnd(4)]).click(); await ways[rnd(3)](page); }
      if (op === 2) { await row(page, '实付金额').click(); await btn(page, '清空').click(); await keys(page, `${1 + rnd(200)}`); await btn(page, '完成').click(); }
      if (op === 3) { await btn(page, '删除账单').click(); await page.getByRole('alertdialog').getByRole('button', { name: '删除' }).click(); live = live.filter((x) => x !== note); count--; }
      else await btn(page, '关闭弹层').click();
      await expect(dialogs(page)).toHaveCount(0);
    }
    const o = await oracle();
    expect(o, `第 ${i} 步`).toMatchObject({ count, bad: 0 });
    await expect(page.getByTestId('hero-amount'), `第 ${i} 步`).toHaveText(yuan(900000 - o.month));
  }
  const o = await oracle();
  await page.reload();
  await expect(page.getByTestId('hero-amount')).toHaveText(yuan(900000 - o.month));
  await page.goto('/#/list');
  await expect(page.getByTestId('cal-2026-06-12')).toContainText(`-${yuan(o.today)}`);
  await page.goto('/#/budget');
  await expect(page.getByTestId('budget-spent')).toHaveText(yuan(o.month));
  await page.goto('/#/stats');
  await expect(page.getByTestId('stats-expense')).toHaveText(`¥${yuan(o.month)}`);
});

/** 以下用例会主动制造内部错误，因此不使用「出现控制台错误即失败」的夹具 */
raw_test('内部数据错误：不误报空间不足，存储不变', async ({ page }) => {
  await page.goto('/');
  const before = await raw(page);
  await page.evaluate(() => { JSON.stringify = () => { throw new TypeError('circular'); }; });
  await btn(page, '收支').click();
  await expect(page.locator('.toast')).toHaveText('数据格式异常，本次修改未保存');
  expect(await raw(page)).toBe(before);
});

raw_test('单个页面出错：不白屏，可回到首页', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => { const w = window as unknown as { real: typeof String.prototype.replaceAll }; w.real = String.prototype.replaceAll; String.prototype.replaceAll = () => { throw new Error('boom'); }; });
  await page.goto('/#/ledgers');
  await expect(page.getByTestId('crash')).toBeVisible();
  await btn(page, '回到首页').click();
  await expect(page.getByTestId('hero-amount')).toHaveText('6300.75');
});

raw_test('原始数据无法备份：暂停保存，不覆盖原文', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('kapi-bookkeeping', '{broken'); Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
  await page.goto('/');
  await expect(page.getByRole('alertdialog')).toContainText('已暂停保存');
  await btn(page, '知道了').click();
  await btn(page, '收支').click();
  await expect(page.locator('.toast')).toContainText('已暂停保存');
  expect(await raw(page)).toBe('{broken');
});
