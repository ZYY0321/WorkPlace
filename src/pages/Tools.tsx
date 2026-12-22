import { useRef, useState } from 'react';
import type { Freq, Kind, Schedule } from '../lib/types';
import { getState, patch, runSchedules, setSetting, uid, update, useStore } from '../lib/store';
import { budgetInfo, catLabel, ledgerBills, ledgerOf } from '../lib/selectors';
import { dot, TODAY } from '../lib/date';
import { fmt, parseMoney } from '../lib/money';
import { fromCsv, toCsv } from '../lib/csv';
import { choose, confirm, Empty, I, open, Page, prompt, Row, Sheet, Switch, toast } from '../components/ui';
import { pickAmount, pickCategory, pickDate } from '../components/pickers';

export const Tags = () => {
  const s = useStore();
  const check = (v: string) => (!v ? '标签不能为空' : getState().tags.includes(v) ? '标签已存在' : undefined);
  const all = [...new Set([...s.tags, ...s.bills.flatMap((b) => b.tags)])];
  return (
    <Page title="标签管理" testid="tags" right={<button className="ib" aria-label="添加标签" onClick={async () => { const v = await prompt('添加标签', { max: 10, check }); if (v) patch({ tags: [...getState().tags, v] }); }}><I n="plus" /></button>}>
      <div className="card rows">{all.map((t) => <Row key={t} label={`#${t}`}><small>{s.bills.filter((b) => b.tags.includes(t)).length}笔</small>
        <button className="link" onClick={async () => { const v = await prompt('重命名标签', { value: t, max: 10, check: (x) => (x === t ? undefined : check(x)) }); if (v && v !== t) update((x) => ({ ...x, tags: [...new Set(x.tags.map((y) => (y === t ? v : y)))], bills: x.bills.map((b) => (b.tags.includes(t) ? { ...b, tags: b.tags.map((y) => (y === t ? v : y)) } : b)) })); }}>重命名</button>
        <button className="link red" aria-label={`删除标签${t}`} onClick={async () => { if (await confirm(`删除标签「${t}」？`, '账单会保留。', '删除', true)) update((x) => ({ ...x, tags: x.tags.filter((y) => y !== t), bills: x.bills.map((b) => (b.tags.includes(t) ? { ...b, tags: b.tags.filter((y) => y !== t) } : b)) })); }}>删除</button></Row>)}{!all.length && <p className="none">还没有标签</p>}</div>
    </Page>
  );
};

export const Goals = () => {
  const s = useStore();
  const add = async () => {
    const name = await prompt('攒钱目标', { placeholder: '例如：去海边旅行', max: 12, check: (v) => (v ? undefined : '名称不能为空') });
    if (!name) return;
    const target = await pickAmount('目标金额', 0, { min: 1 });
    if (target) update((x) => ({ ...x, goals: [...x.goals, { id: uid(), name, target, saved: 0 }] }));
  };
  const change = async (id: string, sign: 1 | -1, saved: number) => { const v = await pickAmount(sign > 0 ? '存入' : '取出', 0, { min: 1, ...(sign < 0 ? { max: saved } : {}) }); if (v) update((x) => ({ ...x, goals: x.goals.map((g) => (g.id === id ? { ...g, saved: g.saved + sign * v } : g)) })); };
  return (
    <Page title="攒钱计划" testid="goals" right={<button className="ib" aria-label="新建计划" onClick={add}><I n="plus" /></button>}>
      {!s.goals.length && <Empty text="设个小目标，一点点攒起来" action={<button className="btn mid" onClick={add}>+ 新建计划</button>} />}
      {s.goals.map((g) => <section key={g.id} className="card goal"><div className="card-h"><h3>{g.name}</h3><button className="ib" aria-label="删除计划" onClick={async () => { if (await confirm(`删除「${g.name}」？`, '', '删除', true)) update((x) => ({ ...x, goals: x.goals.filter((y) => y.id !== g.id) })); }}><I n="trash" size={15} /></button></div><p>¥{fmt(g.saved)} / ¥{fmt(g.target)}　{Math.floor((g.saved / g.target) * 100)}%</p><div className="pg"><u style={{ width: `${Math.min(100, (g.saved / g.target) * 100)}%` }} /></div><div className="row2"><button className="btn ghost" disabled={!g.saved} onClick={() => change(g.id, -1, g.saved)}>取出</button><button className="btn" onClick={() => change(g.id, 1, g.saved)}>存入</button></div></section>)}
      <p className="none">攒钱计划独立记录，不影响账单与资产</p>
    </Page>
  );
};

export const Widgets = () => {
  const s = useStore();
  const b = budgetInfo(s, TODAY.slice(0, 7));
  return <Page title="小组件" testid="widgets"><p className="none">以下为小组件预览，数据实时同步</p><div className="wid"><section className="card"><small>今日支出</small><b>¥{fmt(b.today?.spent ?? 0)}</b></section><section className="card"><small>今日可用</small><b>¥{fmt(b.todayLeft)}</b></section><section className="card w2"><small>本月预算剩余</small><b>¥{fmt(b.remaining)}</b><div className="pg"><u style={{ width: `${Math.min(100, Math.max(0, b.percent))}%` }} /></div></section></div><p className="none">网页版无法添加到系统桌面</p></Page>;
};

export const ImportExport = () => {
  const s = useStore();
  const file = useRef<HTMLInputElement>(null);
  const load = async (f: File) => {
    const r = fromCsv(getState(), await f.text());
    if (!r) return toast('文件缺少「日期、类型、金额」列');
    if (!r.bills.length) return toast(`没有可导入的新账单，跳过${r.skipped}条`);
    if (await confirm(`导入 ${r.bills.length} 条账单？`, `将导入到「${ledgerOf(getState()).name}」。跳过重复或无效的 ${r.skipped} 条。`) && update((x) => ({ ...x, bills: [...x.bills, ...r.bills] }))) toast(`已导入${r.bills.length}条`);
  };
  const save = () => {
    const url = URL.createObjectURL(new Blob([toCsv(s)], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = `卡皮记账-${ledgerOf(s).name}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('已导出');
  };
  return (
    <Page title="导入导出" testid="io"><div className="card rows"><Row label="导出 CSV" desc={`当前账本「${ledgerOf(s).name}」共 ${ledgerBills(s).length} 条记录`} onClick={save} /><Row label="导入 CSV" desc="需包含：日期、类型（支出/收入）、金额；可选时间、分类、备注" onClick={() => file.current?.click()} /></div>
      <input ref={file} hidden type="file" accept=".csv,text/csv" data-testid="csv-input" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void load(f); }} /><p className="none">文件只在本机处理，不会上传。转账与灵感可导出，但不会被导入。</p></Page>
  );
};

export const AutoRecord = () => {
  const s = useStore();
  return <Page title="自动记账" testid="auto"><div className="card rows"><Row label="自动记账" desc="模拟开关：网页无法读取其他应用的支付信息"><Switch label="自动记账" on={s.settings.autoRecord} set={(v) => setSetting({ autoRecord: v })} /></Row></div><p className="none">在手机 App 中，开启后可通过截图识别自动生成账单。<br />网页版请使用「AI记录」一句话记账。</p></Page>;
};

const FREQ: Record<Freq, string> = { daily: '每天', weekly: '每周', monthly: '每月' };
const ScheduleForm = ({ close }: { close: () => void }) => {
  const s = useStore();
  const [d, setD] = useState({ note: '', amt: '', kind: 'expense' as Kind, cat: '', freq: 'monthly' as Freq, start: TODAY });
  const c = parseMoney(d.amt);
  const save = () => {
    const x: Schedule = { id: uid(), note: d.note.trim(), amount: c!, kind: d.kind, cat: d.cat, freq: d.freq, start: d.start, next: d.start, enabled: true, ledgerId: getState().currentLedger };
    if (update((v) => runSchedules({ ...v, schedules: [...v.schedules, x] }))) { close(); toast(d.start <= TODAY ? '已添加，并补记到期账单' : '已添加'); }
  };
  return (
    <Sheet gray title="新建定时记账" close={close} footer={<button className="btn" disabled={!c || !d.cat || !d.note.trim()} onClick={save}>确认</button>}>
      <div className="card rows"><Row label="名称"><input className="bare" aria-label="定时名称" maxLength={20} placeholder="例如：房租" value={d.note} onChange={(e) => setD({ ...d, note: e.target.value })} /></Row><Row label="金额"><input className="bare" aria-label="定时金额" inputMode="decimal" placeholder="0.00" value={d.amt} onChange={(e) => setD({ ...d, amt: e.target.value })} /></Row>
        <Row label="分类" value={d.cat && catLabel(s, d.cat).name} placeholder="选择分类" onClick={async () => { const v = await pickCategory({ kind: d.kind, cat: d.cat }); if (v) setD({ ...d, kind: v.kind, cat: v.cat }); }} />
        <Row label="频率" value={FREQ[d.freq]} onClick={async () => { const v = await choose('频率', Object.entries(FREQ).map(([value, label]) => ({ value, label })), d.freq); if (v) setD({ ...d, freq: v as Freq }); }} />
        <Row label="开始日期" value={dot(d.start)} onClick={async () => { const v = await pickDate(d.start); if (v) setD({ ...d, start: v.date }); }} /></div>
    </Sheet>
  );
};
export const Schedules = () => {
  const s = useStore();
  const add = () => void open<void>((close) => <ScheduleForm close={() => close()} />);
  const set = (id: string, enabled: boolean) => update((x) => runSchedules({ ...x, schedules: x.schedules.map((y) => (y.id === id ? { ...y, enabled } : y)) }));
  return (
    <Page title="定时记账" testid="schedules" right={<button className="ib" aria-label="新建定时" onClick={add}><I n="plus" /></button>}>
      {!s.schedules.length && <Empty text="房租、会员费等固定收支，到期自动记" action={<button className="btn mid" onClick={add}>+ 新建定时</button>} />}
      {!!s.schedules.length && <div className="card rows">{s.schedules.map((x) => <Row key={x.id} label={`${x.note} ${x.kind === 'income' ? '+' : '-'}¥${fmt(x.amount)}`} desc={`${FREQ[x.freq]} · 下次 ${dot(x.next)} · ${ledgerOf(s, x.ledgerId).name}`}><Switch label={`启用${x.note}`} on={x.enabled} set={(v) => set(x.id, v)} /><button className="ib" aria-label={`删除定时${x.note}`} onClick={async () => { if (await confirm(`删除「${x.note}」？`, '已生成的账单会保留。', '删除', true)) update((v) => ({ ...v, schedules: v.schedules.filter((y) => y.id !== x.id) })); }}><I n="trash" size={15} /></button></Row>)}</div>}
    </Page>
  );
};

export const Survey = () => {
  const [v, setV] = useState('');
  const [t, setT] = useState('');
  return <Page title="填问卷参与共建" testid="survey"><div className="card"><h3>你最希望我们改进什么？</h3><div className="opts">{['记账更快', '统计更细', '界面更可爱', '更多账户类型'].map((x) => <button key={x} aria-pressed={v === x} className={v === x ? 'on' : ''} onClick={() => setV(x)}><span>{x}</span>{v === x && <I n="check" />}</button>)}</div><textarea className="input area" aria-label="补充建议" placeholder="还有什么想说的？" maxLength={200} value={t} onChange={(e) => setT(e.target.value)} /></div><button className="btn foot" disabled={!v} onClick={() => { setV(''); setT(''); toast('感谢参与（本地模拟，未上传）'); }}>提交</button></Page>;
};
export const Activity = () => <Page title="活动 · 提现" testid="activity"><section className="net"><small>可提现金额</small><div className="big"><i>¥</i><b>0.00</b></div></section><Empty text="暂无进行中的活动" action={<button className="btn mid" onClick={() => toast('演示环境不支持提现')}>提现</button>} /></Page>;
