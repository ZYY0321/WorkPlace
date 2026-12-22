import { useEffect, useState } from 'react';
import type { Kind } from '../lib/types';
import { patch, useStore } from '../lib/store';
import { ledgerBills, totals, accountBalance } from '../lib/selectors';
import { addMonths, daysInMonth, monthCn, monthOf, nowTime, TODAY, weekday } from '../lib/date';
import { evalExpr, fmt, MAX_CENTS, pressKey, yuan } from '../lib/money';
import { nav } from '../lib/router';
import { I, Pic, Seg, Sheet, choose, img, open, toast } from './ui';

/* ---------- 分类 ---------- */
export interface CatValue { kind: Kind; cat: string; sub?: string }
const CatPicker = ({ init, lock, close }: { init?: Partial<CatValue>; lock?: boolean; close: (v?: CatValue) => void }) => {
  const s = useStore();
  const [kind, setKind] = useState<Kind>(init?.kind ?? 'expense');
  const [cat, setCat] = useState(init?.cat);
  const [sub, setSub] = useState(init?.sub);
  const list = s.categories.filter((c) => c.kind === kind);
  const rows = Array.from({ length: Math.ceil(list.length / 4) }, (_, i) => list.slice(i * 4, i * 4 + 4));
  const picked = list.find((c) => c.id === cat);
  return (
    <Sheet full title="默认分类" close={close} right={<button className="link" onClick={() => nav('/categories')}>分类编辑</button>}
      footer={<button className="btn" disabled={!picked} onClick={() => picked && close({ kind, cat: picked.id, sub })}>确认</button>}>
      {!lock && <Seg cls="wide" items={[['expense', '支出'], ['income', '收入']] as const} value={kind} set={(k) => { setKind(k); setCat(undefined); setSub(undefined); }} />}
      <div className="cats">{rows.map((row, i) => (
        <div key={i}>
          <div className="cat-row">{row.map((c) => (
            <button key={c.id} className={`cat${c.id === cat ? ' on' : ''}`} aria-pressed={c.id === cat} onClick={() => { setCat(c.id); setSub(undefined); }}><Pic name={c.icon} size={52} />{c.children.length > 0 && <i className="bdg"><I n="down" size={7} w={4} /></i>}<span>{c.name}</span></button>
          ))}</div>
          {picked && row.includes(picked) && picked.children.length > 0 && <div className="subs">{picked.children.map((x) => (
            <button key={x.id} className={`cat small${x.id === sub ? ' on' : ''}`} aria-pressed={x.id === sub} onClick={() => setSub(x.id === sub ? undefined : x.id)}><Pic name={x.icon} size={42} /><span>{x.name}</span></button>
          ))}</div>}
        </div>
      ))}</div>
    </Sheet>
  );
};
export const pickCategory = (init?: Partial<CatValue>, lock = false) => open<CatValue>((close) => <CatPicker init={init} lock={lock} close={close} />);

/* ---------- 日期 ---------- */
const DatePicker = ({ date, time, title, close }: { date: string; time?: string; title: string; close: (v?: { date: string; time: string }) => void }) => {
  const [d, setD] = useState(date);
  const [m, setM] = useState(monthOf(date));
  const [t, setT] = useState(time ?? '');
  return (
    <Sheet title={title} close={close} footer={<button className="btn" onClick={() => close({ date: d, time: t || time || nowTime() })}>确定</button>}>
      <div className="dp-h"><b>{m.replace('-', '年')}月</b><button className="ib" aria-label="上个月" onClick={() => setM(addMonths(m, -1))}><I n="left" /></button><button className="ib" aria-label="下个月" onClick={() => setM(addMonths(m, 1))}><I n="right" /></button></div>
      <div className="dp">{['日', '一', '二', '三', '四', '五', '六'].map((x) => <small key={x}>周{x}</small>)}
        {Array.from({ length: weekday(`${m}-01`) }, (_, i) => <span key={i} />)}
        {Array.from({ length: daysInMonth(m) }, (_, i) => {
          const x = `${m}-${String(i + 1).padStart(2, '0')}`;
          return <button key={x} aria-label={x} aria-pressed={x === d} className={`${x === d ? 'on' : ''}${x === TODAY ? ' today' : ''}`} onClick={() => setD(x)}>{x.slice(8)}</button>;
        })}
      </div>
      {time !== undefined && <div className="dp-t"><b>时间</b><input type="time" aria-label="时间" value={t} onChange={(e) => setT(e.target.value)} /></div>}
    </Sheet>
  );
};
export const pickDate = (date: string, time?: string, title = '选择日期') => open<{ date: string; time: string }>((close) => <DatePicker {...{ date, time, title, close }} />);

const MonthPicker = ({ value, close }: { value: string; close: (v?: string) => void }) => {
  const [y, setY] = useState(Number(value.slice(0, 4)));
  return (
    <Sheet title="选择月份" close={close}>
      <div className="dp-h"><b>{y}年</b><button className="ib" aria-label="上一年" onClick={() => setY(y - 1)}><I n="left" /></button><button className="ib" aria-label="下一年" onClick={() => setY(y + 1)}><I n="right" /></button></div>
      <div className="months">{Array.from({ length: 12 }, (_, i) => {
        const m = `${y}-${String(i + 1).padStart(2, '0')}`;
        return <button key={m} aria-label={monthCn(m)} className={m === value ? 'on' : ''} onClick={() => close(m)}>{i + 1}月</button>;
      })}</div>
    </Sheet>
  );
};
export const pickMonth = (value: string) => open<string>((close) => <MonthPicker value={value} close={close} />);
export const pickMonthStart = async (value: number) => {
  const v = await choose('月统计起始日', Array.from({ length: 28 }, (_, i) => ({ value: String(i + 1), label: `每月${i + 1}日` })), String(value));
  return v ? Number(v) : undefined;
};

/* ---------- 账户 ---------- */
const AccountPicker = ({ value, none, title, close }: { value?: string; none: boolean; title: string; close: (v?: string) => void }) => {
  const s = useStore();
  return (
    <Sheet title={title} close={close}>
      {none && <button className={`acct-none${value ? '' : ' on'}`} onClick={() => close('')}><Pic name="wallet" size={40} /><span><b>不关联已有账户</b><small>仅计入账单，不计入资产</small></span></button>}
      {s.accounts.length ? <div className="opts">{s.accounts.map((a) => <button key={a.id} className={a.id === value ? 'on' : ''} onClick={() => close(a.id)}><Pic name={a.icon} size={32} /><span>{a.name}</span><small>{yuan(accountBalance(s, a))}</small></button>)}</div>
        : <div className="empty"><img src={img('capy-gold')} alt="" /><p>添加资产账户<br />轻松掌握财务情况</p></div>}
      <button className="btn mid" onClick={() => nav('/assets/add')}>+ 添加账户</button>
    </Sheet>
  );
};
/** 返回 '' 表示不关联，undefined 表示取消 */
export const pickAccount = (value?: string, none = true, title = '选择账户') => open<string>((close) => <AccountPicker {...{ value, none, title, close }} />);

/* ---------- 账本 ---------- */
export const LedgerCover = ({ name, cover, createdAt, on, tag }: { name: string; cover: string; createdAt: string; on?: boolean; tag?: string }) => (
  <span className={`cover ${cover}`}><img src={img(`cover-${cover}`)} alt="" /><b className="ell">{name}</b><small>{createdAt.replaceAll('-', '.')}</small>{tag && <u>{tag}</u>}{on && <i><I n="check" size={11} w={3} /></i>}</span>
);
const LedgerPicker = ({ value, close }: { value: string; close: (v?: string) => void }) => {
  const s = useStore();
  return <Sheet title="选择所属账本" close={close}><div className="covers">{s.ledgers.map((l) => <button key={l.id} aria-label={l.name} onClick={() => close(l.id)}><LedgerCover {...l} on={l.id === value} tag={l.id === 'main' ? '总账本' : l.shared ? '共享' : undefined} /></button>)}</div></Sheet>;
};
export const pickLedger = (value: string) => open<string>((close) => <LedgerPicker value={value} close={close} />);

const LedgerMenu = ({ close }: { close: () => void }) => {
  const s = useStore();
  return (
    <>
      <div className="mask light" onClick={close} />
      <div className="menu" role="menu" data-testid="ledger-menu">
        {s.ledgers.map((l) => (
          <div key={l.id} className="menu-i">
            <button role="menuitemradio" aria-checked={l.id === s.currentLedger} onClick={() => { patch({ currentLedger: l.id }); close(); if (l.id !== s.currentLedger) toast(`已切换到${l.name}`); }}>
              <span className="ck">{l.id === s.currentLedger && <I n="check" size={15} />}</span>📒 <span className="ell">{l.name}</span><small>{fmt(totals(ledgerBills(s, l.id).filter((b) => monthOf(b.date) === s.month)).expense)}</small>
            </button>
            <button className="ib" aria-label={`${l.name}设置`} onClick={() => nav(`/ledger?id=${l.id}`)}><I n="dots" size={15} /></button>
          </div>
        ))}
        <button className="menu-add" onClick={() => nav('/ledger')}>+ 添加账本</button>
      </div>
    </>
  );
};
export const pickLedgerMenu = () => { void open<void>((close) => <LedgerMenu close={() => close()} />); };

/* ---------- 金额键盘 ---------- */
export const Keypad = ({ expr, set, extra, onExtra, done, onDone, disabled, extraDisabled }: { expr: string; set: (e: string) => void; extra: string; onExtra: () => void; done: string; onDone: () => void; disabled?: boolean; extraDisabled?: boolean }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (/INPUT|TEXTAREA/.test(t.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^[\d.+-]$/.test(e.key)) set(pressKey(expr, e.key));
      else if (e.key === 'Backspace') set(pressKey(expr, 'del'));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  const k = (x: string, label = x) => <button key={x} aria-label={label} onClick={() => set(pressKey(expr, x))}>{x === 'del' ? <I n="del" size={20} /> : x}</button>;
  return (
    <div className="keypad" data-testid="keypad">
      {k('1')}{k('2')}{k('3')}{k('del', '退格')}{k('4')}{k('5')}{k('6')}{k('+')}{k('7')}{k('8')}{k('9')}{k('-')}
      <button className="kx" disabled={extraDisabled} onClick={onExtra}>{extra}</button>{k('0')}{k('.')}<button className="kd" disabled={disabled} onClick={onDone}>{done}</button>
    </div>
  );
};
export const exprText = (e: string) => (e ? e : '0.00');
const AmountPad = ({ title, value, chips, min, max, close }: { title: string; value: number; chips?: string[]; min: number; max: number; close: (v?: number) => void }) => {
  const [expr, setExpr] = useState(value ? fmt(value) : '');
  const [chip, setChip] = useState('');
  const v = evalExpr(expr);
  const submit = () => {
    if (v < min) toast(`金额不能小于${fmt(min)}`);
    else if (v > max) toast(`金额不能超过${fmt(max)}`);
    else close(v);
  };
  return (
    <Sheet blue title={title} close={close}>
      <div className="amt" data-testid="amount">¥ {exprText(expr)}{/[+-]/.test(expr) && <small>= {fmt(v)}</small>}</div>
      {chips && <div className="chips">{chips.map((c) => <button key={c} className={c === chip ? 'on' : ''} onClick={() => setChip(c)}>{c}</button>)}</div>}
      <Keypad expr={expr} set={setExpr} extra="清空" onExtra={() => setExpr('')} done="完成" onDone={submit} />
    </Sheet>
  );
};
export const pickAmount = (title: string, value: number, o: { chips?: string[]; min?: number; max?: number } = {}) =>
  open<number>((close) => <AmountPad title={title} value={value} chips={o.chips} min={o.min ?? 0} max={o.max ?? MAX_CENTS} close={close} />);

