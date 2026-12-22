import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { replace, useRoute } from './lib/router';
import { bootNotice } from './lib/store';
import { notice, Overlays } from './components/ui';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Home } from './pages/Home';
import { Assistant } from './pages/Assistant';
import { Search } from './pages/Search';
import { Calendar } from './pages/Calendar';
import { CategoryStats, Stats } from './pages/Stats';
import { BudgetPage } from './pages/Budget';
import { AccountForm, AddAccount, Assets } from './pages/Assets';
import { LedgerForm, Ledgers } from './pages/Ledgers';
import { Categories } from './pages/Categories';
import { Profile, Settings } from './pages/Settings';
import { Activity, AutoRecord, Goals, ImportExport, Schedules, Survey, Tags, Widgets } from './pages/Tools';
import { Receipt } from './pages/Receipt';

const scrolls = new Map<string, number>();
const Crash = ({ retry }: { retry: () => void }) => (
  <div className="page" data-testid="crash"><div className="empty"><h3>这个页面出错了</h3><p>已保存的账单不受影响</p><button className="btn mid" onClick={retry}>重试</button><button className="link" onClick={() => replace('/')}>回到首页</button></div></div>
);

export const App = () => {
  const { path, params, full } = useRoute();
  const ref = useRef<HTMLDivElement>(null);
  const q = (k: string) => params.get(k) ?? undefined;
  const routes: Record<string, () => ReactNode> = {
    '/': () => <Home />,
    '/ai': () => <Assistant ask={q('q')} />,
    '/search': () => <Search />,
    '/list': () => <Calendar />,
    '/stats': () => <Stats />,
    '/stats/category': () => <CategoryStats cat={q('cat') ?? 'food'} sub={q('sub')} />,
    '/budget': () => <BudgetPage />,
    '/assets': () => <Assets />,
    '/assets/add': () => <AddAccount />,
    '/assets/edit': () => <AccountForm key={full} id={q('id')} tpl={q('tpl')} />,
    '/ledgers': () => <Ledgers />,
    '/ledger': () => <LedgerForm key={full} id={q('id')} />,
    '/categories': () => <Categories />,
    '/tags': () => <Tags />,
    '/goals': () => <Goals />,
    '/widgets': () => <Widgets />,
    '/io': () => <ImportExport />,
    '/auto': () => <AutoRecord />,
    '/schedules': () => <Schedules />,
    '/settings': () => <Settings />,
    '/profile': () => <Profile />,
    '/survey': () => <Survey />,
    '/activity': () => <Activity />,
    '/receipt': () => <Receipt />,
  };
  useEffect(() => { if (bootNotice) void notice(bootNotice.title, bootNotice.text); }, []);
  // 返回列表时恢复滚动位置
  useLayoutEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>('.page');
    if (!el) return;
    el.scrollTop = scrolls.get(full) ?? 0;
    const save = () => scrolls.set(full, el.scrollTop);
    el.addEventListener('scroll', save, { passive: true });
    return () => el.removeEventListener('scroll', save);
  }, [full]);
  return <div className="phone" ref={ref}><ErrorBoundary key={full} fallback={(retry) => <Crash retry={retry} />}>{(routes[path] ?? routes['/'])()}</ErrorBoundary><Overlays /></div>;
};
