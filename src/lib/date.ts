/** 演示日期固定，保证数据与截图一致、验收可重复。 */
export const TODAY = '2026-06-12';

const WEEK = ['日', '一', '二', '三', '四', '五', '六'];
const utc = (d: string) => new Date(`${d}T00:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);

export const addDays = (d: string, n: number) => {
  const x = utc(d);
  x.setUTCDate(x.getUTCDate() + n);
  return iso(x);
};
export const diffDays = (a: string, b: string) => Math.round((utc(b).getTime() - utc(a).getTime()) / 864e5);
export const weekday = (d: string) => utc(d).getUTCDay();
export const weekName = (d: string) => `周${WEEK[weekday(d)]}`;
export const weekStart = (d: string) => addDays(d, -((weekday(d) + 6) % 7));
export const monthOf = (d: string) => d.slice(0, 7);
export const addMonths = (m: string, n: number) => {
  const [y, mo] = m.split('-').map(Number);
  const t = y * 12 + mo - 1 + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
};
export const daysInMonth = (m: string) => diffDays(`${m}-01`, `${addMonths(m, 1)}-01`);
export const range = (from: string, to: string) => {
  const n = diffDays(from, to);
  return n < 0 ? [] : Array.from({ length: n + 1 }, (_, i) => addDays(from, i));
};
/** 月份加一，日期超出目标月时取月末 */
export const addMonthClamped = (d: string, anchorDay: number) => {
  const m = addMonths(monthOf(d), 1);
  return `${m}-${String(Math.min(anchorDay, daysInMonth(m))).padStart(2, '0')}`;
};

export const md = (d: string) => `${Number(d.slice(5, 7))}月${Number(d.slice(8))}日`;
export const monthCn = (m: string) => `${m.slice(0, 4)}年${Number(m.slice(5))}月`;
export const monthSlash = (m: string) => `${Number(m.slice(5))}/${m.slice(0, 4)}`;
export const dSlash = (d: string) => `${Number(d.slice(8))}/${Number(d.slice(5, 7))}`;
export const dot = (d: string) => d.replaceAll('-', '.');
export const nowTime = () => {
  const n = new Date();
  return `${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}`;
};
