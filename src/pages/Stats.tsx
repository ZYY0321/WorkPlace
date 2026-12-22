import { useState } from 'react';
import type { Bill, Kind, State } from '../lib/types';
import { getState, patch, useStore } from '../lib/store';
import { between, breakdown, catLabel, findCat, isStat, ledgerBills, monthRange, monthStartOf, net, totals } from '../lib/selectors';
import { addDays, addMonths, diffDays, dSlash, monthOf, monthSlash, range, TODAY, weekName, weekStart } from '../lib/date';
import { fmt, yuan } from '../lib/money';
import { nav } from '../lib/router';
import { BillList, openBill } from '../components/bills';
import { Bars, Donut, type Bar } from '../components/charts';
import { choose, I, img, LedgerButton, Page, Pic, Seg, toast } from '../components/ui';
import { pickDate } from '../components/pickers';

/** 当前统计周期。月份与首页、日历、预算共用同一状态 */
const periodOf = (s: State, shift = 0) => {
  const { mode, week, year, from, to } = s.stats;
  if (mode === 'week') { const f = addDays(weekStart(week), shift * 7); return { from: f, to: addDays(f, 6), label: `${dSlash(f)}/${f.slice(0, 4)} – ${dSlash(addDays(f, 6))}`, name: '本周', prev: '上周' }; }
  if (mode === 'month') { const m = addMonths(s.month, shift); return { ...monthRange(m, monthStartOf(s)), label: monthSlash(m), name: '本月', prev: '上月' }; }
  if (mode === 'year') { const y = year + shift; return { from: `${y}-01-01`, to: `${y}-12-31`, label: `${y}年`, name: '本年', prev: '上年' }; }
  const n = diffDays(from, to) + 1;
  return { from: addDays(from, shift * n), to: addDays(to, shift * n), label: '', name: '本周期', prev: '上周期' };
};
const move = (n: number) => {
  const s = getState();
  if (s.stats.mode === 'month') patch({ month: addMonths(s.month, n) });
  else patch({ stats: { ...s.stats, week: s.stats.mode === 'week' ? addDays(s.stats.week, n * 7) : s.stats.week, year: s.stats.mode === 'year' ? s.stats.year + n : s.stats.year } });
};
const Mover = ({ label }: { label: string }) => <div className="mover"><button className="ib" aria-label="上一周期" onClick={() => move(-1)}><I n="left" size={15} /></button><b data-testid="period">{label}</b><button className="ib" aria-label="下一周期" onClick={() => move(1)}><I n="right" size={15} /></button></div>;

type Metric = Kind | 'balance';
interface Bucket { key: string; label: string; tip: string; t: ReturnType<typeof totals>; elapsed: boolean }
/** 62 天以内按日，否则按月分桶 */
const buckets = (bills: Bill[], from: string, to: string, week: boolean): { monthly: boolean; list: Bucket[] } => {
  if (diffDays(from, to) < 62) return { monthly: false, list: range(from, to).map((d) => ({ key: d, label: week ? weekName(d) : dSlash(d), tip: dSlash(d), t: totals(bills.filter((b) => b.date === d)), elapsed: d <= TODAY })) };
  const list: Bucket[] = [];
  for (let m = monthOf(from); m <= monthOf(to); m = addMonths(m, 1)) list.push({ key: m, label: `${Number(m.slice(5))}月`, tip: `${Number(m.slice(5))}月`, t: totals(bills.filter((b) => monthOf(b.date) === m)), elapsed: m <= monthOf(TODAY) });
  return { monthly: true, list };
};
const KINDS = [['expense', '支出'], ['income', '收入']] as const;
const METRICS = [...KINDS, ['balance', '结余']] as const;

const Trend = ({ bills, from, to, week, only }: { bills: Bill[]; from: string; to: string; week: boolean; only?: Kind }) => {
  const [metric, setMetric] = useState<Metric>(only ?? 'expense');
  const [sel, setSel] = useState(0);
  const { monthly, list } = buckets(bills, from, to, week);
  const name = { expense: '支出', income: '收入', balance: '结余' }[metric];
  const bars: Bar[] = list.map((b) => ({ key: b.key, label: b.label, tip: `${b.tip} ${name} ${yuan(b.t[metric])}`, value: b.t[metric] }));
  const past = list.filter((b) => b.elapsed).length;
  const i = Math.min(sel, bars.length - 1);
  return (
    <section className="card"><div className="card-h"><h3>每{monthly ? '月' : '日'}{name}趋势</h3>{!only && <Seg cls="mini" items={METRICS} value={metric} set={setMetric} />}</div>
      <p className="tip"><span>{bars[i]?.tip}</span></p>
      <Bars data={bars} sel={i} onSel={setSel} avg={past ? bars.reduce((a, b) => a + b.value, 0) / past : 0} /></section>
  );
};

const CatRows = ({ s, bills, kind, name, parent }: { s: State; bills: Bill[]; kind: Kind; name: string; parent?: string }) => {
  const [all, setAll] = useState(false);
  const data = breakdown(s, bills, kind, parent);
  return (
    <>
      <Donut data={data} label={`${name}${kind === 'expense' ? '支出' : '收入'}`} total={data.reduce((a, d) => a + d.amount, 0)} />
      {data.length === 0 && <p className="none">暂无数据</p>}
      <div className="ranks">{(all ? data : data.slice(0, 5)).map((d) => <button key={d.id} data-testid={`cat-${d.id}`} onClick={() => nav(parent ? `/stats/category?cat=${parent}&sub=${d.id}` : `/stats/category?cat=${d.id}`)}><Pic plain name={d.icon} size={30} /><span className="rk"><span><b>{d.name}</b><small>{(d.ratio * 100).toFixed(2)}%</small><strong>¥{fmt(d.amount)}<I n="right" size={11} /></strong></span><span><i><u style={{ width: `${Math.max(1, d.ratio * 100)}%` }} /></i><small>{d.count > 99 ? '99+' : d.count}笔</small></span></span></button>)}</div>
      {data.length > 5 && <button className="more-b" onClick={() => setAll(!all)}><I n={all ? 'up' : 'down'} size={11} /> {all ? '收起' : '展开全部'}</button>}
    </>
  );
};

const Rank = ({ s, bills }: { s: State; bills: Bill[] }) => {
  const [kind, setKind] = useState<Kind>('expense');
  const [all, setAll] = useState(false);
  const list = bills.filter((b) => isStat(b, kind)).sort((a, b) => net(b) - net(a));
  return (
    <section className="card flush"><div className="card-h"><h3>单笔{kind === 'expense' ? '支出' : '收入'}排行</h3><Seg cls="mini" items={KINDS} value={kind} set={setKind} /></div>
      {list.length === 0 && <p className="none">暂无数据</p>}
      <div className="top-l">{list.slice(0, all ? 30 : 5).map((b, i) => { const l = catLabel(s, b.cat, b.sub); return <button key={b.id} onClick={() => openBill(b.id)}><em>{i + 1}</em><Pic plain name={l.icon} size={28} /><span><b>{l.full}</b><small className="ell">{b.note || '无备注'}</small></span><strong>¥{fmt(net(b))}<I n="right" size={11} /></strong></button>; })}</div>
      {list.length > 5 && <button className="more-b" onClick={() => setAll(!all)}><I n={all ? 'up' : 'down'} size={11} /> {all ? '收起' : '展开全部'}</button>}</section>
  );
};

export const Stats = () => {
  const s = useStore();
  const [kind, setKind] = useState<Kind>('expense');
  const p = periodOf(s);
  const { mode, from, to } = s.stats;
  const bills = between(ledgerBills(s), p.from, p.to);
  const t = totals(bills);
  const { monthly, list } = buckets(bills, p.from, p.to, mode === 'week');
  const past = Math.max(1, list.filter((b) => b.elapsed).length);
  const setDay = async (k: 'from' | 'to') => {
    const v = await pickDate(s.stats[k]);
    if (!v) return;
    const n = { ...getState().stats, [k]: v.date };
    if (n.from > n.to) toast('开始日期不能晚于结束日期');
    else patch({ stats: n });
  };
  const line = (l: string, v: typeof t) => <tr key={l}><td>{l}</td><td className="expense">¥{fmt(v.expense)}</td><td className="income">¥{fmt(v.income)}</td><td className="balance">{yuan(v.balance)}</td></tr>;
  return (
    <Page title={<img className="logo" src={img('logo')} alt="Kapi 统计" />} right={<LedgerButton />} cls="blue" testid="stats">
      <Seg cls="period" items={[['week', '周'], ['month', '月'], ['year', '年'], ['custom', '自定义']] as const} value={mode} set={(m) => patch({ stats: { ...s.stats, mode: m } })} />
      {mode === 'custom' ? <div className="mover"><button onClick={() => setDay('from')} aria-label="开始日期">{dSlash(from)}/{from.slice(0, 4)} <I n="down" size={10} /></button>–<button onClick={() => setDay('to')} aria-label="结束日期">{dSlash(to)}/{to.slice(0, 4)} <I n="down" size={10} /></button></div> : <Mover label={p.label} />}
      {mode === 'custom' && <p className="tip"><span>月统计可以自定义起始日期哦 <button className="link" onClick={() => nav('/settings')}>点击去设置</button></span></p>}
      <section className="card stub"><div className="tri3"><span>支出<b className="expense" data-testid="stats-expense">¥{fmt(t.expense)}</b></span><span>收入<b className="income" data-testid="stats-income">¥{fmt(t.income)}</b></span><span>结余<b className="balance" data-testid="stats-balance">{yuan(t.balance)}</b></span></div>
        <div className="say-c"><p><img src={img('capy-head')} alt="" />胖咔分析了账单</p><div>{t.expense === 0 ? '这段时间还没有支出，继续保持记录的好习惯吧。' : breakdown(s, bills, 'expense')[0].ratio > 0.5 ? '不妨尝试每个月找一天体验“极简生活”，或许会发现有些东西其实不是必需的。' : '货比三家肯定不吃亏，多看看价格再决定，说不定还能发现惊喜优惠。'}<button onClick={() => nav('/ai')}><I n="spark" size={12} /> 更多消费分析，前往AI助手 →</button></div></div></section>
      <section className="card"><div className="card-h"><h3>{kind === 'expense' ? '支出' : '收入'}分类构成</h3><Seg cls="mini" items={KINDS} value={kind} set={setKind} /></div><CatRows key={kind} s={s} bills={bills} kind={kind} name={p.name} /></section>
      <Trend key={`${mode}${p.from}`} bills={bills} from={p.from} to={p.to} week={mode === 'week'} />
      <Rank s={s} bills={bills} />
      <section className="card"><h3>账单汇总</h3><table><thead><tr><th>日期</th><th>支出</th><th>收入</th><th>结余</th></tr></thead><tbody>
        {line('总计', t)}{line(monthly ? '月均' : '日均', { expense: Math.round(t.expense / past), income: Math.round(t.income / past), balance: Math.round(t.balance / past) })}
        {[...list].reverse().filter((b) => b.elapsed || b.t.expense || b.t.income).map((b) => line(monthly ? b.key.replace('-', '.') : `${Number(b.key.slice(5, 7))}.${Number(b.key.slice(8))}`, b.t))}</tbody></table></section>
    </Page>
  );
};

export const CategoryStats = ({ cat, sub }: { cat: string; sub?: string }) => {
  const s = useStore();
  const c = findCat(s, cat);
  const kind = c?.kind ?? 'expense';
  const match = (b: Bill) => b.cat === cat && isStat(b, kind) && (!sub || (sub === 'none' ? !b.sub : b.sub === sub));
  const p = periodOf(s), q = periodOf(s, -1);
  const all = ledgerBills(s);
  const bills = between(all, p.from, p.to).filter(match);
  const prev = between(all, q.from, q.to).filter(match);
  const sum = totals(bills)[kind], was = totals(prev)[kind];
  const word = kind === 'expense' ? '支出' : '收入';
  const diff = was ? Math.round((Math.abs(sum - was) / was) * 100) : null;
  const dn = bills.length - prev.length;
  const mark = (n: number) => (n === 0 ? '持平 ' : <i className={n < 0 ? 'dn' : 'upn'}>{n < 0 ? '↓' : '↑'}</i>);
  const title = !c ? '分类' : sub ? `${c.name} – ${sub === 'none' ? '其他' : catLabel(s, cat, sub).name}` : c.name;
  return (
    <Page testid="category-stats" title={<button className="title-b" onClick={async () => { const v = await choose('切换分类', s.categories.filter((x) => x.kind === kind).map((x) => ({ value: x.id, label: x.name, icon: x.icon })), cat); if (v) nav(`/stats/category?cat=${v}`); }}>{title} <I n="swap" size={13} /></button>}>
      {s.stats.mode === 'custom' ? <div className="mover"><b>{dSlash(p.from)}/{p.from.slice(0, 4)} – {dSlash(p.to)}/{p.to.slice(0, 4)}</b></div> : <Mover label={p.label} />}
      <section className="card tri3 two"><span>{word}<b className={kind} data-testid="cat-sum">¥{fmt(sum)}</b><small>和{p.prev}比 {diff === null ? '—' : <>{mark(sum - was)} {diff}%</>}</small></span><span>账单数<b data-testid="cat-count">{bills.length}</b><small>和{p.prev}比 {mark(dn)} {Math.abs(dn)}笔</small></span></section>
      {!sub && !!c?.children.length && <section className="card"><h3>{word}分类构成</h3><CatRows s={s} bills={bills} kind={kind} name={p.name} parent={cat} /></section>}
      <Trend key={`${cat}${sub}${p.from}`} only={kind} bills={bills} from={p.from} to={p.to} week={s.stats.mode === 'week'} />
      <div className="sec-h"><b>{p.label || '账单明细'}</b><small>{word}¥{fmt(sum)}</small></div>
      <BillList bills={bills.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 200)} />
      {bills.length > 200 && <p className="none">仅展示最近 200 条</p>}
    </Page>
  );
};
