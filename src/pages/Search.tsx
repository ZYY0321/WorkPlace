import { useState } from 'react';
import { useStore } from '../lib/store';
import { isStat, searchBills, totals } from '../lib/selectors';
import { dot, TODAY } from '../lib/date';
import { fmt, parseMoney } from '../lib/money';
import { back } from '../lib/router';
import { BillList } from '../components/bills';
import { I, open, Row, Seg, Sheet, toast } from '../components/ui';
import { pickDate } from '../components/pickers';

interface Filter { type: string; from: string; to: string; min: string; max: string }
const NONE: Filter = { type: '', from: '', to: '', min: '', max: '' };
/** 仅在内存中保留，返回搜索页时不丢失条件 */
let memo = { q: '', f: NONE };

const FilterSheet = ({ init, close }: { init: Filter; close: (v?: Filter) => void }) => {
  const [f, setF] = useState(init);
  const set = (p: Partial<Filter>) => setF({ ...f, ...p });
  const day = (k: 'from' | 'to', l: string) => <Row label={l} value={f[k] && dot(f[k])} placeholder="不限" onClick={async () => { const v = await pickDate(f[k] || TODAY); if (v) set({ [k]: v.date }); }} />;
  const submit = () => {
    const bad = [f.min, f.max].some((x) => x && parseMoney(x) === null);
    if (bad) return toast('请输入正确的金额');
    if (f.from && f.to && f.from > f.to) return toast('开始日期不能晚于结束日期');
    if (f.min && f.max && parseMoney(f.min)! > parseMoney(f.max)!) return toast('最低金额不能大于最高金额');
    close(f);
  };
  return (
    <Sheet gray title="筛选" close={close} footer={<><button className="btn ghost" onClick={() => close(NONE)}>重置</button><button className="btn" onClick={submit}>确认</button></>}>
      <Seg cls="wide" items={[['', '全部'], ['expense', '支出'], ['income', '收入'], ['transfer', '转账'], ['note', '灵感']] as const} value={f.type as ''} set={(type) => set({ type })} />
      <div className="card rows">{day('from', '开始日期')}{day('to', '结束日期')}</div>
      <div className="card rows"><Row label="最低金额"><input className="bare" inputMode="decimal" aria-label="最低金额" placeholder="不限" value={f.min} onChange={(e) => set({ min: e.target.value })} /></Row><Row label="最高金额"><input className="bare" inputMode="decimal" aria-label="最高金额" placeholder="不限" value={f.max} onChange={(e) => set({ max: e.target.value })} /></Row></div>
    </Sheet>
  );
};

export const Search = () => {
  const s = useStore();
  const [q, setQ] = useState(memo.q);
  const [f, setF] = useState(memo.f);
  memo = { q, f };
  const filtered = Object.values(f).some(Boolean);
  const on = !!q.trim() || filtered;
  const list = on ? searchBills(s, q, { type: f.type, from: f.from, to: f.to, min: f.min ? parseMoney(f.min) ?? undefined : undefined, max: f.max ? parseMoney(f.max) ?? undefined : undefined }) : [];
  const t = totals(list);
  return (
    <>
      <div className="page search" data-testid="search">
        <h2>{on ? <>搜索到<em data-testid="search-count">{list.length}</em>条结果</> : '搜索'}</h2>
        {on && <div className="sum2"><span>支出 <small>共{list.filter((b) => isStat(b, 'expense')).length}笔</small><b className="expense" data-testid="search-expense">¥{fmt(t.expense)}</b></span><span>收入 <small>共{list.filter((b) => isStat(b, 'income')).length}笔</small><b className="income">¥{fmt(t.income)}</b></span></div>}
        {on && <BillList bills={list.slice(0, 200)} empty="没有找到相关记录，换个关键词试试" />}
        {list.length > 200 && <p className="none">仅展示最近 200 条，请缩小搜索范围</p>}
      </div>
      <div className="dock find"><div><span className="say"><I n="search" /><input autoFocus aria-label="搜索历史账单" placeholder="搜索历史账单" maxLength={40} value={q} onChange={(e) => setQ(e.target.value)} />{q && <button className="ib" aria-label="清空搜索" onClick={() => setQ('')}><I n="close" size={12} /></button>}<button className={`ib${filtered ? ' voted' : ''}`} aria-label="筛选" onClick={async () => { const v = await open<Filter>((close) => <FilterSheet init={f} close={close} />); if (v) setF(v); }}><I n="filter" /></button></span><button className="ib rnd" aria-label="关闭搜索" onClick={() => { memo = { q: '', f: NONE }; back(); }}><I n="close" /></button></div></div>
    </>
  );
};
