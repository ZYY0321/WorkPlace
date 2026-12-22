/** 所有金额均以「分」为单位的整数保存，避免浮点误差。 */
export type Cents = number;
export type BillType = 'expense' | 'income' | 'transfer' | 'note';
export type Kind = 'expense' | 'income';

export interface Refund { amount: Cents; accountId?: string; date: string; time: string; note: string }
export interface Promo { text: string; title: string; price: string; old: string; off: string; back: string; emoji: string }

export interface Bill {
  id: string;
  type: BillType;
  amount: Cents;
  cat?: string;
  sub?: string;
  ledgerId: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  note: string;
  title?: string; // 仅灵感笔记使用
  accountId?: string;
  toAccountId?: string;
  discount: Cents;
  refund?: Refund;
  reimburse: boolean;
  noStat: boolean;
  noBudget: boolean;
  payee: string;
  tags: string[];
  images: string[];
  promo?: Promo;
}

export interface SubCategory { id: string; name: string; icon: string }
export interface Category { id: string; name: string; icon: string; kind: Kind; children: SubCategory[] }

export interface Ledger {
  id: string;
  name: string;
  shared: boolean;
  cover: 'gold' | 'blue';
  includeInTotal: boolean;
  monthStart?: number;
  members: string[];
  split: string;
  createdAt: string;
}

export interface Account {
  id: string;
  name: string;
  icon: string;
  group: string;
  debt: boolean;
  bank: string;
  last4: string;
  note: string;
  initial: Cents;
  startDate: string;
  inTotal: boolean;
  starred: boolean;
  isDefault: boolean;
}

export interface Budget { total: Cents; cats: Record<string, Cents>; days: Record<string, Cents> }
export interface Rule { id: string; kind: 'payee' | 'content'; key: string; cat: string; sub?: string }
export interface Goal { id: string; name: string; target: Cents; saved: Cents }
export type Freq = 'daily' | 'weekly' | 'monthly';
export interface Schedule { id: string; note: string; amount: Cents; cat: string; kind: Kind; freq: Freq; start: string; next: string; enabled: boolean; ledgerId: string }
export interface ChatMsg { id: string; role: 'me' | 'ai'; text: string; week?: boolean; vote?: 'up' | 'down' }
export type StatsMode = 'week' | 'month' | 'year' | 'custom';

export interface State {
  version: number;
  ledgers: Ledger[];
  currentLedger: string;
  /** 首页、日历、预算、统计（月）共用的月份 */
  month: string;
  stats: { mode: StatsMode; week: string; year: number; from: string; to: string };
  bills: Bill[];
  categories: Category[];
  accounts: Account[];
  budgets: Record<string, Budget>;
  tags: string[];
  rules: Rule[];
  goals: Goal[];
  schedules: Schedule[];
  chat: ChatMsg[];
  settings: {
    monthStart: number;
    replyStyle: string;
    currency: string;
    showShots: boolean;
    showPlace: boolean;
    showPromo: boolean;
    push: boolean;
    pushItems: Record<string, boolean>;
    appIcon: string;
    autoRecord: boolean;
    hideMoney: boolean;
    homeCard: 'budget' | 'flow';
  };
  profile: { name: string; gender: string; phone: string; wechat: boolean; avatar: string; id: string };
}
