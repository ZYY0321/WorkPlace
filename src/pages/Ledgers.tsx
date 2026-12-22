import { useState } from 'react';
import type { Ledger } from '../lib/types';
import { patch, removeLedger, uid, update, useStore } from '../lib/store';
import { ledgerBills, monthStartOf, statMonth, totals } from '../lib/selectors';
import { TODAY } from '../lib/date';
import { fmt } from '../lib/money';
import { back, nav } from '../lib/router';
import { choose, confirm, Empty, I, img, Page, prompt, Row, Seg, Switch, toast } from '../components/ui';
import { LedgerCover, pickMonthStart } from '../components/pickers';

export const Ledgers = () => {
  const s = useStore();
  return (
    <Page title="账本管理" testid="ledgers" right={<button className="ib" aria-label="添加账本" onClick={() => nav('/ledger')}><I n="plus" /></button>}>
      <div className="led">{s.ledgers.map((l) => { const b = ledgerBills(s, l.id); return <section className="card" key={l.id} data-testid="ledger-card"><button aria-label={`切换到${l.name}`} onClick={() => { patch({ currentLedger: l.id }); toast(`已切换到${l.name}`); }}><LedgerCover {...l} on={l.id === s.currentLedger} tag={l.id === 'main' ? '总账本' : l.shared ? '共享' : undefined} /></button><div><b className="ell">{l.name}</b><small>{b.length} 条记录</small><small>累计支出 ¥{fmt(totals(b).expense)}</small><button className="link" onClick={() => nav(`/ledger?id=${l.id}`)}>编辑</button></div></section>; })}</div>
    </Page>
  );
};

export const LedgerForm = ({ id }: { id?: string }) => {
  const s = useStore();
  const old = s.ledgers.find((l) => l.id === id);
  const [l, setL] = useState<Ledger>(old ?? { id: uid(), name: '', shared: false, cover: 'blue', includeInTotal: false, members: [s.profile.name], split: '不分摊', createdAt: TODAY });
  const set = (p: Partial<Ledger>) => setL({ ...l, ...p });
  if (id && !old) return <Page title="账本"><Empty text="该账本不存在或已删除" /></Page>;
  const main = l.id === 'main';
  const save = () => {
    const name = l.name.trim();
    if (s.ledgers.some((x) => x.id !== l.id && x.name === name)) return toast('已有同名账本');
    const next = { ...l, name };
    if (!update((x) => ({ ...x, ledgers: old ? x.ledgers.map((y) => (y.id === l.id ? next : y)) : [...x.ledgers, next], currentLedger: old ? x.currentLedger : next.id }))) return;
    if (l.monthStart !== old?.monthStart) patch({ month: statMonth(TODAY, l.monthStart ?? s.settings.monthStart) });
    toast(old ? '已保存' : `已创建并切换到${name}`);
    back();
  };
  return (
    <Page title={old ? '编辑账本' : '新建账本'} testid="ledger-form" right={old && !main && <button className="ib" aria-label="删除账本" onClick={async () => { const n = s.bills.filter((b) => b.ledgerId === l.id).length; if (await confirm(`删除「${l.name}」？`, `账本内的 ${n} 条记录会一并删除，且无法恢复。`, '删除', true)) { removeLedger(l.id); toast('已删除'); back(); } }}><I n="trash" /></button>}>
      {!old && <Seg cls="wide" items={[['p', '个人账本'], ['s', '共享账本']] as const} value={l.shared ? 's' : 'p'} set={(v) => set({ shared: v === 's', cover: v === 's' ? 'gold' : 'blue' })} />}
      <div className="card led-n"><span>账本名称&封面<input aria-label="账本名称" placeholder="请输入账本名称" maxLength={12} value={l.name} onChange={(e) => set({ name: e.target.value })} /></span><button aria-label="切换封面" className={`cv ${l.cover}`} onClick={() => set({ cover: l.cover === 'blue' ? 'gold' : 'blue' })}><img src={img(`cover-${l.cover}`)} alt="" /></button></div>
      <h4 className="sub-h">基本信息</h4>
      <div className="card rows"><Row label="账本分类" value="默认分类" onClick={() => nav('/categories')} />
        <Row label="月统计起始日" desc={main ? undefined : '此账本每月账单统计的起始日'} value={`每月${l.monthStart ?? monthStartOf(s, 'main')}号`} onClick={async () => { const v = await pickMonthStart(l.monthStart ?? s.settings.monthStart); if (v) set({ monthStart: v }); }} />
        {!main && <Row label="账单计入总账本" desc="开启后，账本内的账单会在总账本显示并统计"><Switch label="账单计入总账本" on={l.includeInTotal} set={(v) => set({ includeInTotal: v })} /></Row>}</div>
      {l.shared && <div className="card rows"><Row label="账本成员" value={l.members.join('、')} onClick={async () => { const v = await prompt('添加成员（本地模拟）', { placeholder: '请输入成员昵称', max: 10, check: (x) => (!x ? '昵称不能为空' : l.members.includes(x) ? '该成员已存在' : undefined) }); if (v) set({ members: [...l.members, v] }); }} /><Row label="默认分摊规则" value={l.split} onClick={async () => { const v = await choose('默认分摊规则', ['不分摊', '平均分摊', '按比例分摊'].map((x) => ({ value: x, label: x })), l.split); if (v) set({ split: v }); }} /></div>}
      <div className="card rows"><Row label="创建日期" value={`${l.createdAt.slice(0, 4)}年${Number(l.createdAt.slice(5, 7))}月${Number(l.createdAt.slice(8))}日`} /><Row label="创建人" value={l.members[0]} /></div>
      <button className="btn foot" disabled={!l.name.trim()} onClick={save}>确认</button>
    </Page>
  );
};
