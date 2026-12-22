import { useState } from 'react';
import type { Account } from '../lib/types';
import { removeAccount, setSetting, uid, update, useStore } from '../lib/store';
import { accountBalance, assetTotals, sortBills } from '../lib/selectors';
import { dot, TODAY } from '../lib/date';
import { fmt, yuan } from '../lib/money';
import { back, nav } from '../lib/router';
import { BillList } from '../components/bills';
import { choose, confirm, Empty, I, Page, Pic, prompt, Row, Switch, toast } from '../components/ui';
import { pickAmount, pickDate } from '../components/pickers';

type Tpl = [id: string, name: string, icon: string];
const GROUPS: { key: string; title: string; debt: boolean; items: Tpl[] }[] = [
  { key: '资金账户', title: '💰 资金账户（资产）', debt: false, items: [['debit', '储蓄卡', 'a-debit'], ['wechat', '微信', 'a-wechat'], ['alipay', '支付宝', 'a-alipay'], ['cash', '现金', 'a-cash'], ['c1', '自定义', 'a-custom']] },
  { key: '信用账户', title: '💳 信用账户（负债）', debt: true, items: [['credit', '信用卡', 'a-credit'], ['huabei', '花呗', 'a-huabei'], ['jd', '京东白条', 'a-jd'], ['jiebei', '借呗', 'a-jiebei'], ['c2', '自定义', 'a-custom']] },
  { key: '充值账户', title: '🚌 充值账户（资产）', debt: false, items: [['bus', '公交卡', 'a-bus'], ['meal', '饭卡', 'a-meal'], ['c3', '自定义', 'a-custom']] },
  { key: '理财账户', title: '📈 理财账户（资产）', debt: false, items: [['stock', '股票', 'a-stock'], ['fund', '基金', 'a-fund'], ['yuebao', '余额宝', 'a-yuebao'], ['lqt', '零钱通', 'a-lqt'], ['deposit', '定期存款', 'a-deposit'], ['c4', '自定义', 'a-custom']] },
  { key: '借贷账户', title: '💸 借贷账户', debt: false, items: [['lend', '借出', '🤝'], ['borrow', '借入', '📥']] },
];
const BANKS = ['招商银行', '工商银行', '建设银行', '农业银行', '中国银行', '交通银行', '邮储银行', '其他银行'];

export const Assets = () => {
  const s = useStore();
  const t = assetTotals(s);
  const hide = s.settings.hideMoney;
  const m = (c: number) => (hide ? '****' : fmt(c));
  const groups = [...new Set(s.accounts.map((a) => a.group))];
  const line = (a: Account) => <button key={a.id} className="acct" data-testid="account" onClick={() => nav(`/assets/edit?id=${a.id}`)}><Pic name={a.icon} size={36} /><span><b>{a.name}{a.isDefault && <u>默认</u>}</b><small>{[a.bank, a.last4 && `尾号${a.last4}`, a.note, !a.inTotal && '不计入总资产'].filter(Boolean).join(' · ') || a.group}</small></span><strong>{hide ? '****' : yuan(accountBalance(s, a))}</strong><I n="right" size={12} /></button>;
  const star = s.accounts.filter((a) => a.starred);
  return (
    <Page title="资产" testid="assets">
      <section className="net"><small>净资产 <button className="ib" aria-label={hide ? '显示金额' : '隐藏金额'} onClick={() => setSetting({ hideMoney: !hide })}><I n={hide ? 'eyeoff' : 'eye'} size={15} /></button></small><div className="big">{t.net < 0 && '-'}<i>¥</i><b data-testid="net-assets">{m(Math.abs(t.net))}</b></div><div><span><small>资产</small><b data-testid="assets-total">¥{m(t.assets)}</b></span><span><small>负债</small><b data-testid="debts-total">¥{m(t.debts)}</b></span></div></section>
      <div className="sec-h"><b>资产账户</b><button className="pill link" onClick={() => nav('/assets/add')}>+添加账户</button></div>
      {!s.accounts.length && <Empty text={<>添加资产账户<br />轻松掌握财务情况</>} />}
      {!!star.length && <section className="card rows"><h4>⭐ 特别关注</h4>{star.map(line)}</section>}
      {groups.map((g) => { const l = s.accounts.filter((a) => a.group === g && !a.starred); return !!l.length && <section key={g} className="card rows"><h4>{g}</h4>{l.map(line)}</section>; })}
    </Page>
  );
};

export const AddAccount = () => (
  <Page title="添加账户" testid="account-types">{GROUPS.map((g) => <section key={g.key} className="tpls"><h4>{g.title}</h4><div>{g.items.map(([id, name, icon]) => <button key={id} aria-label={`${g.key}-${name}`} onClick={() => nav(`/assets/edit?tpl=${id}`)}><Pic name={icon} size={46} />{name}</button>)}</div></section>)}</Page>
);

export const AccountForm = ({ id, tpl }: { id?: string; tpl?: string }) => {
  const s = useStore();
  const old = s.accounts.find((a) => a.id === id);
  const g = GROUPS.find((x) => x.items.some((i) => i[0] === tpl)) ?? GROUPS[0];
  const t = g.items.find((i) => i[0] === tpl) ?? g.items[0];
  const [a, setA] = useState<Account>(old ?? { id: uid(), name: t[1] === '自定义' ? '' : t[1], icon: t[2], group: g.key, debt: g.debt || t[0] === 'borrow', bank: '', last4: '', note: '', initial: 0, startDate: TODAY, inTotal: true, starred: false, isDefault: false });
  const set = (p: Partial<Account>) => setA({ ...a, ...p });
  const card = /a-debit|a-credit/.test(a.icon);
  const ok = !!a.name.trim() && (!card || !!a.bank);
  if (id && !old) return <Page title="账户"><Empty text="该账户不存在或已删除" /></Page>;
  const save = () => {
    const done = update((x) => ({ ...x, accounts: [...x.accounts.map((y) => (a.isDefault && y.id !== a.id ? { ...y, isDefault: false } : y)).map((y) => (y.id === a.id ? a : y)), ...(old ? [] : [a])] }));
    if (!done) return;
    toast('已保存');
    if (old) back(); else back(2, '/assets'); // 跳过「选择账户类型」页
  };
  const txt = (k: 'name' | 'note' | 'last4', label: string, ph: string, check?: (v: string) => string | undefined) => <Row label={label} value={a[k]} placeholder={ph} onClick={async () => { const v = await prompt(label, { value: a[k], placeholder: ph, numeric: k === 'last4', max: k === 'last4' ? 4 : 20, check }); if (v !== undefined) set({ [k]: v }); }} />;
  return (
    <Page title={old ? '账户详情' : '添加账户'} testid="account-form" right={old && <button className="ib" aria-label="删除账户" onClick={async () => { if (await confirm('删除该账户？', '关联账单会保留，但不再关联此账户。', '删除', true)) { removeAccount(a.id); toast('已删除'); back(); } }}><I n="trash" /></button>}>
      {card ? <button className="bank" onClick={async () => { const v = await choose('选择银行', BANKS.map((b) => ({ value: b, label: b, icon: 'a-bank' })), a.bank); if (v) set({ bank: v }); }}><Pic name="a-bank" size={42} />银行名称<span>{a.bank || <em>选择银行 (必选)</em>} <I n="right" size={13} /></span></button> : <div className="bank"><Pic name={a.icon} size={42} />{a.group}{old && <span>当前余额 {yuan(accountBalance(s, old))}</span>}</div>}
      <div className="card rows">
        <Row label={<b>{a.debt ? '起始欠款' : '起始余额'}</b>} value={<b className="bal">¥ {fmt(a.initial)}</b>} onClick={async () => { const v = await pickAmount(a.debt ? '起始欠款' : '起始余额', a.initial); if (v !== undefined) set({ initial: v }); }} />
        <Row label="起始时间" desc="该时间之前的记录将不计入余额统计" value={dot(a.startDate)} onClick={async () => { const v = await pickDate(a.startDate); if (v) set({ startDate: v.date }); }} />
        {txt('name', '账户名称', '请输入账户名称', (v) => (v ? undefined : '账户名称不能为空'))}
        {card && txt('last4', '卡号后4位', '请输入卡号后4位', (v) => (!v || /^\d{4}$/.test(v) ? undefined : '请输入 4 位数字'))}
        {txt('note', '备注', '请输入备注')}
      </div>
      <div className="card rows"><Row label="计入总资产" desc="该账户是否计入总资产"><Switch label="计入总资产" on={a.inTotal} set={(v) => set({ inTotal: v })} /></Row><Row label="设为特别关注账户" desc="特别关注的账户可在资产账户顶部查看"><Switch label="设为特别关注账户" on={a.starred} set={(v) => set({ starred: v })} /></Row><Row label="设为默认收支账户" desc="新记账单默认关联到该账户"><Switch label="设为默认收支账户" on={a.isDefault} set={(v) => set({ isDefault: v })} /></Row></div>
      <button className="btn foot" disabled={!ok} onClick={save}>保存</button>
      {old && <><div className="sec-h"><b>关联账单</b></div><BillList bills={sortBills(s.bills.filter((b) => b.accountId === id || b.toAccountId === id || b.refund?.accountId === id)).slice(0, 100)} empty="暂无关联账单" /></>}
    </Page>
  );
};
