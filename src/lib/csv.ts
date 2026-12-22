import type { Bill, State } from './types';
import { catLabel, ledgerBills, ledgerOf, sortBills } from './selectors';
import { fmt, parseMoney } from './money';
import { uid } from './store';
import { makeBill } from './seed';
import { guessCategory } from './categories';

const HEAD = ['日期', '时间', '类型', '分类', '子分类', '金额', '退款', '账本', '交易方', '备注'];
const TYPES: Record<string, string> = { expense: '支出', income: '收入', transfer: '转账', note: '灵感' };
/** 引号转义，并阻止表格软件把以 =+-@ 开头的文本当作公式执行 */
const cell = (v: string) => `"${(/^[=+\-@\t]/.test(v) ? `'${v}` : v).replaceAll('"', '""')}"`;

export const toCsv = (s: State) => `\ufeff${[HEAD, ...sortBills(ledgerBills(s)).map((b) => {
  const c = s.categories.find((x) => x.id === b.cat);
  return [b.date, b.time, TYPES[b.type], c?.name ?? '', b.sub ? catLabel(s, b.cat, b.sub).name : '', fmt(b.amount), fmt(b.refund?.amount ?? 0), ledgerOf(s, b.ledgerId).name, b.payee, b.type === 'note' ? `${b.title}：${b.note}` : b.note];
})].map((r) => r.map(cell).join(',')).join('\r\n')}`;

const parse = (text: string) => {
  const rows: string[][] = [[]];
  let cur = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') cur += ch;
      else if (text[i + 1] === '"') { cur += '"'; i++; } else quoted = false;
    } else if (ch === '"') quoted = true;
    else if (ch === ',' || ch === '\n') { rows.at(-1)!.push(cur.replace(/\r$/, '').trim()); cur = ''; if (ch === '\n') rows.push([]); } else cur += ch;
  }
  rows.at(-1)!.push(cur.trim());
  return rows.filter((r) => r.some(Boolean));
};
const realDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(`${d}T00:00:00Z`)) && new Date(`${d}T00:00:00Z`).toISOString().startsWith(d);

/** 导入收支账单到当前账本；完全相同的记录会跳过，避免重复导入 */
export const fromCsv = (s: State, text: string): { bills: Bill[]; skipped: number } | null => {
  const [head = [], ...rows] = parse(text.replace(/^\ufeff/, ''));
  const at = (n: string) => head.indexOf(n);
  if (['日期', '类型', '金额'].some((h) => at(h) < 0)) return null;
  const key = (b: Bill) => [b.date, b.time, b.type, b.amount, b.note].join('|');
  const seen = new Set(ledgerBills(s).map(key));
  const bills: Bill[] = [];
  let skipped = 0;
  for (const r of rows) {
    const get = (n: string) => (at(n) < 0 ? '' : (r[at(n)] ?? '').replace(/^'(?=[=+\-@])/, ''));
    const kind = get('类型') === '支出' ? 'expense' : get('类型') === '收入' ? 'income' : null;
    const amount = parseMoney(get('金额'));
    const m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(get('日期'));
    const date = m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : '';
    if (!kind || !amount || !realDate(date)) { skipped++; continue; }
    const c = s.categories.find((x) => x.kind === kind && x.name === get('分类'));
    const g = c ? { cat: c.id, sub: c.children.find((x) => x.name === get('子分类'))?.id } : guessCategory(get('备注') + get('分类'), kind);
    const cat = s.categories.find((x) => x.id === g.cat);
    const refund = parseMoney(get('退款')) ?? 0;
    const b = makeBill({
      id: uid(), type: kind, amount, date, time: /^([01]\d|2[0-3]):[0-5]\d/.test(get('时间')) ? get('时间').slice(0, 5) : '12:00', ledgerId: s.currentLedger,
      cat: cat ? g.cat : kind === 'income' ? 'iother' : 'other', sub: cat?.children.some((x) => x.id === g.sub) ? g.sub : undefined, note: get('备注'), payee: get('交易方'),
      refund: kind === 'expense' && refund > 0 && refund <= amount ? { amount: refund, date, time: '12:00', note: '' } : undefined,
    });
    if (seen.has(key(b))) { skipped++; continue; }
    seen.add(key(b));
    bills.push(b);
  }
  return { bills, skipped };
};
