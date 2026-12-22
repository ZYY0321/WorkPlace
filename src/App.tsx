import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { useRoute } from './lib/router';
import { Overlays } from './components/ui';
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
  // 返回列表时恢复滚动位置
  useLayoutEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>('.page');
    if (!el) return;
    el.scrollTop = scrolls.get(full) ?? 0;
    const save = () => scrolls.set(full, el.scrollTop);
    el.addEventListener('scroll', save, { passive: true });
    return () => el.removeEventListener('scroll', save);
  }, [full]);
  return <div className="phone" ref={ref}>{(routes[path] ?? routes['/'])()}<Overlays /></div>;
};
