import { useEffect, useRef, useState } from 'react';
import { patch, setSetting, useStore } from '../lib/store';
import { between, budgetInfo, ledgerBills, monthRange, monthStartOf, recordStats, totals } from '../lib/selectors';
import { daysInMonth, diffDays, monthCn, monthOf, TODAY } from '../lib/date';
import { fmt } from '../lib/money';
import { nav } from '../lib/router';
import { I, img, LedgerButton, open, choose, toast } from '../components/ui';
import { BillList, ImageButton, openRecord, openVoice } from '../components/bills';
import { pickMonth } from '../components/pickers';

const Drawer = ({ close }: { close: () => void }) => {
  const s = useStore();
  const st = recordStats(s);
  const m = monthOf(TODAY);
  const count = new Map<string, number>();
  s.bills.forEach((b) => monthOf(b.date) === m && count.set(b.date, (count.get(b.date) ?? 0) + 1));
  const go = (p: string) => () => nav(p);
  const Tile = ({ i, t, p }: { i: string; t: string; p: string }) => <button onClick={go(p)}><I n={i} size={20} />{t}</button>;
  return (
    <>
      <div className="mask" onClick={close} data-testid="mask" />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label="个人菜单">
        <button className="me" onClick={go('/profile')}><img src={s.profile.avatar || img('avatar')} alt="" /><b className="ell">{s.profile.name}</b><I n="right" size={14} /></button>
        <div className="card"><h4>June 2026</h4>
          <div className="heat">{Array.from({ length: daysInMonth(m) }, (_, i) => { const n = count.get(`${m}-${String(i + 1).padStart(2, '0')}`) ?? 0; const d = i + 1; return <i key={i} className={n > 5 ? 'h2' : n ? 'h1' : ''}>{d === Number(TODAY.slice(8)) ? '今' : [1, 15, 30].includes(d) ? d : ''}</i>; })}</div>
          <div className="tri"><span><b>{st.days}</b>记录天数</span><span><b>{st.total}</b>总记录</span><span><b>{st.streak}</b>连续天数</span></div></div>
        <div className="card"><h4>更多功能</h4><div className="tiles"><Tile i="chart" t="图表统计" p="/stats" /><Tile i="card" t="资产管理" p="/assets" /><Tile i="book" t="账本管理" p="/ledgers" /><Tile i="edit" t="预算管理" p="/budget" /><Tile i="bag" t="攒钱计划" p="/goals" /><Tile i="grid" t="小组件" p="/widgets" /><Tile i="cats" t="分类管理" p="/categories" /><Tile i="tag" t="标签管理" p="/tags" /></div></div>
        <div className="card"><h4>快捷记账</h4><div className="tiles"><Tile i="doc" t="导入导出" p="/io" /><Tile i="wand" t="自动记账" p="/auto" /><Tile i="clock" t="定时记账" p="/schedules" /></div></div>
        <div className="card list">{([['gear', '设置', '/settings'], ['doc', '填问卷参与共建', '/survey'], ['bag', '活动 · 提现', '/activity']] as const).map(([i, t, p]) => <button key={p} onClick={go(p)}><I n={i} />{t}<I n="right" size={13} /></button>)}</div>
      </aside>
    </>
  );
};
export const openDrawer = () => { void open<void>((close) => <Drawer close={() => close()} />); };

export const TopTabs = ({ ai, filter, onFilter }: { ai?: boolean; filter?: string; onFilter?: () => void }) => (
  <header className="top"><button className="ib" aria-label="打开菜单" onClick={openDrawer}><I n="menu" /></button>
    <button className={ai ? '' : 'on'} onClick={() => (ai ? nav('/') : onFilter?.())}>{filter ?? '记录'}{!ai && <I n="down" size={9} />}</button><button className={ai ? 'on' : ''} onClick={() => nav('/ai')}>AI助手</button>
    <span className="sp" /><button className="ib box" aria-label="搜索" onClick={() => nav('/search')}><I n="search" size={15} /></button>{!ai && <LedgerButton />}</header>
);

export const BudgetBar = ({ percent, elapsed }: { percent: number; elapsed: number }) => (
  <div className="bbar"><b style={{ left: `${Math.min(92, Math.max(8, percent * 0.8))}%` }}>{percent}%</b><i><u className={percent > 100 ? 'over' : ''} style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} /></i><s style={{ left: `${elapsed * 100}%` }} /></div>
);

const Summary = () => {
  const s = useStore();
  const b = budgetInfo(s);
  const t = totals(between(ledgerBills(s), b.from, b.to));
  const hide = s.settings.hideMoney;
  const m = (c: number) => (hide ? '****' : fmt(c));
  const flow = s.settings.homeCard === 'flow';
  const past = b.to < TODAY;
  const n = b.days.length;
  const ring = b.today
    ? { l: b.todayLeft < 0 ? '今日超支' : '今日可用', v: Math.abs(b.todayLeft), k: b.today.budget > 0 ? Math.max(0, b.todayLeft) / b.today.budget : 0 }
    : past ? { l: '日均支出', v: Math.round(b.spent / n), k: b.total ? Math.max(0, b.remaining) / b.total : 0 } : { l: '日均可用', v: Math.max(0, Math.floor(b.remaining / n)), k: 1 };
  return (
    <section className="hero" data-testid="home-summary">
      <button className="flip" onClick={() => setSetting({ homeCard: flow ? 'budget' : 'flow' })}><I n="swap" size={11} /> {flow ? '预算' : '收支'}</button>
      <div className="hero-c">
        <div className="hero-t"><button data-testid="home-month" onClick={async () => { const v = await pickMonth(s.month); if (v) patch({ month: v }); }}>{monthCn(s.month)} <I n="down" size={10} /></button><button className="link chip-w" onClick={() => nav('/stats')}>统计 <I n="right" size={9} /></button></div>
        <small className="bar-l">{flow ? '月支出' : b.remaining < 0 ? '月预算超支' : '月预算剩余'}</small>
        <div className="big"><i>¥</i><b data-testid="hero-amount">{m(flow ? t.expense : Math.abs(b.remaining))}</b><button className="ib" aria-label={hide ? '显示金额' : '隐藏金额'} onClick={() => setSetting({ hideMoney: !hide })}><I n={hide ? 'eyeoff' : 'eye'} size={15} /></button></div>
        {flow ? <div className="flow"><span><small className="bar-l">月收入</small><b data-testid="hero-income">¥{m(t.income)}</b></span><span><small className="bar-l g">月结余</small><b data-testid="hero-balance">{t.balance < 0 ? '-' : ''}¥{m(Math.abs(t.balance))}</b></span></div>
          : b.total ? <button className="hero-b" aria-label="预算管理" onClick={() => nav('/budget')}><BudgetBar percent={b.percent} elapsed={b.elapsed} /><span><small>已用¥{m(b.spent)}</small><small>¥{m(b.total)}</small></span></button>
            : <button className="link set-b" onClick={() => nav('/budget')}>还没有预算，去设置 <I n="right" size={10} /></button>}
        {!flow && b.total > 0 && <button className="ring" onClick={() => nav('/budget')} aria-label={ring.l}><svg viewBox="0 0 84 84"><circle cx="42" cy="42" r="38" /><circle cx="42" cy="42" r="38" className={b.todayLeft < 0 ? 'over v' : 'v'} strokeDasharray={`${ring.k * 238.8} 238.8`} /></svg><span><small>{ring.l}</small><b data-testid="today-left">¥{m(ring.v)}</b></span></button>}
      </div>
      <button className="asset-bar" onClick={() => nav('/assets')}><I n="card" size={15} />资产管理<span>|　看清资金流动，助力财富增值</span><i><I n="plus" size={13} /></i></button>
    </section>
  );
};

const Daily = () => {
  const s = useStore();
  const [gone, setGone] = useState(false);
  const [vote, setVote] = useState('');
  const b = budgetInfo(s);
  if (gone || !b.today || !b.total) return null;
  const m = (c: number) => (s.settings.hideMoney ? '****' : fmt(c));
  const last = ledgerBills(s).filter((x) => x.date === TODAY && x.type !== 'note').map((x) => x.time).sort().at(-1);
  return (
    <section className="daily" data-testid="daily"><img className="peek" src={img('capy-peek')} alt="" /><span className="daily-t">今日总结{last && ` (${last})`}</span><button className="ib ok" aria-label="收起今日总结" onClick={() => setGone(true)}><I n="check" size={10} /></button>
      <h3>{b.todayLeft >= 0 ? `今日预算剩余${m(b.todayLeft)}元，${b.today.spent <= b.today.budget * 0.7 ? '进度控制完美' : '记得留意余额'}` : `今日已超支${m(-b.todayLeft)}元，明天省一点吧`}</h3>
      <div className="daily-c"><span><small>预计明日可用</small><b data-testid="tomorrow">{b.tomorrow === null ? '—' : `¥${m(b.tomorrow)}`}</b><small>今日预算剩余分摊 <em>+¥{m(b.carry)}</em></small></span><span><small>今日预算使用</small><b data-testid="today-spent">¥{m(b.today.spent)}</b><small>{b.todayLeft < 0 ? '超支' : '剩余'}¥{m(Math.abs(b.todayLeft))}</small></span></div>
      <footer>{(['like', 'dislike'] as const).map((v) => <button key={v} className={`ib${vote === v ? ' voted' : ''}`} aria-label={v === 'like' ? '有帮助' : '没帮助'} aria-pressed={vote === v} onClick={() => { setVote(v); toast('感谢反馈'); }}><I n={v} size={13} /></button>)}<button className="pill w" onClick={() => nav(`/ai?q=${encodeURIComponent('查看我的今日分析总结')}`)}><I n="spark" size={12} />问问胖咔~</button></footer></section>
  );
};

export const Home = () => {
  const s = useStore();
  const page = useRef<HTMLDivElement>(null);
  const recs = useRef<HTMLElement>(null);
  const [filter, setFilter] = useState('all');
  const [more, setMore] = useState(false);
  const [up, setUp] = useState(false);
  const { from, to } = monthRange(s.month, monthStartOf(s));
  const bills = between(ledgerBills(s), from, to).filter((b) => filter === 'all' || (filter === 'note' ? b.type === 'note' : b.type !== 'note'));
  useEffect(() => { setUp((page.current?.scrollTop ?? 0) > 300); }, []);
  const names: Record<string, string> = { all: '记录', bill: '账单', note: '灵感' };
  return (
    <>
      <div className="page home" ref={page} data-testid="home" onScroll={(e) => setUp(e.currentTarget.scrollTop > 300)}>
        <TopTabs filter={names[filter]} onFilter={async () => { const v = await choose('筛选记录', [{ value: 'all', label: '全部记录' }, { value: 'bill', label: '只看账单' }, { value: 'note', label: '只看灵感' }], filter); if (v) setFilter(v); }} />
        <Summary />{s.settings.homeCard === 'budget' && <Daily />}
        <section ref={recs}><div className="sec-h sticky"><button onClick={() => nav('/list')}>记录明细 <I n="right" size={12} /></button><button className="ib box" aria-label="今日小票" onClick={() => nav('/receipt')}><I n="printer" size={16} /></button></div>
          <BillList bills={bills} empty={diffDays(TODAY, from) > 0 ? '这个月还没到呢' : '这个月还没有记录，记一笔吧'} /></section>
      </div>
      {up ? <button className="to-top" aria-label="回到顶部" onClick={() => page.current?.scrollTo({ top: 0, behavior: 'smooth' })}><I n="send" size={14} /></button>
        : <button className="pull" aria-label="展开记录明细" onClick={() => recs.current?.scrollIntoView({ behavior: 'smooth' })}><I n="up" size={16} w={2.4} /></button>}
      <div className={`dock${more ? ' more' : ''}`}><div><button className="ib rnd" aria-label="搜索账单" onClick={() => nav('/search')}><I n="search" /></button><span className="say"><button className="ib" aria-label={more ? '收起更多方式' : '更多记账方式'} onClick={() => setMore(!more)}><I n={more ? 'close' : 'plus'} /></button><button className="say-t" onClick={() => openRecord()}>点击这里记一笔</button><button className="ib" aria-label="语音记账" onClick={() => openVoice()}><I n="voice" /></button></span></div>
        {more && <div className="dock-m"><ImageButton cls="" label="相册" onImage={(x) => openRecord({ images: [x] })}><I n="image" />相册</ImageButton><ImageButton cls="" camera label="拍照" onImage={(x) => openRecord({ images: [x] })}><I n="camera" />拍照</ImageButton><button onClick={() => nav('/io')}><I n="doc" />账单导入</button></div>}</div>
    </>
  );
};
