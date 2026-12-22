import { useSyncExternalStore } from 'react';

/**
 * 轻量 hash 路由：离线与任意静态托管下均可用。
 * 每条历史记录存有序号，因此无论使用应用内返回还是浏览器返回，都能判断前面是否还有应用页面。
 */
const read = () => window.location.hash.slice(1) || '/';
const index = (): number | undefined => (window.history.state as { kapi?: number } | null)?.kapi;
let current = index() ?? 0;
window.history.replaceState({ kapi: current }, '');
window.addEventListener('hashchange', () => {
  const i = index();
  if (i === undefined) window.history.replaceState({ kapi: ++current }, '');
  else current = i;
});

export const nav = (path: string) => { if (path !== read()) window.location.hash = path; };
export const replace = (path: string) => {
  window.history.replaceState({ kapi: current }, '', `#${path}`);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
};
/** 返回 n 级；前面没有足够的应用页面时改为打开 fallback */
export const back = (n = 1, fallback = '/') => { if (current >= n) window.history.go(-n); else replace(fallback); };
export const useRoute = () => {
  const full = useSyncExternalStore((f) => { window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, read);
  const [path, query = ''] = full.split('?');
  return { full, path, params: new URLSearchParams(query) };
};
