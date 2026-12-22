import { expect, test as base, type Page } from '@playwright/test';

/** 每个用例都是全新浏览器上下文；任何未捕获异常、控制台错误或外部请求都会使用例失败 */
const test = base.extend({
  page: async ({ page }, use) => {
    const problems: string[] = [];
    page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
    page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text()}`));
    page.on('request', (r) => { if (!/^(http:\/\/127\.0\.0\.1:4173|data:|blob:)/.test(r.url())) problems.push(`external: ${r.url()}`); });
    await page.goto('/');
    await expect(page.getByTestId('home')).toBeVisible();
    await use(page);
    expect(problems).toEqual([]);
  },
});

const back = (p: Page) => p.getByRole('button', { name: '返回', exact: true }).click();
const tab = (p: Page, name: string) => p.getByRole('tab', { name, exact: true });
const btn = (p: Page, name: string | RegExp) => p.getByRole('button', { name, exact: typeof name === 'string' });
const row = (p: Page, name: string) => p.getByRole('dialog').last().locator('button.row', { hasText: name });
const keys = async (p: Page, s: string) => { for (const c of s) await p.getByTestId('keypad').last().getByRole('button', { name: c, exact: true }).click(); };
const menu = async (p: Page, name: string) => { await btn(p, '打开菜单').click(); await p.getByRole('dialog', { name: '个人菜单' }).getByRole('button', { name, exact: true }).click(); };
/** 记一笔：分类、金额、备注 */
const record = async (p: Page, o: { cat: string; amount: string; note: string; type?: string; sub?: string; opener?: string }) => {
  await btn(p, o.opener ?? '点击这里记一笔').click();
  const d = p.getByRole('dialog', { name: '记一笔' });
  if (o.type) await d.getByRole('button', { name: o.type, exact: true }).click();
  await d.locator('.cat', { hasText: o.cat }).click();
  if (o.sub) await d.getByRole('button', { name: o.sub, exact: true }).click();
  await keys(p, o.amount);
  await d.getByLabel('备注').fill(o.note);
  await d.getByRole('button', { name: '完成', exact: true }).click();
  await expect(p.getByText('已记一笔')).toBeVisible();
  await expect(d).toBeHidden();
};
const billOf = (p: Page, note: string) => p.getByTestId('bill').filter({ hasText: note });
const newLedger = async (p: Page, name: string, include = false) => {
  await p.getByTestId('ledger-switch').click();
  await btn(p, '+ 添加账本').click();
  await p.getByLabel('账本名称').fill(name);
  if (include) await p.getByRole('switch', { name: '账单计入总账本' }).click();
  await btn(p, '确认').click();
  await expect(p.getByTestId('ledger-switch')).toContainText(name);
};
const switchLedger = async (p: Page, name: string) => { await p.getByTestId('ledger-switch').click(); await p.getByRole('menuitemradio', { name: new RegExp(name) }).click(); };
const addAccount = async (p: Page, tpl: string, initial: string, isDefault = false) => {
  await btn(p, '+添加账户').click();
  await btn(p, tpl).click();
  await p.locator('button.row', { hasText: /起始(余额|欠款)/ }).click();
  await keys(p, initial);
  await btn(p, '完成').click();
  if (isDefault) await p.getByRole('switch', { name: '设为默认收支账户' }).click();
  await btn(p, '保存').click();
  await expect(p.getByTestId('assets')).toBeVisible();
};

test('初始数据与参考截图一致', async ({ page }) => {
  await expect(page.getByTestId('hero-amount')).toHaveText('6300.75');
  await expect(page.getByTestId('today-left')).toHaveText('¥235.74');
  await expect(page.getByTestId('tomorrow')).toHaveText('¥344.72');
  await expect(page.getByTestId('day-2026-06-12')).toContainText('支 101.20 | 收 0.00');
  await btn(page, /^统计/).click();
  await expect(page.getByTestId('stats-expense')).toHaveText('¥2699.25');
  await expect(page.getByTestId('cat-food')).toContainText('53.39%');
  await expect(page.getByTestId('cat-food')).toContainText('50笔');
  await tab(page, '周').click();
  await expect(page.getByTestId('stats-expense')).toHaveText('¥989.63');
  await tab(page, '年').click();
  await expect(page.getByTestId('stats-expense')).toHaveText('¥47709.73');
  await expect(page.getByTestId('stats-balance')).toHaveText('-¥47609.49');
  await tab(page, '自定义').click();
  await expect(page.getByTestId('stats-expense')).toHaveText('¥47709.73');
});

test('新增、编辑、删除账单后各页面同步，刷新后保留', async ({ page }) => {
  await record(page, { cat: '餐饮', sub: '火锅', amount: '88.5+11.5', note: '验收火锅' });
  await expect(page.getByTestId('hero-amount')).toHaveText('6200.75');
  await expect(page.getByTestId('today-left')).toHaveText('¥135.74');
  await page.reload();
  await expect(page.getByTestId('hero-amount')).toHaveText('6200.75');

  await btn(page, '记录明细').click();
  await expect(page.getByTestId('cal-2026-06-12')).toContainText('-201.20');
  await back(page);
  await menu(page, '图表统计');
  await expect(page.getByTestId('stats-expense')).toHaveText('¥2799.25');
  await back(page);
  await menu(page, '预算管理');
  await expect(page.getByTestId('budget-spent')).toHaveText('2799.25');
  await expect(page.getByTestId('day-budget-2026-06-12')).toContainText('-201.20');
  await back(page);
  await btn(page, 'AI助手').click();
  await page.getByLabel('向AI提问').fill('今天餐饮花了多少');
  await btn(page, '发送问题').click();
  await expect(page.getByTestId('ai-answer')).toContainText('合计 199.70 元');

  await btn(page, '搜索').click();
  await page.getByLabel('搜索历史账单').fill('验收火锅');
  await expect(page.getByTestId('search-count')).toHaveText('1');
  await billOf(page, '验收火锅').getByRole('button').first().click();
  await row(page, '实付金额').click();
  await btn(page, '清空').click();
  await keys(page, '50');
  await btn(page, '完成').click();
  await row(page, '账单时间').click();
  await btn(page, '2026-06-10').click();
  await btn(page, '确定').click();
  await expect(row(page, '账单时间')).toContainText('2026.06.10');
  await btn(page, '关闭弹层').click();
  await expect(page.getByTestId('search-expense')).toHaveText('¥50.00');

  await page.goto('/#/list');
  await expect(page.getByTestId('cal-2026-06-12')).toContainText('-101.20');
  await expect(page.getByTestId('cal-2026-06-10')).toContainText('-442.83');
  await page.getByTestId('cal-2026-06-10').click();
  await billOf(page, '验收火锅').getByRole('button').first().click();
  await btn(page, '删除账单').click();
  await page.getByRole('alertdialog').getByRole('button', { name: '删除' }).click();
  await expect(billOf(page, '验收火锅')).toHaveCount(0);
  await expect(page.getByTestId('cal-2026-06-10')).toContainText('-392.83');
  await page.goto('/#/');
  await expect(page.getByTestId('hero-amount')).toHaveText('6300.75');
});

test('收入、改分类与收支卡片', async ({ page }) => {
  await record(page, { type: '收入', cat: '职业收入', sub: '工资', amount: '8000', note: '六月工资' });
  await expect(page.getByTestId('hero-amount')).toHaveText('6300.75');
  await btn(page, '收支').click();
  await expect(page.getByTestId('hero-income')).toHaveText('¥8000.00');
  await expect(page.getByTestId('hero-balance')).toHaveText('¥5300.75');
  await billOf(page, '六月工资').getByRole('button').first().click();
  await row(page, '分类').click();
  await tab(page, '支出').click();
  await page.getByRole('dialog').last().getByRole('button', { name: '购物', exact: true }).click();
  await btn(page, '确认').click();
  await expect(row(page, '分类')).toContainText('购物');
  await btn(page, '关闭弹层').click();
  await expect(page.getByTestId('hero-income')).toHaveText('¥0.00');
  await expect(page.getByTestId('hero-amount')).toHaveText('10699.25');
});

test('退款、不计预算与不计收支影响统计口径', async ({ page }) => {
  await billOf(page, '支付70元').getByRole('button').first().click();
  await row(page, '退款').click();
  await row(page, '退款金额').click();
  await btn(page, '清空').click();
  await keys(page, '80');
  await btn(page, '完成').click();
  await expect(page.getByText('金额不能超过70.00')).toBeVisible();
  await btn(page, '清空').click();
  await keys(page, '20');
  await btn(page, '完成').click();
  await btn(page, '确认').click();
  await expect(page.getByTestId('hero-amount')).toHaveText('6320.75');
  await page.getByRole('switch', { name: '不计预算' }).click();
  await expect(page.getByTestId('hero-amount')).toHaveText('6370.75');
  await expect(page.getByTestId('day-2026-06-12')).toContainText('支 81.20');
  await page.getByRole('switch', { name: '不计收支' }).click();
  await expect(page.getByTestId('day-2026-06-12')).toContainText('支 31.20');
  await row(page, '退款').click();
  await btn(page, '撤销退款').click();
  await page.getByRole('switch', { name: '不计收支' }).click();
  await page.getByRole('switch', { name: '不计预算' }).click();
  await expect(page.getByTestId('hero-amount')).toHaveText('6300.75');
});

test('多账本：隔离、计入总账本、独立预算与删除', async ({ page }) => {
  await newLedger(page, '旅行', false);
  await expect(page.getByText('还没有预算，去设置')).toBeVisible();
  await record(page, { cat: '交通', amount: '300', note: '高铁票' });
  await page.getByTestId('home').getByRole('button', { name: '还没有预算，去设置' }).click();
  await btn(page, '编辑月预算').click();
  await page.getByRole('textbox', { name: '月预算' }).fill('1000');
  await btn(page, '确认').click();
  await expect(page.getByTestId('budget-left')).toHaveText('700.00');
  await switchLedger(page, '总账本');
  await expect(page.getByTestId('budget-left')).toHaveText('6300.75');
  await back(page);

  await menu(page, '账本管理');
  await page.getByTestId('ledger-card').filter({ hasText: '旅行' }).getByRole('button', { name: '编辑' }).click();
  await page.getByRole('switch', { name: '账单计入总账本' }).click();
  await btn(page, '确认').click();
  await page.goto('/#/');
  await expect(page.getByTestId('hero-amount')).toHaveText('6000.75');
  await page.reload();
  await expect(page.getByTestId('hero-amount')).toHaveText('6000.75');
  await menu(page, '账本管理');
  await page.getByTestId('ledger-card').filter({ hasText: '旅行' }).getByRole('button', { name: '编辑' }).click();
  await btn(page, '删除账本').click();
  await page.getByRole('alertdialog').getByRole('button', { name: '删除' }).click();
  await expect(page.getByTestId('ledger-card')).toHaveCount(1);
  await page.goto('/#/');
  await expect(page.getByTestId('hero-amount')).toHaveText('6300.75');
});

test('预算：月预算、分类预算、长按编辑日预算', async ({ page }) => {
  await btn(page, '预算管理').click();
  await btn(page, '编辑月预算').click();
  await page.getByRole('textbox', { name: '月预算' }).fill('abc');
  await btn(page, '确认').click();
  await expect(page.getByRole('alert')).toHaveText('请输入正确的金额');
  await page.getByRole('textbox', { name: '月预算' }).fill('10000');
  await btn(page, '确认').click();
  await expect(page.getByTestId('budget-left')).toHaveText('7300.75');

  await btn(page, /暂未设置分类预算/).click();
  await btn(page, /请选择分类/).click();
  await btn(page, '餐饮').click();
  await btn(page, '确认').last().click();
  await page.getByLabel('预算金额').fill('2000');
  await btn(page, '确认').click();
  await expect(page.getByTestId('cat-budget-food')).toContainText('剩余 ¥558.98');

  await page.getByTestId('day-budget-2026-06-13').click({ delay: 750 });
  await page.getByLabel('编辑日预算').getByRole('textbox').fill('500');
  await btn(page, '确认').click();
  await expect(page.getByTestId('day-budget-2026-06-13')).toContainText('500.00');
  // (7300.75 - 500) / 18
  await expect(page.getByTestId('day-budget-2026-06-20')).toContainText('377.82');
  await page.reload();
  await expect(page.getByTestId('day-budget-2026-06-13')).toContainText('500.00');
  await back(page);
  await expect(page.getByTestId('hero-amount')).toHaveText('7300.75');
});

test('资产：默认账户、转账、负债、退款与删除账户', async ({ page }) => {
  await menu(page, '资产管理');
  await addAccount(page, '资金账户-微信', '1000', true);
  await addAccount(page, '资金账户-现金', '200');
  await addAccount(page, '信用账户-花呗', '300');
  await expect(page.getByTestId('net-assets')).toHaveText('900.00');
  await back(page);
  await record(page, { cat: '购物', amount: '100', note: '默认账户消费' });

  await btn(page, '点击这里记一笔').click();
  await btn(page, '转账').click();
  await expect(page.locator('.xfer')).toContainText('微信');
  await btn(page, '入款账户').click();
  await page.getByRole('dialog', { name: '入款账户' }).getByRole('button', { name: /花呗/ }).click();
  await keys(page, '250');
  await btn(page, '完成').click();
  await expect(page.getByTestId('hero-amount')).toHaveText('6200.75');

  await menu(page, '资产管理');
  await expect(page.getByTestId('account').filter({ hasText: '微信' })).toContainText('¥650.00');
  await expect(page.getByTestId('account').filter({ hasText: '花呗' })).toContainText('-¥50.00');
  await expect(page.getByTestId('assets-total')).toHaveText('¥850.00');
  await expect(page.getByTestId('debts-total')).toHaveText('¥50.00');
  await page.reload();
  await expect(page.getByTestId('net-assets')).toHaveText('800.00');

  await page.getByTestId('account').filter({ hasText: '微信' }).click();
  await billOf(page, '默认账户消费').getByRole('button').first().click();
  await row(page, '退款').click();
  await btn(page, '确认').click();
  await btn(page, '关闭弹层').click();
  await expect(page.getByText('当前余额 ¥750.00')).toBeVisible();
  await btn(page, '删除账户').click();
  await page.getByRole('alertdialog').getByRole('button', { name: '删除' }).click();
  await expect(page.getByTestId('net-assets')).toHaveText('150.00');
  await page.goto('/#/');
  await expect(billOf(page, '默认账户消费')).toBeVisible();
});

test('切换月份后首页、日历、预算、统计共用同一月份', async ({ page }) => {
  await page.getByTestId('home-month').click();
  await btn(page, '2026年5月').click();
  await expect(page.getByTestId('hero-amount')).toHaveText('239.20');
  await btn(page, '记录明细').click();
  await expect(page.getByTestId('cal-month')).toHaveText('2026年5月');
  await btn(page, '上个月').click();
  await back(page);
  await btn(page, /^统计/).click();
  await expect(page.getByTestId('period')).toHaveText('4/2026');
  await expect(page.getByTestId('stats-expense')).toHaveText('¥13120.71');
  await back(page);
  await btn(page, '预算管理').click();
  await expect(page.getByTestId('budget-spent')).toHaveText('13120.71');
  await page.reload();
  await expect(page.getByTestId('budget-spent')).toHaveText('13120.71');
});

test('自定义月统计起始日作用于首页、预算与统计', async ({ page }) => {
  await page.goto('/#/settings');
  await btn(page, /月统计起始日/).click();
  await btn(page, '每月10日').click();
  await page.goto('/#/stats');
  // 6 月统计月 = 6/10–7/9：392.83 + 80.50 + 101.20
  await expect(page.getByTestId('stats-expense')).toHaveText('¥574.53');
  await page.goto('/#/');
  await expect(page.getByTestId('hero-amount')).toHaveText('8425.47');
  await page.goto('/#/budget');
  await expect(page.getByTestId('budget-spent')).toHaveText('574.53');
  await expect(page.getByTestId('day-budget-2026-07-09')).toBeVisible();
  // 起始日晚于今天时，应自动定位到包含今天的上一个统计月（5/15–6/14）
  await page.goto('/#/settings');
  await btn(page, /月统计起始日/).click();
  await btn(page, '每月15日').click();
  await page.goto('/#/');
  await expect(page.getByTestId('home-month')).toContainText('2026年5月');
  await expect(page.getByTestId('day-2026-06-12')).toBeVisible();
  await expect(page.getByText('今日可用')).toBeVisible();
});

test('分类统计下钻与环比', async ({ page }) => {
  await page.goto('/#/stats');
  await page.getByTestId('cat-food').click();
  await expect(page.getByTestId('cat-sum')).toHaveText('¥1441.02');
  await expect(page.getByTestId('cat-count')).toHaveText('50');
  await expect(page.getByTestId('category-stats')).toContainText('62%');
  await page.getByTestId('cat-none').click();
  await expect(page.getByTestId('cat-sum')).toHaveText('¥1096.00');
  await expect(page.getByTestId('cat-count')).toHaveText('37');
  await back(page);
  await back(page);
  await expect(page.getByTestId('stats')).toBeVisible();
});

test('搜索筛选', async ({ page }) => {
  await btn(page, '搜索账单').click();
  await btn(page, '筛选').click();
  await tab(page, '支出').click();
  await page.getByLabel('最低金额').fill('1000');
  await btn(page, '确认').click();
  await expect(page.getByTestId('search-count')).toHaveText('5');
  await page.getByLabel('搜索历史账单').fill('Apple');
  await expect(page.getByTestId('search-count')).toHaveText('1');
  await expect(page.getByTestId('search-expense')).toHaveText('¥1899.00');
});

test('AI 记录、识别规则、灵感笔记、语音与助手', async ({ page }) => {
  await menu(page, '分类管理');
  await btn(page, '识别规则').click();
  await btn(page, '+ 添加识别规则').click();
  await row(page, '交易方').click();
  await page.getByRole('textbox', { name: '交易方' }).fill('赵一鸣');
  await btn(page, '确认').last().click();
  await row(page, '目标分类').click();
  await page.getByRole('dialog').last().getByRole('button', { name: '餐饮', exact: true }).click();
  await btn(page, '零食').click();
  await btn(page, '确认').last().click();
  await btn(page, '确认').click();
  await back(page);

  const say = async (t: string) => { await btn(page, '点击这里记一笔').click(); await tab(page, 'AI记录').click(); await page.getByLabel('AI记录内容').fill(t); await btn(page, '发送').click(); };
  await say('扫码付款给赵一鸣12.5元');
  await expect(billOf(page, '赵一鸣')).toContainText('零食');
  await expect(page.getByTestId('hero-amount')).toHaveText('6288.25');
  await say('周末想去看展');
  await expect(billOf(page, '周末想去看展')).toBeVisible();
  await expect(page.getByTestId('hero-amount')).toHaveText('6288.25');
  await btn(page, '语音记账').click();
  await btn(page, /午饭吃牛肉面/).click();
  await btn(page, '发送').click();
  await expect(page.getByTestId('hero-amount')).toHaveText('6260.25');

  await btn(page, /问问胖咔/).click();
  await expect(page.getByTestId('ai-answer')).toContainText('今日剩余195.24元');
  await btn(page, '消费分析和建议').click();
  await btn(page, '帮我分析一下6月的账单情况').click();
  await expect(page.getByTestId('ai-answer').last()).toContainText('支出 2739.75 元');
  await page.reload();
  await expect(page.getByTestId('ai-answer')).toHaveCount(2);
});

test('分类删除归入其他，总额不变', async ({ page }) => {
  await page.goto('/#/categories');
  await btn(page, /^交通/).click();
  await btn(page, '删除分类').click();
  await page.getByRole('alertdialog').getByRole('button', { name: '删除' }).click();
  await page.goto('/#/stats');
  await expect(page.getByTestId('stats-expense')).toHaveText('¥2699.25');
  await expect(page.getByTestId('cat-traffic')).toHaveCount(0);
  await expect(page.getByTestId('cat-other')).toContainText('96.50');
});

test('定时记账补记、小票与 CSV 导入导出', async ({ page }) => {
  await page.goto('/#/schedules');
  await btn(page, '新建定时').click();
  await page.getByLabel('定时名称').fill('会员费');
  await page.getByLabel('定时金额').fill('15');
  await row(page, '分类').click();
  await btn(page, '休闲娱乐').click();
  await btn(page, '确认').last().click();
  await btn(page, '确认').click();
  await expect(page.getByTestId('schedules')).toContainText('下次 2026.07.12');
  await page.goto('/#/receipt');
  await expect(page.getByTestId('receipt-total')).toHaveText('116.20');

  await page.goto('/#/io');
  const [file] = await Promise.all([page.waitForEvent('download'), btn(page, /导出 CSV/).click()]);
  const input = page.getByTestId('csv-input');
  await input.setInputFiles(await file.path());
  await expect(page.getByText(/没有可导入的新账单/)).toBeVisible();
  await input.setInputFiles({ name: 'a.csv', mimeType: 'text/csv', buffer: Buffer.from('日期,时间,类型,分类,金额,备注\n2026-06-12,08:00,支出,餐饮,10.00,"导入,早餐"\n2026-02-30,08:00,支出,餐饮,10,坏日期\n') });
  await page.getByRole('alertdialog').getByRole('button', { name: '确认' }).click();
  await page.goto('/#/');
  await expect(billOf(page, '导入,早餐')).toBeVisible();
  await expect(page.getByTestId('hero-amount')).toHaveText('6275.75');
});

test('输入校验与异常存储恢复', async ({ page }) => {
  await btn(page, '点击这里记一笔').click();
  await expect(btn(page, '完成')).toBeDisabled();
  await keys(page, '1.239');
  await expect(page.getByTestId('amount')).toHaveText('¥ 1.23');
  await expect(btn(page, '完成')).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.evaluate(() => localStorage.setItem('kapi-bookkeeping', '{broken'));
  await page.reload();
  await expect(page.getByTestId('hero-amount')).toHaveText('6300.75');
});

test('所有页面可打开且无横向溢出', async ({ page }) => {
  const routes = ['/', '/ai', '/search', '/list', '/stats', '/stats/category?cat=food', '/budget', '/assets', '/assets/add', '/assets/edit?tpl=debit', '/ledgers', '/ledger', '/ledger?id=main', '/categories', '/tags', '/goals', '/widgets', '/io', '/auto', '/schedules', '/settings', '/profile', '/survey', '/activity', '/receipt'];
  for (const r of routes) {
    await page.goto(`/#${r}`);
    const el = page.locator('.page');
    await expect(el).toHaveCount(1);
    expect(await el.evaluate((x) => x.scrollWidth - x.clientWidth), r).toBeLessThanOrEqual(0);
  }
});

test('底部面板与记账标签布局正常', async ({ page }) => {
  await btn(page, '更多记账方式').click();
  const bar = (await btn(page, '点击这里记一笔').boundingBox())!;
  const album = (await btn(page, '相册').boundingBox())!;
  expect(bar.height).toBeLessThan(50);
  expect(album.y).toBeGreaterThanOrEqual(bar.y + bar.height);
  expect(album.y + album.height).toBeLessThanOrEqual(800);
  await btn(page, '点击这里记一笔').click();
  await tab(page, 'AI记录').click();
  const a = (await tab(page, '手动记账').boundingBox())!;
  const b = (await tab(page, 'AI记录').boundingBox())!;
  expect(a.y).toBe(b.y);
});
