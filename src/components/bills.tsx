import { useRef, useState } from 'react';
import type { Bill, Refund, State } from '../lib/types';
import { addBill, editBill, getState, removeBill, useStore } from '../lib/store';
import { catLabel, groupByDay, ledgerOf, net, totals } from '../lib/selectors';
import { dot, md, nowTime, TODAY, weekName } from '../lib/date';
import { evalExpr, fmt, MAX_CENTS } from '../lib/money';
import { parseText } from '../lib/assistant';
import { I, Pic, Row, Sheet, Switch, choose, confirm, open, prompt, toast } from './ui';
import { exprText, Keypad, pickAccount, pickAmount, pickCategory, pickDate, pickLedger } from './pickers';

const acctName = (s: State, id?: string) => s.accounts.find((a) => a.id === id)?.name;

/* ---------- 账单列表 ---------- */
export const BillRow = ({ b }: { b: Bill }) => {
  const s = useStore();
  const [fold, setFold] = useState(false);
  const l = catLabel(s, b.cat, b.sub);
  const isNote = b.type === 'note';
  const title = isNote ? b.title || '灵感' : b.type === 'transfer' ? '转账' : l.name;
  const desc = b.type === 'transfer' ? `${acctName(s, b.accountId) ?? '无账户'} → ${acctName(s, b.toAccountId) ?? '无账户'}${b.note ? ` ${b.note}` : ''}` : b.note;
  return (
    <div className="bill" data-testid="bill" data-id={b.id}>
      <button className="bill-m" onClick={() => openBill(b.id)}>
        <Pic name={isNote ? 'note' : b.type === 'transfer' ? '🔁' : l.icon} size={34} />
        <span className="bill-t"><b>{title}</b><small className="ell">{b.time}{desc && ` | ${desc}`}</small>{(b.refund || b.reimburse || b.noStat || b.noBudget) && <small className="flags">{b.refund && <i>已退 {fmt(b.refund.amount)}</i>}{b.reimburse && <i>待报销</i>}{b.noStat && <i>不计收支</i>}{b.noBudget && <i>不计预算</i>}</small>}</span>
        {!isNote && <strong className={b.type}>{b.type === 'expense' ? '- ' : b.type === 'income' ? '+ ' : ''}¥{fmt(net(b))}</strong>}
      </button>
      {b.promo && s.settings.showPromo && <div className="promo"><p><b>胖咔：</b>{fold ? '有一条优惠推荐' : b.promo.text}</p>
        {!fold && <div className="promo-c"><span className="promo-i"><u>{b.promo.off}</u>{b.promo.emoji}</span><span><b className="ell">{b.promo.title}</b><em>¥ {b.promo.price}</em> <s>¥{b.promo.old}</s></span><button onClick={() => toast('演示环境：优惠券已模拟领取')}>返{b.promo.back}元 | 领取</button></div>}
        <button className="promo-f" onClick={() => setFold(!fold)}>{fold ? '展开' : '收起'} <I n={fold ? 'down' : 'up'} size={10} /></button></div>}
    </div>
  );
};
export const DayCard = ({ date, bills }: { date: string; bills: Bill[] }) => {
  const t = totals(bills);
  return (
    <section className="card day" data-testid={`day-${date}`}>
      <header><span><b>{date === TODAY && '今天 '}{md(date)}</b> ({weekName(date)})</span><small>支 {fmt(t.expense)} | 收 {fmt(t.income)}</small></header>
      {bills.map((b) => <BillRow key={b.id} b={b} />)}
    </section>
  );
};
export const BillList = ({ bills, empty = '暂无记录' }: { bills: Bill[]; empty?: string }) =>
  bills.length ? <>{groupByDay(bills).map(([d, list]) => <DayCard key={d} date={d} bills={list} />)}</> : <p className="none">{empty}</p>;

/* ---------- 图片附件 ---------- */
/** 压缩到 480px 内再保存，避免撑满 localStorage */
export const readImage = (file: File) => new Promise<string>((resolve, reject) => {
  const url = URL.createObjectURL(file);
  const im = new Image();
  im.onload = () => {
    const k = Math.min(1, 480 / Math.max(im.width, im.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, im.width * k);
    c.height = Math.max(1, im.height * k);
    c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url);
    resolve(c.toDataURL('image/jpeg', 0.7));
  };
  im.onerror = () => { URL.revokeObjectURL(url); reject(new Error('bad image')); };
  im.src = url;
});
export const ImageButton = ({ onImage, children, label, camera, cls }: { onImage: (src: string) => void; children: React.ReactNode; label: string; camera?: boolean; cls?: string }) => {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <button className={cls ?? 'ib'} aria-label={label} onClick={() => ref.current?.click()}>{children}</button>
      <input ref={ref} type="file" hidden accept="image/*" capture={camera ? 'environment' : undefined} onChange={async (e) => {
        const f = e.target.files?.[0];
        e.target.value = '';
        if (f) await readImage(f).then(onImage, () => toast('无法读取该图片'));
      }} />
    </>
  );
};
const Thumbs = ({ images, set }: { images: string[]; set: (v: string[]) => void }) => <>{images.map((src, i) => <span className="thumb" key={i}><img src={src} alt={`附件${i + 1}`} /><button aria-label="删除图片" onClick={() => set(images.filter((_, j) => j !== i))}><I n="close" size={9} w={3} /></button></span>)}</>;

const pickTags = (init: string[]) => open<string[]>((close) => <TagPicker init={init} close={close} />);
const TagPicker = ({ init, close }: { init: string[]; close: (v?: string[]) => void }) => {
  const s = useStore();
  const [v, setV] = useState(init);
  const [t, setT] = useState('');
  const all = [...new Set([...s.tags, ...v])];
  const add = () => { const x = t.trim(); if (x) { setV([...new Set([...v, x])]); setT(''); } };
  return (
    <Sheet title="选择标签" close={close} footer={<button className="btn" onClick={() => close(v)}>确认</button>}>
      <div className="chips wrap">{all.map((x) => <button key={x} aria-pressed={v.includes(x)} className={v.includes(x) ? 'on' : ''} onClick={() => setV(v.includes(x) ? v.filter((y) => y !== x) : [...v, x])}>#{x}</button>)}</div>
      <div className="input-w"><input className="input" aria-label="新标签" placeholder="输入新标签" maxLength={10} value={t} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} /><button className="link" onClick={add}>添加</button></div>
    </Sheet>
  );
};

/* ---------- 退款 ---------- */
const RefundSheet = ({ b, close }: { b: Bill; close: (v?: Refund | null) => void }) => {
  const s = useStore();
  const [r, setR] = useState<Refund>(b.refund ?? { amount: b.amount, accountId: b.accountId, date: TODAY, time: nowTime(), note: '' });
  return (
    <Sheet gray title="退款详情" close={close} footer={<>{b.refund && <button className="btn ghost" onClick={() => close(null)}>撤销退款</button>}<button className="btn" onClick={() => close(r)}>确认</button></>}>
      <div className="card rows">
        <Row label="退款金额" value={`¥${fmt(r.amount)}`} onClick={async () => { const v = await pickAmount('退款金额', r.amount, { min: 1, max: b.amount }); if (v !== undefined) setR({ ...r, amount: v }); }} />
        <Row label="退款账户" value={acctName(s, r.accountId)} placeholder="请选择退款账户" onClick={async () => { const v = await pickAccount(r.accountId); if (v !== undefined) setR({ ...r, accountId: v || undefined }); }} />
        <Row label="退款时间" value={`${dot(r.date)} ${r.time}`} onClick={async () => { const v = await pickDate(r.date, r.time); if (v) setR({ ...r, ...v }); }} />
        <Row label="备注" value={r.note} placeholder="请输入退款备注" onClick={async () => { const v = await prompt('退款备注', { value: r.note }); if (v !== undefined) setR({ ...r, note: v }); }} />
      </div>
    </Sheet>
  );
};

/* ---------- 账单详情 ---------- */
const BillDetail = ({ id, close }: { id: string; close: () => void }) => {
  const s = useStore();
  const b = s.bills.find((x) => x.id === id);
  if (!b) return null;
  const set = (p: Partial<Bill>) => editBill(id, p);
  const l = catLabel(s, b.cat, b.sub);
  const flow = b.type === 'expense' || b.type === 'income';
  const del = async () => {
    if (await confirm('删除这条记录？', '删除后预算、统计与资产会同步更新，且无法恢复。', '删除', true)) { close(); if (removeBill(id)) toast('已删除'); }
  };
  const editAmount = async () => {
    const v = await pickAmount(b.type === 'income' ? '收入金额' : '实付金额', b.amount, { min: Math.max(1, b.refund?.amount ?? 0) });
    if (v !== undefined) set({ amount: v });
  };
  return (
    <Sheet full gray title={b.type === 'note' ? '笔记详情' : '账单详情'} close={close} right={<button className="ib" aria-label="删除账单" onClick={del}><I n="trash" /></button>}>
      <div data-testid="bill-detail">
        {b.type === 'note' && <div className="card rows"><Row label="标题" value={b.title} onClick={async () => { const v = await prompt('笔记标题', { value: b.title, check: (x) => (x ? undefined : '标题不能为空') }); if (v) set({ title: v }); }} /></div>}
        {b.type !== 'note' && <div className="card rows">
          <Row label={b.type === 'expense' ? '实付金额' : '金额'} value={<b className={b.type}>{b.type === 'expense' ? '– ' : ''}¥{fmt(b.amount)}</b>} onClick={editAmount} />
          {flow && <Row label="分类" value={<><Pic plain name={l.icon} size={22} />{l.full}</>} onClick={async () => {
            const v = await pickCategory({ kind: b.type as 'expense' | 'income', cat: b.cat, sub: b.sub });
            if (v) set({ type: v.kind, cat: v.cat, sub: v.sub, ...(v.kind === 'income' ? { refund: undefined, reimburse: false, discount: 0 } : {}) });
          }} />}
        </div>}
        <div className="card rows">
          <Row label="所属账本" value={`📒 ${ledgerOf(s, b.ledgerId).name}`} onClick={async () => { const v = await pickLedger(b.ledgerId); if (v) set({ ledgerId: v }); }} />
          <Row label="账单时间" value={`${dot(b.date)} ${b.time}`} onClick={async () => { const v = await pickDate(b.date, b.time); if (v) set(v); }} />
        </div>
        {b.type !== 'note' && <div className="card rows">
          <Row label={b.type === 'transfer' ? '扣款账户' : b.type === 'income' ? '收款账户' : '付款账户'} value={acctName(s, b.accountId)} onClick={async () => {
            const v = await pickAccount(b.accountId, b.type !== 'transfer');
            if (v !== undefined) { if (v && v === b.toAccountId) toast('扣款与入款账户不能相同'); else set({ accountId: v || undefined }); }
          }} />
          {b.type === 'transfer' && <Row label="入款账户" value={acctName(s, b.toAccountId)} onClick={async () => { const v = await pickAccount(b.toAccountId, false); if (v) { if (v === b.accountId) toast('扣款与入款账户不能相同'); else set({ toAccountId: v }); } }} />}
          {b.type === 'expense' && <Row label="优惠金额" value={b.discount ? `¥${fmt(b.discount)}` : '无'} onClick={async () => { const v = await pickAmount('优惠', b.discount, { chips: ['平台优惠', '银行优惠', '商家优惠', '积分抵扣'] }); if (v !== undefined) set({ discount: v }); }} />}
        </div>}
        {b.type === 'expense' && <><div className="card rows"><Row label="退款" value={b.refund ? `¥${fmt(b.refund.amount)}` : '无'} onClick={async () => {
          const v = await open<Refund | null>((c) => <RefundSheet b={b} close={c} />);
          if (v !== undefined) set({ refund: v ?? undefined });
        }} /></div>
        <div className="card rows"><Row label="是否报销"><Switch label="是否报销" on={b.reimburse} set={(v) => set({ reimburse: v })} /></Row></div></>}
        {flow && <div className="card rows"><Row label="不计收支"><Switch label="不计收支" on={b.noStat} set={(v) => set({ noStat: v })} /></Row>{b.type === 'expense' && <Row label="不计预算"><Switch label="不计预算" on={b.noBudget} set={(v) => set({ noBudget: v })} /></Row>}</div>}
        <div className="card rows">
          {flow && <Row label="交易方" value={b.payee} placeholder="添加" onClick={async () => { const v = await prompt('交易方', { value: b.payee, placeholder: '搜索或输入交易方', suggest: [...new Set(getState().bills.map((x) => x.payee).filter(Boolean))] }); if (v !== undefined) set({ payee: v }); }} />}
          <Row label="标签" value={b.tags.map((t) => `#${t}`).join(' ')} placeholder="添加" onClick={async () => { const v = await pickTags(b.tags); if (v) set({ tags: v }); }} />
        </div>
        <div className="card memo"><small>备注</small><button aria-label="编辑备注" onClick={async () => { const v = await prompt('备注', { value: b.note, multiline: true, placeholder: '点击填写备注信息' }); if (v !== undefined) set({ note: v }); }}>{b.note || <em>点击填写备注信息</em>}</button>
          <div className="thumbs"><Thumbs images={b.images} set={(images) => set({ images })} />{b.images.length < 4 && <ImageButton cls="thumb add" label="添加图片" onImage={(x) => set({ images: [...b.images, x] })}><I n="plus" /></ImageButton>}</div></div>
      </div>
    </Sheet>
  );
};
export const openBill = (id: string) => { void open<void>((close) => <BillDetail id={id} close={() => close()} />); };

/* ---------- 记一笔 ---------- */
type Tab = 'manual' | 'ai';
interface RecordOpts { tab?: Tab; date?: string; text?: string; images?: string[] }
const RecordSheet = ({ o, close }: { o: RecordOpts; close: () => void }) => {
  const s = useStore();
  const [tab, setTab] = useState<Tab>(o.tab ?? 'manual');
  const blank = (type: 'expense' | 'income' | 'transfer' = 'expense') => ({
    type, cat: undefined as string | undefined, sub: undefined as string | undefined, date: o.date ?? TODAY, time: nowTime(), ledgerId: getState().currentLedger,
    accountId: getState().accounts.find((a) => a.isDefault)?.id, toAccountId: undefined as string | undefined, discount: 0, reimburse: false, noStat: false, noBudget: false, tags: [] as string[], note: '', images: o.images ?? [],
  });
  const [d, setD] = useState(blank);
  const [expr, setExpr] = useState('');
  const [text, setText] = useState(o.text ?? '');
  const [pics, setPics] = useState(o.images ?? []);
  const amount = evalExpr(expr);
  const set = (p: Partial<typeof d>) => setD((x) => ({ ...x, ...p }));
  const kindCats = s.categories.filter((c) => c.kind === d.type);
  const top = kindCats.slice(0, 5);
  const chosen = kindCats.find((c) => c.id === d.cat);
  if (chosen && !top.includes(chosen)) top[4] = chosen;

  const save = (again: boolean) => {
    if (amount <= 0) return toast('请输入大于 0 的金额');
    if (amount > MAX_CENTS) return toast('金额过大');
    if (d.type !== 'transfer' && !d.cat) return toast('请选择分类');
    if (d.type === 'transfer' && (!d.accountId || !d.toAccountId)) return toast('请选择扣款和入款账户');
    if (d.type === 'transfer' && d.accountId === d.toAccountId) return toast('扣款与入款账户不能相同');
    if (!addBill({ ...d, amount, note: d.note.trim() })) return;
    toast('已记一笔');
    if (!again) return close();
    setExpr('');
    set({ note: '', images: [], discount: 0, reimburse: false, noStat: false, noBudget: false, tags: [], time: nowTime() });
  };
  const saveText = () => {
    const p = parseText(getState(), text);
    if (addBill({ ...p, date: o.date && p.date === TODAY ? o.date : p.date, images: pics })) { close(); toast(p.type === 'note' ? '已记录灵感' : '已记一笔'); }
  };
  const chip = (icon: string, label: string, on: boolean, click: () => void) => <button className={on ? 'on' : ''} onClick={click}><I n={icon} size={13} />{label}</button>;
  const ready = amount > 0 && (d.type === 'transfer' ? !!d.accountId && !!d.toAccountId : !!d.cat);
  return (
    <>
      <div className="mask" onClick={close} data-testid="mask" />
      <div className="sheet record" role="dialog" aria-modal="true" aria-label="记一笔">
        <div className="rec-tabs" role="tablist"><button role="tab" aria-selected={tab === 'manual'} onClick={() => setTab('manual')}>手动记账</button><button role="tab" aria-selected={tab === 'ai'} onClick={() => setTab('ai')}>AI记录</button></div>
        {tab === 'ai' ? <div className="ai-rec">
          <textarea autoFocus aria-label="AI记录内容" maxLength={200} placeholder="用一句话，记录账目、心情、笔记或待办" value={text} onChange={(e) => setText(e.target.value)} />
          <div className="thumbs"><Thumbs images={pics} set={setPics} /></div>
          <div className="ai-bar"><ImageButton label="选择图片" onImage={(x) => setPics([...pics, x])}><I n="image" size={20} /></ImageButton><ImageButton camera label="拍照" onImage={(x) => setPics([...pics, x])}><I n="camera" size={20} /></ImageButton><button className="ib" aria-label="语音记账" onClick={() => openVoice((t) => setText(t))}><I n="voice" size={20} /></button><button className="send" aria-label="发送" disabled={!text.trim()} onClick={saveText}><I n="send" /></button></div>
        </div> : <>
          <div className="rec-type">{([['expense', '支出'], ['income', '收入'], ['transfer', '转账']] as const).map(([k, l]) => <button key={k} aria-pressed={d.type === k} className={d.type === k ? 'on' : ''} onClick={() => set({ type: k, cat: undefined, sub: undefined, discount: 0, reimburse: false, noBudget: false, noStat: false })}>{l}</button>)}
            {d.type !== 'transfer' && <button className="link" onClick={async () => { const v = await pickCategory({ kind: d.type as 'expense' | 'income', cat: d.cat, sub: d.sub }); if (v) set({ type: v.kind, cat: v.cat, sub: v.sub }); }}>更多分类 <I n="up" size={11} /></button>}</div>
          {d.type === 'transfer' ? <div className="xfer">
            <button onClick={async () => { const v = await pickAccount(d.accountId, false, '扣款账户'); if (v) set({ accountId: v }); }}><I n="wallet" size={14} />{acctName(s, d.accountId) ?? '扣款账户'}</button><button className="ib" aria-label="交换账户" onClick={() => set({ accountId: d.toAccountId, toAccountId: d.accountId })}><I n="swap" size={15} /></button>
            <button onClick={async () => { const v = await pickAccount(d.toAccountId, false, '入款账户'); if (v) set({ toAccountId: v }); }}><I n="wallet" size={14} />{acctName(s, d.toAccountId) ?? '入款账户'}</button>
          </div> : <><div className="cat-row five">{top.map((c) => <button key={c.id} className={`cat${c.id === d.cat ? ' on' : ''}`} aria-pressed={c.id === d.cat} onClick={() => set({ cat: c.id, sub: undefined })}><Pic name={c.icon} size={48} />{c.children.length > 0 && <i className="bdg"><I n="down" size={7} w={4} /></i>}<span className="ell">{c.id === d.cat ? catLabel(s, d.cat, d.sub).full : c.name}</span></button>)}</div>
            {!!chosen?.children.length && <div className="chips subs-line">{chosen.children.map((x) => <button key={x.id} aria-pressed={x.id === d.sub} className={x.id === d.sub ? 'on' : ''} onClick={() => set({ sub: x.id === d.sub ? undefined : x.id })}>{x.name}</button>)}</div>}</>}
          <div className="rec-pad">
            <div className="chips">
              {chip('cal', md(d.date), false, async () => { const v = await pickDate(d.date, d.time); if (v) set(v); })}
              {d.type !== 'transfer' && <>
                {chip('book', ledgerOf(s, d.ledgerId).name, false, async () => { const v = await pickLedger(d.ledgerId); if (v) set({ ledgerId: v }); })}
                {chip('wallet', acctName(s, d.accountId) ?? '无账户', !!d.accountId, async () => { const v = await pickAccount(d.accountId); if (v !== undefined) set({ accountId: v || undefined }); })}
                {d.type === 'expense' && chip('ticket', d.discount ? `优惠${fmt(d.discount)}` : '优惠', !!d.discount, async () => { const v = await pickAmount('优惠', d.discount, { chips: ['平台优惠', '银行优惠', '商家优惠', '积分抵扣'] }); if (v !== undefined) set({ discount: v }); })}
                {d.type === 'expense' && chip('doc', '待报销', d.reimburse, () => set({ reimburse: !d.reimburse }))}
                {chip('chart', '不计收支', d.noStat, () => set({ noStat: !d.noStat }))}
                {d.type === 'expense' && chip('edit', '不计预算', d.noBudget, () => set({ noBudget: !d.noBudget }))}
              </>}
              {chip('tag', d.tags.length ? d.tags.map((t) => `#${t}`).join(' ') : '标签', !!d.tags.length, async () => { const v = await pickTags(d.tags); if (v) set({ tags: v }); })}
            </div>
            <div className="amt-card"><div className="amt" data-testid="amount">¥ {exprText(expr)}{/[+-]/.test(expr) && <small>= {fmt(amount)}</small>}</div>
              <div className="amt-n"><input aria-label="备注" placeholder="点击填写备注信息" maxLength={100} value={d.note} onChange={(e) => set({ note: e.target.value })} /><Thumbs images={d.images} set={(images) => set({ images })} />{d.images.length < 2 && <><ImageButton label="选择图片" onImage={(x) => set({ images: [...d.images, x] })}><I n="image" /></ImageButton><ImageButton camera label="拍照" onImage={(x) => set({ images: [...d.images, x] })}><I n="camera" /></ImageButton></>}</div></div>
            <Keypad expr={expr} set={setExpr} extra="再记" extraDisabled={!ready} onExtra={() => save(true)} done="完成" disabled={!ready} onDone={() => save(false)} />
          </div>
        </>}
      </div>
    </>
  );
};
export const openRecord = (o: RecordOpts = {}) => { void open<void>((close) => <RecordSheet o={o} close={() => close()} />); };

/** 语音识别依赖外部服务，这里用示例语句模拟识别结果 */
export const openVoice = async (use: (t: string) => void = (t) => openRecord({ tab: 'ai', text: t })) => {
  const v = await choose('语音记账（本地模拟）', ['午饭吃牛肉面花了28元', '打车回家35.5元', '昨天买水果19.9元', '收到工资8000元', '记得周末去看展'].map((x) => ({ value: x, label: `“${x}”`, icon: '🎙️' })));
  if (v) use(v);
};
