import type { Bill, State } from './types';
import { guessCategory } from './categories';
import { assetTotals, between, breakdown, budgetInfo, ledgerBills, monthRange, monthStartOf, net, isStat, sumKind, totals } from './selectors';
import { addDays, md, nowTime, TODAY, weekStart } from './date';
import { fmt } from './money';

/** 把一句话解析为账单；没有金额则作为灵感笔记 */
export const parseText = (s: State, raw: string): Omit<Partial<Bill>, 'id'> & { date: string } => {
  const text = raw.trim();
  const back = /大前天/.test(text) ? 3 : /前天/.test(text) ? 2 : /昨/.test(text) ? 1 : 0;
  const base = { date: addDays(TODAY, -back), time: nowTime(), ledgerId: s.currentLedger };
  const unit = /(\d{1,8}(?:\.\d{1,2})?)\s*(?:元|块|¥|rmb)/i.exec(text) ?? /[¥￥]\s*(\d{1,8}(?:\.\d{1,2})?)/.exec(text);
  const any = unit ?? [...text.matchAll(/(?<![\d.])(\d{1,8}(?:\.\d{1,2})?)(?![\d.]|\s*(?:月|日|号|点|年|个|杯|份|人|次|%))/g)].at(-1);
  const amount = any ? Math.round(Number(any[1]) * 100) : 0;
  if (!amount) return { ...base, type: 'note', title: text.slice(0, 14), note: text };
  const kind = /收入|工资|薪水|奖金|收到|红包|中奖|返现|报销|利息|兼职|卖/.test(text) && !/发红包|送红包/.test(text) ? 'income' : 'expense';
  const rule = s.rules.find((r) => text.includes(r.key) && s.categories.find((c) => c.id === r.cat)?.kind === kind);
  const guess = rule ? { cat: rule.cat, sub: rule.sub } : guessCategory(text, kind);
  const c = s.categories.find((x) => x.id === guess.cat);
  return {
    ...base, type: kind, amount, note: text,
    cat: c ? guess.cat : kind === 'income' ? 'iother' : 'other',
    sub: c?.children.some((x) => x.id === guess.sub) ? guess.sub : undefined,
    payee: rule?.kind === 'payee' ? rule.key : '',
    accountId: s.accounts.find((a) => a.isDefault)?.id,
  };
};

const describe = (s: State, label: string, bills: Bill[]) => {
  const t = totals(bills);
  if (!t.expense && !t.income) return `${label}还没有收支记录，记一笔后我再帮你分析吧～`;
  const top = breakdown(s, bills, 'expense').slice(0, 3);
  const max = bills.filter((b) => isStat(b, 'expense')).sort((a, b) => net(b) - net(a))[0];
  const n = bills.filter((b) => isStat(b)).length;
  return [
    `${label}共 ${n} 笔，支出 ${fmt(t.expense)} 元，收入 ${fmt(t.income)} 元，结余 ${fmt(t.balance)} 元。`,
    top.length ? `主要花在：${top.map((x) => `${x.name} ${fmt(x.amount)} 元（${(x.ratio * 100).toFixed(1)}%）`).join('、')}。` : '',
    max ? `最大一笔是 ${md(max.date)} 的「${max.note || '未备注'}」${fmt(net(max))} 元。` : '',
  ].filter(Boolean).join('\n');
};
const advice = (s: State) => {
  const style = s.settings.replyStyle;
  if (style === '毒舌吐槽') return '建议：钱包都瘦成纸片了，下单前先冷静十分钟吧。';
  if (style === '简洁理性') return '建议：优先压缩占比最高的分类。';
  return '建议：给占比最高的分类设个小预算，慢慢来，你已经做得很好啦。';
};
export const todaySummary = (s: State) => {
  const b = budgetInfo(s, monthRangeOfToday(s));
  if (!b.total) return '还没有设置预算，去「预算管理」设置后就能看到每日可用额度啦。';
  if (b.todayLeft < 0) return `今日已超出日预算${fmt(-b.todayLeft)}元，${b.tomorrow === null ? '本月最后一天了，下月继续加油。' : `预计明日预算可用${fmt(b.tomorrow)}元。`}`;
  if (b.tomorrow === null) return `今日剩余${fmt(b.todayLeft)}元，今天是本期最后一天。`;
  return `由于今日剩余${fmt(b.todayLeft)}元，预计明日预算可用${fmt(b.tomorrow)}元（其中${fmt(b.carry)}元来自今日剩余分摊）。`;
};
const monthRangeOfToday = (s: State) => {
  const st = monthStartOf(s);
  const m = TODAY.slice(0, 7);
  return monthRange(m, st).from <= TODAY ? m : addDays(`${m}-01`, -1).slice(0, 7);
};

/** 本地规则助手：所有数字都来自与页面相同的 selectors */
export const answer = (s: State, q: string): { text: string; week?: boolean } => {
  const all = ledgerBills(s);
  const cur = monthRangeOfToday(s);
  if (/今日分析|今日.*总结/.test(q)) return { text: todaySummary(s), week: true };
  if (/手账/.test(q)) return { text: `📒 ${md(TODAY)}消费手账\n${describe(s, '今天', between(all, TODAY, TODAY))}` };
  if (/MBTI|性格/i.test(q)) {
    const r = monthRange(cur, monthStartOf(s));
    const top = breakdown(s, between(all, r.from, r.to), 'expense')[0];
    if (!top) return { text: '本月还没有支出记录，暂时测不出来～' };
    const b = budgetInfo(s, cur);
    const type = `${top.ratio > 0.5 ? 'I' : 'E'}${top.id === 'food' ? 'S' : 'N'}${top.id === 'fun' ? 'F' : 'T'}${b.percent <= b.elapsed * 100 ? 'J' : 'P'}`;
    return { text: `你的消费${/MBTI/i.test(q) ? 'MBTI' : '性格'}是「${type} · ${top.name}主导型」。\n${top.name}占本月支出的${(top.ratio * 100).toFixed(1)}%，预算进度${b.percent}%，${b.percent <= b.elapsed * 100 ? '花钱很有计划' : '花钱比较随性'}。（仅供娱乐）` };
  }
  if (/资产|负债|余额/.test(q)) {
    const t = assetTotals(s);
    return { text: `当前净资产 ${fmt(t.net)} 元，其中资产 ${fmt(t.assets)} 元，负债 ${fmt(t.debts)} 元，共 ${s.accounts.length} 个账户。` };
  }
  if (/预算/.test(q)) {
    const b = budgetInfo(s, cur);
    return { text: b.total ? `本月预算 ${fmt(b.total)} 元，已用 ${fmt(b.spent)} 元（${b.percent}%），剩余 ${fmt(b.remaining)} 元。\n${todaySummary(s)}` : '还没有设置预算，去「预算管理」设置一下吧。' };
  }
  let label = '本月';
  let r = monthRange(cur, monthStartOf(s));
  const m = /(?:(\d{4})年)?(\d{1,2})月/.exec(q);
  if (/昨/.test(q)) { label = '昨天'; r = { from: addDays(TODAY, -1), to: addDays(TODAY, -1) }; }
  else if (/今天|今日/.test(q)) { label = '今天'; r = { from: TODAY, to: TODAY }; }
  else if (/上周/.test(q)) { label = '上周'; const f = addDays(weekStart(TODAY), -7); r = { from: f, to: addDays(f, 6) }; }
  else if (/周/.test(q)) { label = '本周'; const f = weekStart(TODAY); r = { from: f, to: addDays(f, 6) }; }
  else if (m && +m[2] >= 1 && +m[2] <= 12) { label = `${m[1] ? `${m[1]}年` : ''}${+m[2]}月`; r = monthRange(`${m[1] ?? TODAY.slice(0, 4)}-${m[2].padStart(2, '0')}`, monthStartOf(s)); }
  else if (/今年|全年|年度/.test(q)) { label = '今年'; r = { from: `${TODAY.slice(0, 4)}-01-01`, to: `${TODAY.slice(0, 4)}-12-31` }; }
  else if (!/本月|这个月|分析|消费|支出|收入|花|账单|多少/.test(q)) {
    return { text: '我是本地模拟的胖咔，可以回答今天/昨天/本周/某月的收支、分类花费、预算和资产问题，比如「6月餐饮花了多少」。' };
  }
  const bills = between(all, r.from, r.to);
  for (const c of s.categories) {
    const sub = c.children.find((x) => q.includes(x.name));
    if (!sub && !q.includes(c.name)) continue;
    const hit = bills.filter((b) => b.cat === c.id && (!sub || b.sub === sub.id) && isStat(b));
    return { text: `${label}「${sub?.name ?? c.name}」共 ${hit.length} 笔，合计 ${fmt(sumKind(hit, c.kind))} 元。` };
  }
  return { text: `${describe(s, label, bills)}${/建议|分析/.test(q) ? `\n${advice(s)}` : ''}` };
};
