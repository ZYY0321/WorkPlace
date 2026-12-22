import { useState } from 'react';
import { useStore } from '../lib/store';
import { catLabel, isStat, ledgerBills, net, sortBills, sumKind } from '../lib/selectors';
import { TODAY } from '../lib/date';
import { fmt } from '../lib/money';
import { back } from '../lib/router';
import { I, img, toast } from '../components/ui';
import { pickDate } from '../components/pickers';

const POEM = ['晨露里咖啡香悄然弥漫', '骑行中晨光轻吻着脸庞', '三餐的滋味在唇齿间流转', '平凡日子里有小确幸流淌'];
const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

export const Receipt = () => {
  const s = useStore();
  const [date, setDate] = useState(TODAY);
  const list = sortBills(ledgerBills(s).filter((b) => b.date === date && isStat(b)));
  const total = sumKind(list, 'expense');
  const text = (b: (typeof list)[number]) => `${b.type === 'income' ? '+' : '-'}¥${fmt(net(b))}`;
  const save = async () => {
    const [head, stamp] = await Promise.all([load(img('receipt-head')), load(img('receipt-stamp'))]);
    const c = document.createElement('canvas');
    c.width = 640;
    c.height = 760 + list.length * 44;
    const g = c.getContext('2d')!;
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(head, 0, 0, 640, 302);
    g.fillStyle = '#222'; g.font = '22px sans-serif';
    g.fillText(`下单人：${s.profile.name}　日期：${date}`, 40, 350);
    let y = 410;
    for (const b of list) { g.textAlign = 'left'; g.fillText(catLabel(s, b.cat, b.sub).full, 40, y); g.textAlign = 'right'; g.fillText(text(b), 600, y); y += 44; }
    g.textAlign = 'left'; y += 20;
    g.fillText(`记录笔数：${list.length}笔`, 40, y); g.fillText(`消费总计：¥${fmt(total)}`, 40, y + 38);
    POEM.forEach((p, i) => g.fillText(p, 40, y + 110 + i * 34));
    g.drawImage(stamp, 470, y + 100, 130, 130);
    const a = document.createElement('a');
    a.download = `卡皮小票-${date}.png`; a.href = c.toDataURL('image/png'); a.click();
    toast('小票图片已保存');
  };
  return (
    <div className="page receipt" data-testid="receipt">
      <header className="nav"><button className="ib" aria-label="关闭" onClick={() => back()}><I n="close" /></button><button className="pill" onClick={async () => { const v = await pickDate(date); if (v) setDate(v.date); }}>{date} <I n="down" size={10} /></button><span /></header>
      <article><img src={img('receipt-head')} alt="" /><div><small>下单人：{s.profile.name}　结账日期：{date}</small><small>收银员：胖咔</small><p className="rh"><span>类目</span><span>价格</span></p>
        {list.map((b) => <p key={b.id}><span>◦ {catLabel(s, b.cat, b.sub).full}</span><span>{text(b)}</span></p>)}{!list.length && <p>这一天没有消费</p>}
        <p className="rt">记录笔数：{list.length}笔<br /><mark>消费总计：¥<b data-testid="receipt-total">{fmt(total)}</b></mark></p>{POEM.map((x) => <small key={x}>{x}</small>)}<img className="stamp" src={img('receipt-stamp')} alt="" /></div></article>
      <button className="save" onClick={() => void save().catch(() => toast('保存失败'))}><I n="save" size={15} /> 保存图片</button>
    </div>
  );
};
