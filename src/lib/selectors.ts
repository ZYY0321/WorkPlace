import type { Account, Bill, Budget, Category, Kind, Ledger, State } from './types';
import { addDays, addMonths, diffDays, monthOf, range, TODAY } from './date';

export const ledgerOf = (s: State, id = s.currentLedger): Ledger => s.ledgers.find((l) => l.id === id) ?? s.ledgers[0];

/** 账本可见账单：总账本额外汇总所有「计入总账本」的账本 */
export const ledgerBills = (s: State, id = s.currentLedger): Bill[] => {
  const ids = new Set([id]);
  if (id === 'main') s.ledgers.forEach((l) => l.includeInTotal && ids.add(l.id));
  return s.bills.filter((b) => ids.has(b.ledgerId));
};

const newest = (a: Bill, b: Bill) => (b.date + b.time).localeCompare(a.date + a.time);
export const sortBills = (bills: Bill[]) => [...bills].sort(newest);

/** 扣除退款后的实际金额 */
export const net = (b: Bill) => b.amount - (b.refund?.amount ?? 0);
export const isStat = (b: Bill, kind?: Kind) => !b.noStat && (kind ? b.type === kind : b.type === 'expense' || b.type === 'income');
export const isBudget = (b: Bill) => b.type === 'expense' && !b.noBudget && !b.noStat;
export const sumKind = (bills: Bill[], kind: Kind) => bills.reduce((a, b) => a + (isStat(b, kind) ? net(b) : 0), 0);
export const totals = (bills: Bill[]) => {
  const expense = sumKind(bills, 'expense');
  const income = sumKind(bills, 'income');
  return { expense, income, balance: income - expense };
};
export const between = (bills: Bill[], from: string, to: string) => bills.filter((b) => b.date >= from && b.date <= to);

export const groupByDay = (bills: Bill[]) => {
  const map = new Map<string, Bill[]>();
  for (const b of sortBills(bills)) map.set(b.date, [...(map.get(b.date) ?? []), b]);
  return [...map];
};

export const monthStartOf = (s: State, id = s.currentLedger) => ledgerOf(s, id).monthStart ?? s.settings.monthStart;
/** 统计月的起止日期，支持自定义起始日（1–28） */
export const monthRange = (month: string, start = 1) => {
  const p = String(start).padStart(2, '0');
  return { from: `${month}-${p}`, to: addDays(`${addMonths(month, 1)}-${p}`, -1) };
};
/** 某日所属的统计月 */
export const statMonth = (date: string, start: number) => (Number(date.slice(8)) >= start ? monthOf(date) : addMonths(monthOf(date), -1));

export const budgetOf = (s: State, id = s.currentLedger): Budget => s.budgets[id] ?? { total: 0, cats: {}, days: {} };

export interface DayBudget { date: string; spent: number; budget: number; edited: boolean }
/**
 * 动态日预算（口径由截图数据反推）：
 * - 今天及以前：floor(当日之前的剩余预算 ÷ 含当日的剩余天数)
 * - 今天以后：round(当前剩余预算 ÷ 含今天的剩余天数)，尾差归最后一天
 * 手动编辑过的日期使用固定值，并先从可分配预算中扣除。
 */
export const budgetInfo = (s: State, month = s.month, id = s.currentLedger) => {
  const { from, to } = monthRange(month, monthStartOf(s, id));
  const { total, cats, days: edits } = budgetOf(s, id);
  const bills = between(ledgerBills(s, id), from, to).filter(isBudget);
  const byDay = new Map<string, number>();
  bills.forEach((b) => byDay.set(b.date, (byDay.get(b.date) ?? 0) + net(b)));
  const spent = bills.reduce((a, b) => a + net(b), 0);
  const remaining = total - spent;
  const dates = range(from, to);
  const reserved = (after: string) => dates.reduce((a, d) => a + (d > after ? edits[d] ?? 0 : 0), 0);
  const free = (after: string) => dates.filter((d) => d > after && edits[d] === undefined).length;

  const futureFree = dates.filter((d) => d > TODAY && edits[d] === undefined);
  const pool = Math.max(0, remaining - reserved(TODAY));
  const hasToday = TODAY >= from && TODAY <= to;
  const share = Math.round(pool / Math.max(1, futureFree.length + (hasToday ? 1 : 0)));
  const slots = futureFree.length - 1 + (hasToday ? 1 : 0);

  let before = 0;
  const days: DayBudget[] = dates.map((date) => {
    const daySpent = byDay.get(date) ?? 0;
    let budget: number;
    if (edits[date] !== undefined) budget = edits[date];
    else if (date <= TODAY) budget = Math.max(0, Math.floor((total - before - reserved(date)) / (free(date) + 1)));
    else budget = date === futureFree.at(-1) ? Math.max(0, pool - share * slots) : share;
    before += daySpent;
    return { date, spent: daySpent, budget, edited: edits[date] !== undefined };
  });
  const today = days.find((d) => d.date === TODAY);
  const todayLeft = today ? today.budget - today.spent : 0;
  const left = days.filter((d) => d.date > TODAY);
  const carry = left.length ? Math.round(Math.max(0, todayLeft) / left.length) : 0;
  return {
    from, to, total, cats, spent, remaining, days, today, todayLeft, carry,
    tomorrow: today && left.length ? left[0].budget + carry : null,
    percent: total > 0 ? Math.round((spent / total) * 100) : 0,
    elapsed: TODAY < from ? 0 : TODAY > to ? 1 : (diffDays(from, TODAY) + 1) / dates.length,
    catSpent: (cat: string) => bills.filter((b) => b.cat === cat).reduce((a, b) => a + net(b), 0),
  };
};

export interface Slice { id: string; name: string; icon: string; amount: number; count: number; ratio: number }
export const findCat = (s: State, id?: string): Category | undefined => s.categories.find((c) => c.id === id);
export const catLabel = (s: State, cat?: string, sub?: string) => {
  const c = findCat(s, cat);
  const x = c?.children.find((k) => k.id === sub);
  return { parent: c?.name ?? '未分类', name: x?.name ?? c?.name ?? '未分类', full: x ? `${c!.name}-${x.name}` : c?.name ?? '未分类', icon: x?.icon ?? c?.icon ?? 'c-other' };
};
/** 分类构成；传入 parent 时按子分类拆分，未选子分类的归为「其他」 */
export const breakdown = (s: State, bills: Bill[], kind: Kind, parent?: string): Slice[] => {
  const map = new Map<string, Slice>();
  for (const b of bills) {
    if (!isStat(b, kind) || (parent && b.cat !== parent)) continue;
    const l = catLabel(s, b.cat, parent ? b.sub : undefined);
    const key = parent ? b.sub ?? 'none' : b.cat ?? 'none';
    const cur = map.get(key) ?? { id: key, name: parent && !b.sub ? '其他' : l.name, icon: l.icon, amount: 0, count: 0, ratio: 0 };
    cur.amount += net(b);
    cur.count += 1;
    map.set(key, cur);
  }
  const list = [...map.values()].sort((a, b) => b.amount - a.amount);
  const sum = list.reduce((a, x) => a + x.amount, 0);
  list.forEach((x) => (x.ratio = sum ? x.amount / sum : 0));
  return list;
};

/** 账户余额（负债为负数）。起始日期之前的账单不计入；与账本无关。 */
export const accountBalance = (s: State, a: Account) => {
  let v = a.debt ? -a.initial : a.initial;
  for (const b of s.bills) {
    if (b.date >= a.startDate) {
      if (b.accountId === a.id) v += b.type === 'income' ? b.amount : b.type === 'expense' || b.type === 'transfer' ? -b.amount : 0;
      if (b.type === 'transfer' && b.toAccountId === a.id) v += b.amount;
    }
    if (b.refund && (b.refund.accountId ?? b.accountId) === a.id && b.refund.date >= a.startDate) v += b.refund.amount;
  }
  return v;
};
export const assetTotals = (s: State) => {
  let assets = 0;
  let debts = 0;
  for (const a of s.accounts) {
    if (!a.inTotal) continue;
    const v = accountBalance(s, a);
    if (v >= 0) assets += v;
    else debts -= v;
  }
  return { assets, debts, net: assets - debts };
};

export const searchBills = (s: State, q: string, f: { type?: string; from?: string; to?: string; min?: number; max?: number } = {}) => {
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return sortBills(ledgerBills(s).filter((b) => {
    if (f.type && b.type !== f.type) return false;
    if ((f.from && b.date < f.from) || (f.to && b.date > f.to)) return false;
    if ((f.min !== undefined && b.amount < f.min) || (f.max !== undefined && b.amount > f.max)) return false;
    const hay = [b.title, b.note, b.payee, b.type === 'note' ? '' : catLabel(s, b.cat, b.sub).full, ...b.tags, (b.amount / 100).toFixed(2)].join(' ').toLowerCase();
    return words.every((w) => hay.includes(w));
  }));
};

export const recordStats = (s: State) => {
  const days = new Set(s.bills.map((b) => b.date));
  let streak = 0;
  for (let d = days.has(TODAY) ? TODAY : addDays(TODAY, -1); days.has(d); d = addDays(d, -1)) streak++;
  return { days: days.size, total: s.bills.length, streak };
};
