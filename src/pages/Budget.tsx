import { useRef, useState } from 'react';
import { getState, patch, setBudget, setSetting, useStore } from '../lib/store';
import { budgetInfo, budgetOf, catLabel } from '../lib/selectors';
import { md, monthCn, monthOf, TODAY, weekday } from '../lib/date';
import { fmt, parseMoney } from '../lib/money';
import { nav } from '../lib/router';
import { confirm, I, LedgerButton, open, Page, Pic, prompt, Sheet, toast } from '../components/ui';
import { pickCategory, pickMonth } from '../components/pickers';
import { BudgetBar } from './Home';

const money = (min = 1) => (v: string) => { const c = parseMoney(v); return c === null || c < min ? '请输入正确的金额' : undefined; };

const CatBudget = ({ edit, close }: { edit?: string; close: () => void }) => {
  const s = useStore();
  const [cat, setCat] = useState(edit);
  const { total, cats } = budgetOf(s);
  const [v, setV] = useState(edit ? fmt(cats[edit] ?? 0) : '');
  const free = total - Object.entries(cats).reduce((a, [k, x]) => a + (k === cat ? 0 : x), 0);
  const c = parseMoney(v);
  const l = cat ? catLabel(s, cat) : null;
  const save = (next: Record<string, number>) => { if (setBudget(s.currentLedger, { cats: next })) close(); };
  return (
    <Sheet title={edit ? '编辑分类预算' : '添加分类预算'} close={close} footer={<>{edit && <button className="btn ghost" onClick={() => { const { [edit]: _d, ...rest } = cats; save(rest); }}>删除</button>}<button className="btn" disabled={!cat || !c} onClick={() => { if (c! > free) toast('超过未分配预算'); else save({ ...cats, [cat!]: c! }); }}>确认</button></>}>
      <button className="pick-c" disabled={!!edit} onClick={async () => { const x = await pickCategory({ kind: 'expense', cat }, true); if (x) { setCat(x.cat); if (cats[x.cat]) setV(fmt(cats[x.cat])); } }}>{l ? <Pic name={l.icon} size={46} /> : <i />}<span>{l?.name ?? '请选择分类'}</span>{!edit && <I n="down" size={11} />}</button>
      <div className="input-w"><input className="input" aria-label="预算金额" inputMode="decimal" placeholder="请输入预算金额" value={v} onChange={(e) => setV(e.target.value)} /></div>
      <p className="hint">未分配预算 ¥{fmt(Math.max(0, free))}</p>
    </Sheet>
  );
};

export const BudgetPage = () => {
  const s = useStore();
  const b = budgetInfo(s);
  const hide = s.settings.hideMoney;
  const m = (c: number) => (hide ? '****' : fmt(c));
  const hold = useRef(0);
  const held = useRef(false);
  const ledger = s.currentLedger;
  const editTotal = async () => {
    const assigned = Object.values(b.cats).reduce((a, x) => a + x, 0);
    const v = await prompt('月预算', { value: b.total ? fmt(b.total) : '', numeric: true, placeholder: '请输入月预算金额', hint: assigned ? `已分配给分类 ¥${fmt(assigned)}` : '每个月沿用同一预算，可随时修改', check: (x) => money(0)(x) ?? (parseMoney(x)! < assigned ? '不能小于已分配的分类预算' : undefined) });
    if (v !== undefined && setBudget(ledger, { total: parseMoney(v)! })) toast('预算已更新');
  };
  const editDay = async (date: string) => {
    if (date < TODAY) return toast('过去日期的日预算不可修改');
    if (!b.total) return toast('请先设置月预算');
    const d = b.days.find((x) => x.date === date)!;
    const others = b.days.filter((x) => x.date > TODAY && x.date !== date && x.edited).reduce((a, x) => a + x.budget, 0);
    const max = Math.max(0, b.remaining + (date === TODAY ? d.spent : 0) - others);
    const v = await prompt(`编辑日预算`, { value: fmt(d.budget), numeric: true, hint: `本月剩余可分配预算 ¥${fmt(max)}`, check: (x) => money(0)(x) ?? (parseMoney(x)! > max ? '超过本月剩余可分配预算' : undefined) });
    if (v !== undefined) setBudget(ledger, { days: { ...budgetOf(getState()).days, [date]: parseMoney(v)! } });
  };
  const view = async (date: string) => {
    const d = b.days.find((x) => x.date === date)!;
    const act = await open<string>((close) => <Sheet title={`${md(date)}日预算`} close={close} footer={<>{d.edited && date >= TODAY && <button className="btn ghost" onClick={() => close('reset')}>恢复自动</button>}{date >= TODAY ? <button className="btn" onClick={() => close('edit')}>编辑日预算</button> : <button className="btn" onClick={() => close('list')}>查看账单</button>}</>}><div className="tri3"><span>日预算<b>¥{fmt(d.budget)}</b></span><span>已支出<b className="expense">¥{fmt(d.spent)}</b></span><span>{d.budget < d.spent ? '超支' : '剩余'}<b>¥{fmt(Math.abs(d.budget - d.spent))}</b></span></div></Sheet>);
    if (act === 'edit') await editDay(date);
    if (act === 'list') { patch({ month: monthOf(date) }); nav('/list'); }
    if (act === 'reset') { const { [date]: _d, ...days } = budgetOf(getState()).days; setBudget(ledger, { days }); }
  };
  const catSheet = (edit?: string) => { if (!b.total) toast('请先设置月预算'); else void open<void>((close) => <CatBudget edit={edit} close={() => close()} />); };
  const pressEnd = () => window.clearTimeout(hold.current);
  const entries = Object.entries(b.cats);
  return (
    <Page title="预算管理" right={<LedgerButton />} testid="budget">
      <section className="bud"><button className="bud-m" onClick={async () => { const v = await pickMonth(s.month); if (v) patch({ month: v }); }}>{monthCn(s.month)} <I n="down" size={10} /></button>
        <small className="bar-l">{b.remaining < 0 ? '月预算超支' : '月预算剩余'}</small>
        <div className="big"><i>¥</i><b data-testid="budget-left">{m(Math.abs(b.remaining))}</b><button className="ib" aria-label={hide ? '显示金额' : '隐藏金额'} onClick={() => setSetting({ hideMoney: !hide })}><I n={hide ? 'eyeoff' : 'eye'} size={15} /></button></div>
        <BudgetBar percent={b.percent} elapsed={b.elapsed} />
        <div className="bud-n"><small>已用 ¥<span data-testid="budget-spent">{m(b.spent)}</span></small><button aria-label="编辑月预算" onClick={editTotal}>¥<span data-testid="budget-total">{m(b.total)}</span> <I n="edit" size={11} /></button></div>
        <div className="bud-c">{entries.length === 0 ? <button onClick={() => catSheet()}>暂未设置分类预算<span className="link">点击添加 <I n="right" size={10} /></span></button> : <>
          {entries.map(([id, x]) => { const l = catLabel(s, id), sp = b.catSpent(id); return <button key={id} data-testid={`cat-budget-${id}`} onClick={() => catSheet(id)}><Pic name={l.icon} size={28} /><span className="rk"><span><b>{l.name}</b><small>{sp > x ? '超支' : '剩余'} ¥{m(Math.abs(x - sp))}</small></span><i><u className={sp > x ? 'over' : ''} style={{ width: `${Math.min(100, (sp / x) * 100)}%` }} /></i><small>已用 ¥{m(sp)} / ¥{m(x)}</small></span></button>; })}
          <button onClick={() => catSheet()}>继续添加分类预算<span className="link">点击添加 <I n="right" size={10} /></span></button></>}</div></section>
      <div className="sec-h"><b>动态日预算</b><small>点按查看，长按编辑</small></div>
      <div className="cal bc">{[...'一二三四五六日'].map((x) => <small key={x}>{x}</small>)}{Array.from({ length: (weekday(b.from) + 6) % 7 }, (_, i) => <span key={i} />)}
        {b.days.map((d) => <button key={d.date} data-testid={`day-budget-${d.date}`} aria-label={`${md(d.date)}日预算`} className={`${d.date === TODAY ? 'now' : d.date < TODAY ? 'past' : ''}${d.edited ? ' ed' : ''}`} onContextMenu={(e) => e.preventDefault()}
          onPointerDown={() => { held.current = false; hold.current = window.setTimeout(() => { held.current = true; void editDay(d.date); }, 550); }} onPointerUp={pressEnd} onPointerLeave={pressEnd} onPointerCancel={pressEnd} onClick={() => { if (!held.current) void view(d.date); held.current = false; }}>
          <b>{d.date === TODAY ? '今' : Number(d.date.slice(8))}</b>{(d.date <= TODAY || d.spent > 0) && <u>-{m(d.spent)}</u>}{d.date >= TODAY && <s>{m(d.budget)}</s>}</button>)}</div>
      {b.days.some((d) => d.edited) && <button className="more-b" onClick={async () => { if (await confirm('全部恢复为自动日预算？')) setBudget(ledger, { days: {} }); }}>全部恢复自动计算</button>}
    </Page>
  );
};
