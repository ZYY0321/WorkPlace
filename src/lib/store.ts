import { useSyncExternalStore } from 'react';
import type { Bill, Schedule, State } from './types';
import { makeBill, seedState } from './seed';
import { addDays, addMonthClamped, TODAY } from './date';
import { problem, repair } from './validate';

const KEY = 'kapi-bookkeeping';

const valid = (v: unknown): v is State => {
  const s = v as State | null;
  return !!s && s.version === 1 && [s.bills, s.ledgers, s.categories, s.accounts].every(Array.isArray) && s.ledgers.length > 0 && !!s.budgets && !!s.settings && !!s.profile;
};
const parse = (text: string | null): State | null => {
  try {
    const v: unknown = JSON.parse(text ?? 'null');
    return valid(v) ? v : null;
  } catch {
    return null;
  }
};

let onError: (msg: string) => void = () => {};
export const onStoreError = (fn: typeof onError) => { onError = fn; };

const subs = new Set<() => void>();
/** 保存成功返回 null，否则返回与真实原因对应的提示 */
const save = (s: State): string | null => {
  let text: string;
  try {
    text = JSON.stringify(s);
  } catch (e) {
    console.error('数据无法序列化', e);
    return '数据格式异常，本次修改未保存';
  }
  try {
    localStorage.setItem(KEY, text);
    return null;
  } catch (e) {
    if (e instanceof DOMException && e.name === 'QuotaExceededError') return '浏览器存储空间不足，本次修改未保存';
    console.error('写入浏览器存储失败', e);
    return '浏览器无法保存数据，本次修改未保存';
  }
};

export const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

const nextDate = (x: Schedule, d: string) =>
  x.freq === 'daily' ? addDays(d, 1) : x.freq === 'weekly' ? addDays(d, 7) : addMonthClamped(d, Number(x.start.slice(8)));

/** 补记所有到期的定时账单 */
export const runSchedules = (s: State): State => {
  const added: Bill[] = [];
  const schedules = s.schedules.map((x) => {
    let next = x.next;
    while (x.enabled && next <= TODAY) {
      added.push(makeBill({ id: uid(), type: x.kind, amount: x.amount, cat: x.cat, ledgerId: x.ledgerId, date: next, time: '09:00', note: x.note, tags: ['定时记账'] }));
      next = nextDate(x, next);
    }
    return next === x.next ? x : { ...x, next };
  });
  return added.length ? { ...s, schedules, bills: [...s.bills, ...added] } : s;
};

export let bootNotice: { title: string; text: string } | null = null;
/** 原始数据需要改写但备份失败时为 true：暂停保存，避免覆盖原文 */
let locked = false;
const backup = (text: string) => {
  try {
    localStorage.setItem(`${KEY}-backup-${Date.now()}`, text);
    return true;
  } catch {
    return false;
  }
};
/** 启动时读取。任何会改写用户原始数据的情况，都先完整备份原文 */
const boot = (): State => {
  let text: string | null = null;
  try { text = localStorage.getItem(KEY); } catch { /* 浏览器禁用了存储，按无数据处理 */ }
  if (text === null) return seedState();
  const old = parse(text);
  const { state: next, notes } = old ? repair(old) : { state: seedState(), notes: ['原有数据无法读取，当前显示的是演示数据。'] };
  if (notes.length) {
    locked = !backup(text);
    bootNotice = {
      title: old ? '已修复异常数据' : '无法读取原有数据',
      text: `${notes.join('\n\n')}\n\n${locked ? '原始数据备份失败，已暂停保存以免覆盖。' : '原始数据已备份在当前浏览器中。'}`,
    };
  }
  return next;
};

let state: State = runSchedules(boot());
if (!locked) save(state);

export const getState = () => state;
/** 唯一的写入口：先校验再落盘，成功后才更新内存并通知页面；失败时界面与存储都保持原样 */
export const update = (fn: (s: State) => State): boolean => {
  const next = fn(state);
  if (next === state) return true;
  // 只拦截本次修改新引入的问题，不因历史遗留数据阻止用户继续记账
  const bad = problem(next);
  if (bad && !problem(state)) console.error('拒绝保存不合法的数据：', bad);
  const error = locked ? '原始数据未能备份，已暂停保存' : bad && !problem(state) ? '数据格式异常，本次修改未保存' : save(next);
  if (error) {
    onError(error);
    return false;
  }
  state = next;
  subs.forEach((f) => f());
  return true;
};
window.addEventListener('storage', (e) => {
  if (e.key !== KEY && e.key !== null) return;
  // 其他标签页写入了无法识别的内容时，保留当前页的数据
  const next = e.newValue === null ? seedState() : parse(e.newValue);
  if (!next) return;
  state = repair(next).state;
  subs.forEach((f) => f());
});
export const useStore = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, getState);

export const patch = (p: Partial<State>) => update((s) => ({ ...s, ...p }));
export const setSetting = (p: Partial<State['settings']>) => update((s) => ({ ...s, settings: { ...s.settings, ...p } }));
export const setProfile = (p: Partial<State['profile']>) => update((s) => ({ ...s, profile: { ...s.profile, ...p } }));

export const addBill = (b: Omit<Partial<Bill>, 'id'> & { date: string }) => update((s) => ({ ...s, bills: [...s.bills, makeBill({ ...b, id: uid() })] }));
export const editBill = (id: string, p: Partial<Bill>) => update((s) => ({ ...s, bills: s.bills.map((b) => (b.id === id ? { ...b, ...p } : b)) }));
export const removeBill = (id: string) => update((s) => ({ ...s, bills: s.bills.filter((b) => b.id !== id) }));

export const setBudget = (ledgerId: string, p: Partial<State['budgets'][string]>) =>
  update((s) => ({ ...s, budgets: { ...s.budgets, [ledgerId]: { ...(s.budgets[ledgerId] ?? { total: 0, cats: {}, days: {} }), ...p } } }));

export const removeLedger = (id: string) => update((s) => {
  if (id === 'main') return s;
  const { [id]: _drop, ...budgets } = s.budgets;
  return { ...s, budgets, ledgers: s.ledgers.filter((l) => l.id !== id), bills: s.bills.filter((b) => b.ledgerId !== id), schedules: s.schedules.filter((x) => x.ledgerId !== id), currentLedger: s.currentLedger === id ? 'main' : s.currentLedger };
});
/** 删除账户只解除关联，不删除账单 */
export const removeAccount = (id: string) => update((s) => ({
  ...s,
  accounts: s.accounts.filter((a) => a.id !== id),
  bills: s.bills.map((b) => {
    if (b.accountId !== id && b.toAccountId !== id && b.refund?.accountId !== id) return b;
    return {
      ...b,
      accountId: b.accountId === id ? undefined : b.accountId,
      toAccountId: b.toAccountId === id ? undefined : b.toAccountId,
      refund: b.refund?.accountId === id ? { ...b.refund, accountId: undefined } : b.refund,
    };
  }),
}));
/** 删除分类：其账单归入「其他」，相关预算、规则与定时任务同步处理 */
export const removeCategory = (id: string) => update((s) => {
  const c = s.categories.find((x) => x.id === id);
  if (!c) return s;
  const to = c.kind === 'income' ? 'iother' : 'other';
  if (id === to) return s;
  return {
    ...s,
    categories: s.categories.filter((x) => x.id !== id),
    bills: s.bills.map((b) => (b.cat === id ? { ...b, cat: to, sub: undefined } : b)),
    rules: s.rules.filter((r) => r.cat !== id),
    schedules: s.schedules.map((x) => (x.cat === id ? { ...x, cat: to } : x)),
    budgets: Object.fromEntries(Object.entries(s.budgets).map(([k, b]) => {
      const { [id]: _drop, ...cats } = b.cats;
      return [k, { ...b, cats }];
    })),
  };
});
export const removeSub = (cat: string, sub: string) => update((s) => ({
  ...s,
  categories: s.categories.map((c) => (c.id === cat ? { ...c, children: c.children.filter((x) => x.id !== sub) } : c)),
  bills: s.bills.map((b) => (b.sub === sub ? { ...b, sub: undefined } : b)),
  rules: s.rules.map((r) => (r.sub === sub ? { ...r, sub: undefined } : r)),
}));
export const resetDemo = () => update(() => seedState());
