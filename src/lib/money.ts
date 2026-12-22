import type { Cents } from './types';

export const MAX_CENTS = 9_999_999_999;

export const fmt = (c: Cents): string => {
  const a = Math.abs(Math.round(c));
  return `${c < 0 ? '-' : ''}${Math.floor(a / 100)}.${String(a % 100).padStart(2, '0')}`;
};
/** 带货币符号，负号置于符号之前 */
export const yuan = (c: Cents): string => `${c < 0 ? '-' : ''}¥${fmt(Math.abs(c))}`;
export const compact = (c: Cents): string => (Math.abs(c) >= 1_000_000 ? `¥${(c / 1_000_000).toFixed(2)}万` : yuan(c));

/** 解析用户输入的金额；非法输入返回 null */
export const parseMoney = (s: string): Cents | null => {
  const m = /^(\d{1,8})?(?:\.(\d{0,2}))?$/.exec(s.trim().replace(/[¥,\s]/g, ''));
  if (!m || (!m[1] && !m[2])) return null;
  return Number(m[1] ?? 0) * 100 + Number((m[2] ?? '').padEnd(2, '0'));
};

/** 计算键盘上的加减表达式，如 12.5+3-1 */
export const evalExpr = (expr: string): Cents => {
  let total = 0;
  for (const m of expr.matchAll(/([+-]?)(\d*\.?\d*)/g)) {
    if (!m[2]) continue;
    const v = parseMoney(m[2]) ?? 0;
    total += m[1] === '-' ? -v : v;
  }
  return total;
};

/** 键盘输入的状态转移：限制两位小数、八位整数、单一运算符 */
export const pressKey = (expr: string, key: string): string => {
  if (key === 'del') return expr.slice(0, -1);
  if (key === 'clear') return '';
  const last = /[^+-]*$/.exec(expr)![0];
  if (key === '+' || key === '-') {
    if (!expr) return '';
    return /[+-]$/.test(expr) ? expr.slice(0, -1) + key : expr + key;
  }
  if (key === '.') return last.includes('.') ? expr : expr + (last ? '.' : '0.');
  const [int, dec] = last.split('.');
  if (dec !== undefined) return dec.length >= 2 ? expr : expr + key;
  if (int === '0') return expr.slice(0, -1) + key;
  return int.length >= 8 ? expr : expr + key;
};
