import type { Slice } from '../lib/selectors';
import { compact } from '../lib/money';

const COLORS = ['#2a62ec', '#4b7cf0', '#7298f4', '#94b1f7', '#b3c8fa', '#cddafc', '#e0e8fd'];
const pct = (r: number) => `${Number((r * 100).toFixed(2))}%`;

export const Donut = ({ data, label, total }: { data: Slice[]; label: string; total: number }) => {
  const cx = 170, cy = 112, r = 58, w = 24;
  let acc = 0;
  const arcs = data.map((d, i) => {
    const a0 = acc * Math.PI * 2, a1 = (acc += d.ratio) * Math.PI * 2, mid = (a0 + a1) / 2;
    return { ...d, a0, a1, mid, color: COLORS[Math.min(i, COLORS.length - 1)], right: Math.sin(mid) >= 0 };
  });
  const pt = (a: number, rad: number) => [cx + Math.sin(a) * rad, cy - Math.cos(a) * rad];
  // 最多标注 7 项，并按左右两侧错开，防止文字重叠
  const labels = arcs.slice(0, 7).map((a) => ({ ...a, y: pt(a.mid, r + 26)[1] }));
  for (const side of [true, false]) {
    const col = labels.filter((l) => l.right === side).sort((a, b) => b.y - a.y);
    col.forEach((l, i) => { l.y = Math.min(l.y, 206, i ? col[i - 1].y - 25 : 206); });
    const over = 10 - (col.at(-1)?.y ?? 10);
    if (over > 0) [...col].reverse().forEach((l, i, up) => { l.y = Math.max(l.y, 10, i ? up[i - 1].y + 25 : 10); });
  }
  return (
    <svg viewBox="0 0 340 224" className="donut" role="img" aria-label={`${label}${compact(total)}`}>
      {arcs.length === 0 && <circle cx={cx} cy={cy} r={r} fill="none" stroke="#edf0f6" strokeWidth={w} />}
      {arcs.map((a) => a.ratio > 0.9999 ? <circle key={a.id} cx={cx} cy={cy} r={r} fill="none" stroke={a.color} strokeWidth={w} /> : (() => {
        const [x0, y0] = pt(a.a0, r), [x1, y1] = pt(a.a1, r);
        return <path key={a.id} d={`M${x0} ${y0}A${r} ${r} 0 ${a.ratio > 0.5 ? 1 : 0} 1 ${x1} ${y1}`} fill="none" stroke={a.color} strokeWidth={w} />;
      })())}
      {arcs.length > 1 && arcs.map((a) => { const [x0, y0] = pt(a.a0, r - w / 2 - 1), [x1, y1] = pt(a.a0, r + w / 2 + 1); return <line key={a.id} x1={x0} y1={y0} x2={x1} y2={y1} stroke="#fff" strokeWidth="2" />; })}
      {labels.map((l) => {
        const [x0, y0] = pt(l.mid, r + 14);
        const x = l.right ? cx + 92 : cx - 92;
        return <g key={l.id}><path d={`M${x0} ${y0}L${x + (l.right ? -4 : 4)} ${l.y}`} stroke={l.color} fill="none" /><text x={x} y={l.y} textAnchor={l.right ? 'start' : 'end'} className="dl">{l.name}</text><text x={x} y={l.y + 11} textAnchor={l.right ? 'start' : 'end'} className="dp1">{pct(l.ratio)}</text></g>;
      })}
      <text x={cx} y={cy - 6} textAnchor="middle" className="dc">{label}</text><text x={cx} y={cy + 13} textAnchor="middle" className="dv">{compact(total)}</text>
    </svg>
  );
};

export interface Bar { key: string; label: string; tip: string; value: number }
export const Bars = ({ data, avg, sel, onSel }: { data: Bar[]; avg: number; sel: number; onSel: (i: number) => void }) => {
  const max = Math.max(1, avg, ...data.map((d) => Math.abs(d.value)));
  const every = Math.max(1, Math.ceil(data.length / 12));
  const step = data.length > 20 ? 7 : every;
  return (
    <div className="bars" data-testid="bars">
      <div className="bars-p">{data.map((d, i) => <button key={d.key} aria-label={d.tip} className={i === sel ? 'on' : ''} onClick={() => onSel(i)}><i style={{ height: `${(Math.abs(d.value) / max) * 92}%` }} className={d.value < 0 ? 'neg' : ''} /></button>)}<hr style={{ bottom: `${(Math.abs(avg) / max) * 92}%` }} /></div>
      <div className="bars-x">{data.map((d, i) => <small key={d.key}>{i % step === 0 ? d.label : ''}</small>)}</div>
    </div>
  );
};
