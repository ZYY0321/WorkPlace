import { expect, test as base, type Page } from '@playwright/test';

/** 每个用例都是全新浏览器上下文；任何未捕获异常、控制台错误或外部请求都会使用例失败 */
export const test = base.extend({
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

export const back = (p: Page) => p.getByRole('button', { name: '返回', exact: true }).click();
export const tab = (p: Page, name: string) => p.getByRole('tab', { name, exact: true });
export const btn = (p: Page, name: string | RegExp) => p.getByRole('button', { name, exact: typeof name === 'string' });
export const row = (p: Page, name: string) => p.getByRole('dialog').last().locator('button.row', { hasText: name });
export const keys = async (p: Page, s: string) => { for (const c of s) await p.getByTestId('keypad').last().getByRole('button', { name: c, exact: true }).click(); };
export const menu = async (p: Page, name: string) => { await btn(p, '打开菜单').click(); await p.getByRole('dialog', { name: '个人菜单' }).getByRole('button', { name, exact: true }).click(); };
/** 记一笔：分类、金额、备注 */
export const record = async (p: Page, o: { cat: string; amount: string; note: string; type?: string; sub?: string; opener?: string }) => {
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
export const billOf = (p: Page, note: string) => p.getByTestId('bill').filter({ hasText: note });
export const newLedger = async (p: Page, name: string, include = false) => {
  await p.getByTestId('ledger-switch').click();
  await btn(p, '+ 添加账本').click();
  await p.getByLabel('账本名称').fill(name);
  if (include) await p.getByRole('switch', { name: '账单计入总账本' }).click();
  await btn(p, '确认').click();
  await expect(p.getByTestId('ledger-switch')).toContainText(name);
};
export const switchLedger = async (p: Page, name: string) => { await p.getByTestId('ledger-switch').click(); await p.getByRole('menuitemradio', { name: new RegExp(name) }).click(); };
export const addAccount = async (p: Page, tpl: string, initial: string, isDefault = false) => {
  await btn(p, '+添加账户').click();
  await btn(p, tpl).click();
  await p.locator('button.row', { hasText: /起始(余额|欠款)/ }).click();
  await keys(p, initial);
  await btn(p, '完成').click();
  if (isDefault) await p.getByRole('switch', { name: '设为默认收支账户' }).click();
  await btn(p, '保存').click();
  await expect(p.getByTestId('assets')).toBeVisible();
};
export { expect };
