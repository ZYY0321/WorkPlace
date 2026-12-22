import { useState } from 'react';
import type { Category, Kind, Rule } from '../lib/types';
import { removeCategory, removeSub, uid, update, useStore } from '../lib/store';
import { catLabel } from '../lib/selectors';
import { choose, confirm, I, img, open, Page, Pic, prompt, Row, Seg, Sheet, toast } from '../components/ui';
import { pickCategory } from '../components/pickers';

const EMOJI = ['🎁', '🎨', '🌿', '🍱', '🚀', '🎵', '🧹', '🪴', '🏖️', '📷', '💇', '🧾'];
const askNew = async (title: string, taken: string[], init?: { name: string; icon: string }) => {
  const name = await prompt(title, { value: init?.name, placeholder: '请输入分类名称', max: 6, check: (v) => (!v ? '名称不能为空' : v !== init?.name && taken.includes(v) ? '已有同名分类' : undefined) });
  if (!name) return;
  const icon = await choose('选择图标', [...(init ? [{ value: init.icon, label: '保持当前图标', icon: init.icon }] : []), ...EMOJI.map((x) => ({ value: x, label: `图标 ${x}`, icon: x }))], init?.icon);
  return icon ? { name, icon } : undefined; // 任一步取消都不保存
};

const EditCat = ({ id, close }: { id: string; close: () => void }) => {
  const s = useStore();
  const c = s.categories.find((x) => x.id === id);
  if (!c) return null;
  const set = (p: Partial<Category>) => update((x) => ({ ...x, categories: x.categories.map((y) => (y.id === id ? { ...y, ...p } : y)) }));
  const fixed = id === 'other' || id === 'iother';
  const used = s.bills.filter((b) => b.cat === id).length;
  const shift = (n: number) => update((x) => {
    const l = [...x.categories];
    const same = l.filter((y) => y.kind === c.kind);
    const to = same[same.findIndex((y) => y.id === id) + n];
    if (!to) return x;
    const i = l.findIndex((y) => y.id === id), j = l.findIndex((y) => y.id === to.id);
    [l[i], l[j]] = [l[j], l[i]];
    return { ...x, categories: l };
  });
  return (
    <Sheet full gray title={c.name} close={close} right={!fixed && <button className="ib" aria-label="删除分类" onClick={async () => { if (await confirm(`删除「${c.name}」？`, `该分类下的 ${used} 条账单会归入「其他」。`, '删除', true)) { close(); removeCategory(id); toast('已删除'); } }}><I n="trash" /></button>}>
      <div className="card rows"><Row label="名称与图标" value={<><Pic plain name={c.icon} size={24} />{c.name}</>} onClick={async () => { const v = await askNew('编辑分类', s.categories.filter((x) => x.kind === c.kind).map((x) => x.name), c); if (v) set(v); }} />
        <Row label="排序"><button className="pill" onClick={() => shift(-1)}>前移</button><button className="pill" onClick={() => shift(1)}>后移</button></Row></div>
      <h4 className="sub-h">子分类</h4><div className="card rows">{c.children.map((x) => <Row key={x.id} label={<><Pic plain name={x.icon} size={24} /> {x.name}</>}><button className="link" onClick={async () => { const v = await askNew('编辑子分类', c.children.map((y) => y.name), x); if (v) set({ children: c.children.map((y) => (y.id === x.id ? { ...y, ...v } : y)) }); }}>编辑</button><button className="link red" aria-label={`删除${x.name}`} onClick={async () => { if (await confirm(`删除「${x.name}」？`, '相关账单会保留在上级分类。', '删除', true)) removeSub(id, x.id); }}>删除</button></Row>)}
        <Row label="+ 添加子分类" onClick={async () => { const v = await askNew('添加子分类', c.children.map((y) => y.name)); if (v) set({ children: [...c.children, { id: uid(), ...v }] }); }} /></div>
    </Sheet>
  );
};

const RuleForm = ({ kind, close }: { kind: Rule['kind']; close: () => void }) => {
  const s = useStore();
  const [key, setKey] = useState('');
  const [c, setC] = useState<{ cat: string; sub?: string }>();
  const label = kind === 'payee' ? '交易方' : '关键词';
  return (
    <Sheet full gray title="添加分类识别规则" close={close} footer={<button className="btn" disabled={!key || !c} onClick={() => { if (s.rules.some((r) => r.kind === kind && r.key === key)) toast('已有相同规则'); else { update((x) => ({ ...x, rules: [...x.rules, { id: uid(), kind, key, ...c! }] })); close(); toast('规则已添加'); } }}>确认</button>}>
      <div className="card rows"><Row label={label} value={key} placeholder="添加" onClick={async () => { const v = await prompt(label, { value: key, max: 20, placeholder: `请输入${label}`, check: (x) => (x ? undefined : '不能为空') }); if (v) setKey(v); }} /></div>
      <div className="card rows"><Row label="目标分类" value={c && catLabel(s, c.cat, c.sub).full} placeholder="选择分类" onClick={async () => { const v = await pickCategory(); if (v) setC({ cat: v.cat, sub: v.sub }); }} /></div>
    </Sheet>
  );
};

export const Categories = () => {
  const s = useStore();
  const [kind, setKind] = useState<Kind>('expense');
  const [rules, setRules] = useState(false);
  const [rk, setRk] = useState<Rule['kind']>('payee');
  const list = s.categories.filter((c) => c.kind === kind);
  const pay = rk === 'payee';
  const mine = s.rules.filter((r) => r.kind === rk);
  return (
    <Page title={rules ? '识别规则' : '分类管理'} testid="categories">
      <div className="cat-tabs">{rules ? <><button className="pill" onClick={() => setRules(false)}>编辑分类</button><Seg cls="wide" items={[['payee', '交易方'], ['content', '消费内容']] as const} value={rk} set={setRk} /></> : <><Seg cls="wide" items={[['expense', '支出'], ['income', '收入']] as const} value={kind} set={setKind} /><button className="pill" onClick={() => setRules(true)}>识别规则</button></>}</div>
      {rules ? <div className="rules"><h3>根据{pay ? '交易方' : '消费内容'}识别</h3><p>{pay ? <>如果您想要将某个交易方进行固定分类，可以设置规则<br />例如：【肯德基】总是归类为【餐饮-快餐】</> : <>对于您常用的记账内容，智能记账又暂时无法识别的时候，<br />您可以尝试自定义分类识别规则来支持您的记账内容～</>}</p>
        {mine.map((r) => <div className="card rows" key={r.id}><Row label={r.key} value={catLabel(s, r.cat, r.sub).full}><span>{catLabel(s, r.cat, r.sub).full}</span><button className="ib" aria-label={`删除规则${r.key}`} onClick={() => update((x) => ({ ...x, rules: x.rules.filter((y) => y.id !== r.id) }))}><I n="trash" size={15} /></button></Row></div>)}
        {!mine.length && <div className="demo"><div><small>{pay ? '交易方' : '设定关键词'}</small>{pay ? '肯德基' : '赵一鸣'}</div><div><small>目标分类</small>{pay ? '餐饮-快餐' : '餐饮-零食'}</div><div className="fx"><small><img src={img('capy-head')} alt="" /> 实现效果（示例）</small><b><Pic plain name={pay ? 's-fast' : 's-snack'} size={24} />{pay ? '餐饮-快餐' : '餐饮-零食'}</b><strong>-¥129.00</strong><p>{pay ? '肯德基疯狂星期四' : '扫码付款给赵一鸣'}</p></div></div>}
        <button className="btn foot" onClick={() => void open<void>((close) => <RuleForm kind={rk} close={() => close()} />)}>+ 添加识别规则</button></div>
        : <><div className="cats"><div className="cat-row">{list.map((c) => <button key={c.id} className="cat" onClick={() => void open<void>((close) => <EditCat id={c.id} close={() => close()} />)}><Pic name={c.icon} size={52} />{c.children.length > 0 && <i className="bdg n" aria-hidden>{c.children.length}</i>}<span>{c.name}</span></button>)}
          <button className="cat" onClick={async () => { const v = await askNew('添加分类', list.map((c) => c.name)); if (v) { update((x) => ({ ...x, categories: [...x.categories, { id: uid(), kind, children: [], ...v }] })); toast('已添加'); } }}><span className="pic add" style={{ width: 52, height: 52 }}><I n="plus" /></span><span>添加</span></button></div></div><p className="none">点击分类可编辑、排序与管理子分类</p></>}
    </Page>
  );
};
