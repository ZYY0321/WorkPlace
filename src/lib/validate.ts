import type { Bill, State } from './types';
import { catLabel } from './selectors';
import { seedState } from './seed';

const int = (v: unknown): v is number => Number.isSafeInteger(v);
const day = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const ints = (o: Record<string, unknown>) => Object.values(o).every(int);
const TYPES = ['expense', 'income', 'transfer', 'note'];

const billOk = (b: Bill) =>
  TYPES.includes(b.type) && int(b.amount) && b.amount >= 0 && int(b.discount) && day(b.date) && typeof b.time === 'string' && typeof b.note === 'string' &&
  typeof b.ledgerId === 'string' && Array.isArray(b.tags) && Array.isArray(b.images) && (!b.refund || (int(b.refund.amount) && day(b.refund.date))) &&
  (b.type === 'note' || b.type === 'transfer' || typeof b.cat === 'string');

/** 返回第一处不合法的数据；全部合法时返回 null */
export const problem = (s: State): string | null => {
  const bad = s.bills.find((b) => !billOk(b));
  if (bad) return `账单 ${bad.id}`;
  if (!s.goals.every((g) => int(g.saved) && int(g.target))) return '攒钱计划';
  if (!s.accounts.every((a) => int(a.initial) && day(a.startDate) && typeof a.name === 'string')) return '资产账户';
  if (!s.schedules.every((x) => int(x.amount) && day(x.next) && typeof x.cat === 'string')) return '定时记账';
  if (!Object.values(s.budgets).every((b) => int(b.total) && ints(b.cats) && ints(b.days))) return '预算';
  if (!day(s.stats.from) || !day(s.stats.to) || !day(s.stats.week) || !int(s.stats.year)) return '统计周期';
  if (!/^\d{4}-\d{2}$/.test(s.month)) return '月份';
  if (!s.categories.every((c) => typeof c.name === 'string' && typeof c.icon === 'string')) return '分类';
  return int(s.settings.monthStart) ? null : '月统计起始日';
};

export const REVIEW_TAG = '待核对';
/**
 * 修复旧版本「点 X 关闭弹层」写入的坏数据。只补缺失字段，不改动其他内容。
 * 丢失的原值无法还原：演示账单按初始分类恢复；自建账单暂按「其他支出」处理并加「待核对」标签。
 */
export const repair = (s: State): { state: State; notes: string[] } => {
  const notes: string[] = [];
  let bills = s.bills;
  if (bills.some((b) => !b.type)) {
    const seeds = new Map(seedState().bills.map((b) => [b.id, b]));
    const lines: string[] = [];
    bills = bills.map((b) => {
      if (b.type) return b;
      const o = seeds.get(b.id);
      const known = o && s.categories.some((c) => c.id === o.cat);
      const next: Bill = known ? { ...b, type: o.type, cat: o.cat, sub: o.sub } : { ...b, type: 'expense', cat: 'other', tags: [...new Set([...(b.tags ?? []), REVIEW_TAG])] };
      lines.push(`${b.date}「${b.note || '无备注'}」→ ${catLabel(s, next.cat, next.sub).full}`);
      return next;
    });
    notes.push(`${lines.length} 笔账单丢失了收支类型和分类，已补上，请核对：\n${lines.slice(0, 5).join('\n')}${lines.length > 5 ? '\n…' : ''}`);
  }
  const lost = s.goals.filter((g) => !int(g.saved));
  if (lost.length) notes.push(`攒钱计划「${lost.map((g) => g.name).join('、')}」的已存金额已丢失，暂记为 0，请重新存入。`);
  const { from, to } = s.stats;
  const badRange = !day(from) || !day(to);
  if (badRange) notes.push('统计的自定义日期已恢复为全年。');
  if (!notes.length) return { state: s, notes };
  return {
    notes,
    state: {
      ...s, bills,
      goals: lost.length ? s.goals.map((g) => (int(g.saved) ? g : { ...g, saved: 0 })) : s.goals,
      stats: badRange ? { ...s.stats, from: seedState().stats.from, to: seedState().stats.to } : s.stats,
    },
  };
};
