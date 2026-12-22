import { useState } from 'react';
import { patch, useStore } from '../lib/store';
import { ledgerBills, sortBills, sumKind } from '../lib/selectors';
import { addMonths, daysInMonth, monthCn, monthOf, TODAY, weekday } from '../lib/date';
import { fmt } from '../lib/money';
import { DayCard, openRecord } from '../components/bills';
import { I, Page } from '../components/ui';

export const Calendar = () => {
  const s = useStore();
  const [picked, setPicked] = useState(TODAY);
  const m = s.month;
  const sel = monthOf(picked) === m ? picked : m === monthOf(TODAY) ? TODAY : `${m}-01`;
  const all = ledgerBills(s);
  const go = (n: number) => patch({ month: addMonths(m, n) });
  const list = sortBills(all.filter((b) => b.date === sel));
  return (
    <>
      <Page title="全部列表" cls="left" testid="calendar">
        <div className="cal-h"><button className="ib" aria-label="上个月" onClick={() => go(-1)}><I n="left" /></button><b data-testid="cal-month">{monthCn(m)}</b><button className="today-b" onClick={() => { patch({ month: monthOf(TODAY) }); setPicked(TODAY); }}>回今天</button><button className="ib" aria-label="下个月" onClick={() => go(1)}><I n="right" /></button></div>
        <div className="cal">{[...'一二三四五六日'].map((x) => <small key={x}>{x}</small>)}
          {Array.from({ length: (weekday(`${m}-01`) + 6) % 7 }, (_, i) => <span key={i} />)}
          {Array.from({ length: daysInMonth(m) }, (_, i) => {
            const d = `${m}-${String(i + 1).padStart(2, '0')}`;
            const day = all.filter((b) => b.date === d);
            const out = sumKind(day, 'expense'), inc = sumKind(day, 'income');
            return <button key={d} data-testid={`cal-${d}`} aria-label={d} aria-pressed={d === sel} className={d === sel ? 'on' : ''} onClick={() => setPicked(d)}><b>{d === TODAY ? '今' : i + 1}</b>{out > 0 && <u>-{fmt(out)}</u>}{inc > 0 && <u className="income">+{fmt(inc)}</u>}</button>;
          })}</div>
        {list.length ? <DayCard date={sel} bills={list} /> : <p className="none">这一天还没有记录</p>}
      </Page>
      <button className="fab" aria-label="记一笔" onClick={() => openRecord({ date: sel })}><I n="plus" size={22} /></button>
    </>
  );
};
