import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { back } from '../lib/router';
import { onStoreError, useStore } from '../lib/store';
import { ledgerOf } from '../lib/selectors';
import { pickLedgerMenu } from './pickers';
import { ErrorBoundary } from './ErrorBoundary';

/* ---------- 图标 ---------- */
const files = import.meta.glob<string>('../assets/img/*.png', { eager: true, query: '?url', import: 'default' });
export const img = (name: string) => files[`../assets/img/${name}.png`];
/** 分类/账户图标：优先使用素材图，其次按 emoji 渲染 */
export const Pic = ({ name, size = 34, plain }: { name: string; size?: number; plain?: boolean }) => (
  <span className={`pic${plain ? ' plain' : ''}`} style={{ width: size, height: size, fontSize: size * 0.5 }} aria-hidden>
    {img(name) ? <img src={img(name)} alt="" /> : name}
  </span>
);

const P: Record<string, string> = {
  menu: 'M4 6h16M4 12h16M4 18h16', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M16 16l4.5 4.5', back: 'M20 12H4M11 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7', left: 'M15 5l-7 7 7 7', down: 'M5 9l7 7 7-7', up: 'M5 15l7-7 7 7', plus: 'M12 4v16M4 12h16', close: 'M5 5l14 14M19 5L5 19',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
  eyeoff: 'M3 3l18 18M2 12s4-7 10-7c2 0 4 .8 5.500 2M22 12s-4 7-10 7c-2 0-4-.8-5.500-2', swap: 'M4 9h15l-4-4M20 15H5l4 4', check: 'M4 12l6 6L20 6',
  filter: 'M4 6h16M4 12h12M4 18h7', voice: 'M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4', image: 'M4 4h16v16H4zM4 16l5-5 5 5 2-2 4 4M15 8.500h.01', camera: 'M4 8h4l2-3h4l2 3h4v11H4zM12 10a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7',
  doc: 'M6 3h9l4 4v14H6zM9 11h6M9 15h6M9 7h3', card: 'M3 6h18v13H3zM3 10h18', chart: 'M12 3a9 9 0 1 0 9 9h-9zM16 3.500a9 9 0 0 1 4.500 4.500', book: 'M5 4h14v17H5zM9 4v7l3-2 3 2V4', edit: 'M20 12v8H4V4h9M9 15l1-4 9-9 3 3-9 9z',
  bag: 'M9 3h6l-1.500 4h-3zM10 7c-4 2-6 6-6 9 0 3 2 5 8 5s8-2 8-5c0-3-2-7-6-9M9.500 11l2.500 3 2.500-3M12 14v4M10 15.500h4', grid: 'M4 4h16v6H4zM4 14h7v6H4zM14 14h6v6h-6z', cats: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM17 14v6M14 17h6', tag: 'M6 3h12v18l-6-4-6 4z',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 2', gear: 'M12 2l8 5v10l-8 5-8-5V7zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6', cal: 'M4 5h16v15H4zM4 10h16M8 3v4M16 3v4', send: 'M12 20V5M5 12l7-7 7 7',
  copy: 'M8 8h12v12H8zM16 8V4H4v12h4', refresh: 'M20 12a8 8 0 1 1-2.500-5.800M20 3v5h-5', like: 'M7 11v9H4v-9zM7 11l4-8c2 0 3 1 3 3v3h6l-2 11H7', dislike: 'M17 13V4h3v9zM17 13l-4 8c-2 0-3-1-3-3v-3H4l2-11h11', bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 11V16h7v-2A6 6 0 0 0 12 3', wand: 'M4 20L15 9M17 3v4M15 5h4M20 10v3M8 4v3',
  save: 'M12 3v12M7 10l5 5 5-5M4 20h16', wallet: 'M4 7h16v13H4zM4 7l11-4v4M15 12h5v4h-5z', ticket: 'M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4zM14 6v12', del: 'M8 5h13v14H8l-6-7zM11 9l6 6M17 9l-6 6', dots: 'M5 12h.01M12 12h.01M19 12h.01', printer: 'M7 3h10v10H7zM4 13h16v7H4zM10 6l2 2.500L14 6M12 8.500V11', spark: 'M12 3l2.200 6.800L21 12l-6.800 2.200L12 21l-2.200-6.800L3 12l6.800-2.200z',
};
export const I = ({ n, size = 18, w = 1.7 }: { n: keyof typeof P | string; size?: number; w?: number }) => (
  <svg className="i" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={n === 'dots' ? 3 : w} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={P[n]} /></svg>
);

/* ---------- 弹层栈：所有弹窗以 Promise 形式返回结果 ---------- */
type Close<T> = (v?: T) => void;
interface Layer { id: number; el: ReactNode; close: () => void }
let layers: Layer[] = [];
let toastMsg = '';
let version = 0;
let seq = 0;
let timer = 0;
const subs = new Set<() => void>();
const emit = () => { version++; subs.forEach((f) => f()); };

export const open = <T,>(render: (close: Close<T>) => ReactNode) => new Promise<T | undefined>((resolve) => {
  const id = ++seq;
  const close: Close<T> = (v) => {
    if (!layers.some((l) => l.id === id)) return;
    layers = layers.filter((l) => l.id !== id);
    emit();
    resolve(v);
  };
  layers = [...layers, { id, el: render(close), close: () => close() }];
  emit();
});
export const closeAll = () => [...layers].reverse().forEach((l) => l.close());
export const toast = (msg: string) => {
  toastMsg = msg;
  emit();
  clearTimeout(timer);
  timer = window.setTimeout(() => { toastMsg = ''; emit(); }, 1800);
};
onStoreError(toast);

export const Overlays = () => {
  useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => version);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && layers.at(-1)?.close();
    window.addEventListener('keydown', key);
    window.addEventListener('hashchange', closeAll);
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('hashchange', closeAll); };
  }, []);
  return (
    <>
      {layers.map((l) => <div className="layer" key={l.id}><ErrorBoundary fallback={() => <div className="dialog" role="alertdialog" aria-label="窗口出错"><h3>这个窗口出错了</h3><p>已保存的数据不受影响。</p><button className="btn" onClick={l.close}>关闭</button></div>}>{l.el}</ErrorBoundary></div>)}
      {toastMsg && <div className="toast" role="status"><I n="check" size={15} />{toastMsg}</div>}
    </>
  );
};

export const Sheet = ({ title, close, children, full, gray, right, footer, blue }: { title?: ReactNode; close: () => void; children: ReactNode; full?: boolean; gray?: boolean; blue?: boolean; right?: ReactNode; footer?: ReactNode }) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    if (!ref.current?.contains(document.activeElement)) ref.current?.focus();
    return () => prev?.focus?.({ preventScroll: true });
  }, []);
  return (
    <>
      {/* 必须包一层：直接传 close 会把点击事件当成弹层的返回值 */}
      <div className="mask" onClick={() => close()} data-testid="mask" />
      <div ref={ref} tabIndex={-1} className={`sheet${full ? ' full' : ''}${gray ? ' gray' : ''}${blue ? ' blue' : ''}`} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined}>
        {title && <header className="sheet-h"><button className="ib" aria-label="关闭弹层" onClick={() => close()}><I n="close" size={16} /></button><h2>{title}</h2><span className="sheet-r">{right}</span></header>}
        <div className="sheet-b">{children}</div>
        {footer && <footer className="sheet-f">{footer}</footer>}
      </div>
    </>
  );
};

export const confirm = (title: string, text = '', ok = '确认', danger = false) => open<boolean>((close) => (
  <>
    <div className="mask" onClick={() => close(false)} />
    <div className="dialog" role="alertdialog" aria-modal="true" aria-label={title}>
      <h3>{title}</h3>{text && <p>{text}</p>}
      <div className="row2"><button className="btn ghost" onClick={() => close(false)}>取消</button><button autoFocus className={`btn${danger ? ' danger' : ''}`} onClick={() => close(true)}>{ok}</button></div>
    </div>
  </>
)).then(Boolean);

export const notice = (title: string, text: string) => open<void>((close) => (
  <>
    <div className="mask" />
    <div className="dialog" role="alertdialog" aria-modal="true" aria-label={title}><h3>{title}</h3><p className="pre">{text}</p><button autoFocus className="btn" onClick={() => close()}>知道了</button></div>
  </>
));

export const choose = (title: string, options: { value: string; label: string; icon?: string }[], value?: string) => open<string>((close) => (
  <Sheet title={title} close={close}>
    <div className="opts">{options.map((o) => (
      <button key={o.value} className={o.value === value ? 'on' : ''} onClick={() => close(o.value)}>{o.icon && <Pic name={o.icon} size={28} />}<span>{o.label}</span>{o.value === value && <I n="check" />}</button>
    ))}</div>
  </Sheet>
));

interface PromptOpts { value?: string; placeholder?: string; hint?: string; numeric?: boolean; max?: number; suggest?: string[]; check?: (v: string) => string | undefined; multiline?: boolean }
const PromptBody = ({ title, o, close }: { title: string; o: PromptOpts; close: Close<string> }) => {
  const [v, setV] = useState(o.value ?? '');
  const [err, setErr] = useState('');
  const submit = () => {
    const e = o.check?.(v.trim());
    if (e) setErr(e);
    else close(v.trim());
  };
  const list = o.suggest?.filter((x) => x !== v && x.includes(v)).slice(0, 8);
  return (
    <Sheet title={title} close={close} footer={<button className="btn" onClick={submit}>确认</button>}>
      {o.multiline
        ? <textarea autoFocus className="input area" aria-label={title} maxLength={o.max ?? 200} placeholder={o.placeholder} value={v} onChange={(e) => setV(e.target.value)} />
        : <div className="input-w"><input autoFocus className="input" aria-label={title} inputMode={o.numeric ? 'decimal' : 'text'} maxLength={o.max ?? 30} placeholder={o.placeholder} value={v} onChange={(e) => { setV(e.target.value); setErr(''); }} onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && submit()} />{v && <button aria-label="清空" onClick={() => setV('')}><I n="close" size={13} /></button>}</div>}
      {err ? <p className="err" role="alert">{err}</p> : o.hint && <p className="hint">{o.hint}</p>}
      {!!list?.length && <><h4>相关搜索（{list.length}）</h4><div className="opts">{list.map((x) => <button key={x} onClick={() => setV(x)}>{x}</button>)}</div></>}
    </Sheet>
  );
};
export const prompt = (title: string, o: PromptOpts = {}) => open<string>((close) => <PromptBody title={title} o={o} close={close} />);

/* ---------- 基础控件 ---------- */
export const Switch = ({ on, set, label }: { on: boolean; set: (v: boolean) => void; label: string }) => (
  <button role="switch" aria-checked={on} aria-label={label} className={`switch${on ? ' on' : ''}`} onClick={() => set(!on)}><i /></button>
);
export const Seg = <T extends string>({ items, value, set, cls = '' }: { items: readonly (readonly [T, string])[]; value: T; set: (v: T) => void; cls?: string }) => (
  <div className={`seg ${cls}`} role="tablist">{items.map(([k, l]) => <button key={k} role="tab" aria-selected={k === value} className={k === value ? 'on' : ''} onClick={() => set(k)}>{l}</button>)}</div>
);
export const Row = ({ label, value, placeholder, onClick, desc, children, icon }: { label: ReactNode; value?: ReactNode; placeholder?: string; onClick?: () => void; desc?: string; children?: ReactNode; icon?: string }) => {
  const body = <><span className="row-l">{icon && <I n={icon} />}<span>{label}{desc && <small>{desc}</small>}</span></span><span className="row-v">{children ?? (value || <em>{placeholder}</em>)}{onClick && <I n="right" size={13} />}</span></>;
  return onClick ? <button className="row" onClick={onClick}>{body}</button> : <div className="row">{body}</div>;
};
export const LedgerButton = () => {
  const s = useStore();
  return <button className="pill" data-testid="ledger-switch" onClick={pickLedgerMenu}><span className="ell">{ledgerOf(s).name}</span><I n="down" size={12} /></button>;
};
export const Page = ({ title, right, children, cls = '', testid }: { title: ReactNode; right?: ReactNode; children: ReactNode; cls?: string; testid?: string }) => (
  <div className={`page ${cls}`} data-testid={testid}>
    <header className="nav"><button className="ib" aria-label="返回" onClick={() => back()}><I n="back" size={20} /></button><h1>{title}</h1><span className="nav-r">{right}</span></header>
    <main>{children}</main>
  </div>
);
export const Empty = ({ text, action }: { text: ReactNode; action?: ReactNode }) => <div className="empty"><img src={img('capy-gold')} alt="" /><p>{text}</p>{action}</div>;
