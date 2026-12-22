import { useEffect, useRef, useState } from 'react';
import type { ChatMsg } from '../lib/types';
import { getState, uid, update, useStore } from '../lib/store';
import { answer } from '../lib/assistant';
import { budgetInfo, monthStartOf, statMonth } from '../lib/selectors';
import { addDays, range, TODAY, weekStart } from '../lib/date';
import { fmt } from '../lib/money';
import { replace } from '../lib/router';
import { confirm, I, open, toast } from '../components/ui';
import { openVoice } from '../components/bills';
import { TopTabs } from './Home';

export const copyText = async (t: string) => {
  try { await navigator.clipboard.writeText(t); toast('已复制'); } catch { toast('当前浏览器不允许复制'); }
};
const ask = (q: string) => {
  const text = q.trim();
  if (!text) return;
  const a = answer(getState(), text);
  update((s) => ({ ...s, chat: [...s.chat, { id: uid(), role: 'me' as const, text }, { id: uid(), role: 'ai' as const, ...a }].slice(-60) }));
};
const Week = () => {
  const s = useStore();
  const start = weekStart(TODAY);
  const days = new Map([TODAY, start, addDays(start, 6)].flatMap((d) => budgetInfo(s, statMonth(d, monthStartOf(s))).days).map((d) => [d.date, d]));
  return <div className="week card">{range(start, addDays(start, 6)).map((d, i) => <span key={d} className={d === TODAY ? 'on' : ''}><small>{'一二三四五六日'[i]}</small><i><b>{Number(d.slice(8))}</b><u>-{fmt(days.get(d)?.spent ?? 0)}</u><s>{fmt(days.get(d)?.budget ?? 0)}</s></i></span>)}</div>;
};
const Ideas = ({ title, list, close }: { title: string; list: string[]; close: () => void }) => (
  <div className="ideas" role="dialog" aria-label={title} onClick={close}><h3>{title}</h3>{list.map((x) => <button key={x} onClick={() => { close(); ask(x); }}>{x}</button>)}</div>
);

export const Assistant = ({ ask: q }: { ask?: string }) => {
  const s = useStore();
  const [text, setText] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const done = useRef('');
  useEffect(() => { if (q && done.current !== q) { done.current = q; ask(q); replace('/ai'); } }, [q]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [s.chat.length]);
  const send = () => { ask(text); setText(''); };
  const setMsg = (id: string, p: Partial<ChatMsg>) => update((x) => ({ ...x, chat: x.chat.map((m) => (m.id === id ? { ...m, ...p } : m)) }));
  const ideas = (title: string, list: string[]) => void open<void>((close) => <Ideas title={title} list={list} close={() => close()} />);
  return (
    <div className="page ai" data-testid="ai">
      <TopTabs ai />
      <main className="chat">
        {!s.chat.length && <div className="none">Hi，我是胖咔～<br />点下方灯泡看看我能分析什么</div>}
        {s.chat.map((m, i) => m.role === 'me' ? <p key={m.id} className="q">{m.text}</p> : (
          <div key={m.id} className="a" data-testid="ai-answer"><p>{m.text}</p>{m.week && <Week />}
            <footer><button className="ib" aria-label="复制" onClick={() => copyText(m.text)}><I n="copy" size={15} /></button><button className="ib" aria-label="重新生成" onClick={() => { setMsg(m.id, answer(getState(), s.chat[i - 1]?.text ?? '')); toast('已按最新数据更新'); }}><I n="refresh" size={15} /></button><button className={`ib${m.vote === 'up' ? ' voted' : ''}`} aria-label="赞" onClick={() => setMsg(m.id, { vote: 'up' })}><I n="like" size={15} /></button><button className={`ib${m.vote === 'down' ? ' voted' : ''}`} aria-label="踩" onClick={() => setMsg(m.id, { vote: 'down' })}><I n="dislike" size={15} /></button></footer></div>
        ))}
        {s.chat.length > 0 && <button className="clear" onClick={async () => { if (await confirm('清空对话？')) update((x) => ({ ...x, chat: [] })); }}>清空对话</button>}
        <div ref={end} />
      </main>
      <div className="ask"><textarea aria-label="向AI提问" rows={1} maxLength={200} placeholder="有什么想问我的吗" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
        <div><button className="ib rnd" aria-label="消费分析和建议" onClick={() => ideas('消费分析和建议', ['帮我复盘昨日消费情况并给我一些消费建议', '帮我分析一下本周的账单情况', `帮我分析一下${Number(s.month.slice(5))}月的账单情况`])}><I n="bulb" size={16} /></button><button className="ib rnd" aria-label="趣味测试" onClick={() => ideas('趣味测试', ['测一测我的消费MBTI是什么', '测一测我的消费性格是什么', '查看我今日的消费手账'])}><I n="wand" size={16} /></button><span className="sp" /><button className="ib rnd" aria-label="语音输入" onClick={() => openVoice((t) => setText(t))}><I n="voice" size={16} /></button><button className="send" aria-label="发送问题" disabled={!text.trim()} onClick={send}><I n="send" size={16} /></button></div>
        <small>内容由本地规则模拟生成</small></div>
    </div>
  );
};
