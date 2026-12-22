import type { Bill, Promo, State } from './types';
import { defaultCategories } from './categories';
import { addDays, daysInMonth, TODAY } from './date';

/** 固定种子的伪随机数，确保每次初始化得到同一份演示数据 */
const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pad = (n: number) => String(n).padStart(2, '0');

export const makeBill = (p: Partial<Bill> & Pick<Bill, 'id' | 'date'>): Bill => ({
  type: 'expense', amount: 0, ledgerId: 'main', time: '12:00', note: '', discount: 0,
  reimburse: false, noStat: false, noBudget: false, payee: '', tags: [], images: [], ...p,
});

const PROMO_TEA: Promo = { text: '喜茶省钱福利到啦～下单返你 0.07 元，别错过', title: '喜茶｜【应夏回归】多肉桃李…', price: '15.80', old: '17.00', off: '9.3 折', back: '0.07', emoji: '🧋' };
const PROMO_COFFEE: Promo = { text: '福利到～领券下单返 0.05 元，宝别错过 👀', title: '瑞幸咖啡｜【风味拿铁】10选1', price: '11.90', old: '35.00', off: '3.4 折', back: '0.05', emoji: '☕' };

/** 日|时间|金额|分类|备注 —— 每日合计、分类合计与笔数均与截图对齐 */
const JUNE = `
1|22:33|25.20|food-fruit|鲜丰水果买三拼单拼切果
1|20:16|96.00|fun|小红书消费96元
1|19:02|36.60|food-hotpot|小火锅单人套餐
1|15:20|36.00|other|证件照打印
1|12:31|29.30|food|博海餐饮消费
1|09:10|31.90|food-coffee|星巴克消费
1|08:42|18.00|food|LAWSON消费
2|20:11|22.40|shop|美团闪购消费
2|18:33|22.50|food|兰州拉面消费
2|12:20|18.00|food|博海餐饮消费
2|08:51|12.90|food|7-ELEVEN消费
3|20:40|70.00|fun-movie|电影票
3|15:02|28.40|food-coffee|Manner咖啡消费
3|12:18|18.00|food|博海餐饮消费
3|08:55|13.90|food|LAWSON消费
4|19:32|110.00|shop|20刀pro版月卡独享
4|18:56|41.50|food|JUNi(合川路店)商品订单
4|15:30|27.00|food-milktea|喜茶消费
4|12:57|31.30|traffic-taxi|滴滴企业版用车消费
4|12:22|20.50|food-hotpot|冒菜消费
4|12:05|26.80|food|博海餐饮消费
4|08:47|13.50|food|7-ELEVEN消费
5|21:15|29.20|traffic-taxi|滴滴出行消费
5|19:08|35.00|food|朋友聚餐AA
5|16:10|14.90|study-tool|打印资料
5|15:01|32.50|food-coffee|星巴克消费
5|12:16|28.80|food|博海餐饮消费
5|08:49|16.00|food|LAWSON消费
6|20:22|39.90|shop-daily|名创优品消费
6|18:40|45.99|food|外婆家消费
6|15:12|33.02|food-coffee|Manner咖啡消费
6|12:35|32.00|food|老乡鸡消费
6|11:02|28.00|food|美团外卖
6|09:20|12.00|food|早餐铺
7|20:05|497.00|fun-travel|携程消费497元
7|18:51|48.61|food|绿茶餐厅消费
7|15:33|33.00|food-coffee|星巴克消费
7|12:12|22.00|food|兰州拉面消费
7|09:31|12.00|food|早餐铺
8|19:46|60.00|food|O'MILLS Firewood Alchemy消费
8|18:30|38.80|food|美团外卖
8|18:06|110.00|shop-digital|淘宝平台商户消费
8|15:06|22.00|food-coffee|瑞幸咖啡消费
8|12:25|35.00|food|博海餐饮消费
8|09:02|29.00|food|LAWSON消费
9|21:17|20.00|food|喜茶饮品订单
9|18:44|32.80|food|老乡鸡消费
9|15:25|21.00|food-drink|便利店饮品
9|12:19|24.50|food|博海餐饮消费
9|08:58|22.00|food|7-ELEVEN消费
10|20:48|159.00|shop|观夏消费
10|19:20|68.00|food|上海沃歌斯餐饮消费
10|19:01|36.80|food|美团外卖
10|18:30|27.70|food|LAWSON消费
10|18:23|41.03|shop-daily|名创优品消费
10|13:21|28.70|food|LAWSON消费
10|09:03|31.60|food|沪浙7-ELEVEN消费
11|18:25|33.00|food|博海餐饮消费
11|15:46|16.50|food-milktea|喜茶消费
11|12:41|31.00|food|博海餐饮消费
12|12:47|70.00|food|支付70元
12|09:05|1.50|shop|美团先骑后付消费
12|09:05|12.30|food|瑞幸咖啡消费
12|09:05|17.40|food-drink|7-ELEVEN消费`;

const NOTES: [string, string, string, string][] = [
  ['2026-06-11', '12:08', '上海有意思小店推荐', '在上海，我爱逛的7家有意思小店！！！周末可以约朋友一起去'],
  ['2026-06-11', '07:59', 'Siri提示词泄露相关内容', 'Siri提示词泄露我看完沉默了我刷到这个帖子'],
  ['2026-06-04', '19:32', '聊天内容记录', '互联蛙旗舰店已选20刀pro版月卡独享，等待发货'],
  ['2026-05-23', '07:38', '宠物相关评论', '大家都在搜：挑战给最乖的猫洗澡，共1236条评论，水温要合适'],
  ['2026-05-19', '22:37', '关于生活感悟与美食体验', '台率干脆不要插座，价格还是这里两倍，柠檬水不错'],
  ['2026-05-16', '12:26', '餐厅场景记录', '桌上有水杯和菜单，等位二十分钟，套餐比单点划算'],
];

type Plan = [cat: string, total: number, count: number, fixed?: [number, string, string][]];
/** 1–5 月按「月 × 分类」目标金额（分）生成，全年分类合计与截图一致 */
const PLANS: Record<string, Plan[]> = {
  '2026-01': [['food', 260274, 120], ['food*', 65068, 30], ['shop', 150000, 18], ['fun', 60000, 6], ['traffic', 45000, 10], ['money', 20000, 2], ['other', 10000, 2], ['study', 4000, 1], ['medical', 6000, 1]],
  '2026-02': [['food', 282422, 120], ['food*', 70605, 30], ['shop', 260000, 22, [[111720, 'shop-clothes', 'ZARA消费支出']]], ['fun', 90000, 7], ['traffic', 50000, 11], ['money', 30000, 3], ['other', 15000, 2], ['study', 5000, 1], ['medical', 5988, 1]],
  '2026-03': [['food', 308432, 120], ['food*', 77108, 30], ['shop', 270000, 22, [[118240, 'shop-clothes', '无锡滨湖万象汇消费']]], ['fun', 90000, 7], ['traffic', 60000, 12], ['money', 50000, 3], ['other', 18000, 2], ['study', 6000, 1], ['medical', 4000, 1]],
  '2026-04': [['food', 337198, 120], ['food*', 84300, 30], ['shop', 361205, 25, [[189900, 'shop', 'Apple Store七宝消费']]], ['fun', 110000, 7], ['traffic', 220000, 13, [[136801, 'traffic-taxi', '主动还款至4月账单']]], ['money', 176801, 3, [[136801, 'money-repay', '支付宝还款支出']]], ['other', 15000, 2], ['study', 3567, 1], ['medical', 4000, 1]],
  '2026-05': [['food', 322353, 82], ['food*', 56862, 24], ['shop', 212550, 20], ['fun', 108679, 7], ['traffic', 62162, 12], ['money', 69451, 3], ['other', 30003, 2], ['study', 10000, 1], ['medical', 4020, 1]],
};
const TEXT: Record<string, [string, string][]> = {
  food: [['food', '博海餐饮消费'], ['food', 'LAWSON消费'], ['food', '7-ELEVEN消费'], ['food', '美团外卖'], ['food', '老乡鸡消费'], ['food', '兰州拉面消费']],
  'food*': [['food-coffee', '瑞幸咖啡消费'], ['food-coffee', '星巴克消费'], ['food-milktea', '喜茶消费'], ['food-fruit', '鲜丰水果消费'], ['food-drink', '农夫山泉饮用水'], ['food-snack', '零食很忙消费'], ['food-dessert', '甜品店消费'], ['food-fast', '肯德基消费']],
  shop: [['shop', '淘宝平台商户消费'], ['shop-daily', '名创优品消费'], ['shop-clothes', '优衣库消费'], ['shop-digital', '京东数码消费'], ['shop-beauty', '屈臣氏消费']],
  fun: [['fun-movie', '电影票'], ['fun-game', '游戏充值'], ['fun-sport', '羽毛球场地费'], ['fun-travel', '景区门票']],
  traffic: [['traffic-taxi', '滴滴出行消费'], ['traffic-metro', '地铁充值'], ['traffic-train', '铁路12306消费'], ['traffic-bike', '骑行卡']],
  money: [['money-gift', '微信红包'], ['money-repay', '花呗还款']],
  other: [['other', '其他消费']], study: [['study-book', '当当网图书']], medical: [['medical-drug', '益丰大药房消费']],
};

const split = (total: number, n: number, r: () => number): number[] => {
  const w = Array.from({ length: n }, () => 0.35 + r());
  const sum = w.reduce((a, b) => a + b, 0);
  const out = w.map((x) => Math.floor((total * x) / sum));
  out[0] += total - out.reduce((a, b) => a + b, 0);
  return out;
};
const catOf = (key: string) => (key.includes('-') ? { cat: key.split('-')[0], sub: key } : { cat: key });

const seedBills = (): Bill[] => {
  const r = rng(20260612);
  const bills: Bill[] = [];
  let n = 0;
  const id = () => `seed-${++n}`;
  for (const line of JUNE.trim().split('\n')) {
    const [d, time, amt, key, note] = line.split('|');
    const date = `2026-06-${pad(Number(d))}`;
    bills.push(makeBill({
      id: id(), date, time, amount: Math.round(Number(amt) * 100), ...catOf(key), note,
      payee: note.startsWith('鲜丰水果') ? '鲜丰水果' : note.endsWith('消费') ? note.slice(0, -2) : '',
      promo: date >= '2026-06-11' ? (note === '喜茶消费' ? PROMO_TEA : note === '瑞幸咖啡消费' ? PROMO_COFFEE : undefined) : undefined,
    }));
  }
  for (const [date, time, title, note] of NOTES) bills.push(makeBill({ id: id(), date, time, type: 'note', title, note }));
  bills.push(makeBill({ id: id(), date: '2026-03-21', time: '09:12', type: 'income', amount: 88, cat: 'iinsure', sub: 'iinsure-interest', note: '活期利息' }));
  bills.push(makeBill({ id: id(), date: '2026-02-17', time: '20:08', type: 'income', amount: 9936, cat: 'imoney', sub: 'imoney-gift', note: '新年红包' }));

  const push = (date: string, amount: number, key: string, note: string) =>
    bills.push(makeBill({ id: id(), date, time: `${pad(8 + Math.floor(r() * 14))}:${pad(Math.floor(r() * 60))}`, amount, ...catOf(key), note, payee: note.endsWith('消费') ? note.slice(0, -2) : '' }));

  for (const [month, plans] of Object.entries(PLANS)) {
    // 1 月 18 日留空，使「连续记账」从 1 月 19 日起为 145 天
    const days = Array.from({ length: daysInMonth(month) }, (_, i) => `${month}-${pad(i + 1)}`).filter((d) => d !== '2026-01-18');
    for (const [group, total, count, fixed = []] of plans) {
      fixed.forEach(([amt, key, note]) => push(days[Math.floor(r() * days.length)], amt, key, note));
      const rest = total - fixed.reduce((a, f) => a + f[0], 0);
      split(rest, count - fixed.length, r).forEach((amt, i) => {
        const [key, note] = TEXT[group][Math.floor(r() * TEXT[group].length)];
        push(group === 'food' ? days[i % days.length] : days[Math.floor(r() * days.length)], amt, key, note);
      });
    }
  }
  // 2025 年补足 27 个记录日与 1143 条总记录
  const rest = 1143 - bills.length;
  for (let i = 0; i < rest; i++) {
    const [key, note] = TEXT.food[Math.floor(r() * TEXT.food.length)];
    push(addDays('2025-11-23', i % 27), 900 + Math.floor(r() * 3600), key, note);
  }
  return bills;
};

export const seedState = (): State => ({
  version: 1,
  ledgers: [{ id: 'main', name: '总账本', shared: false, cover: 'gold', includeInTotal: true, members: ['毛毛球'], split: '不分摊', createdAt: '2025-11-23' }],
  currentLedger: 'main',
  month: TODAY.slice(0, 7),
  stats: { mode: 'month', week: TODAY, year: 2026, from: '2026-01-01', to: '2026-12-31' },
  bills: seedBills(),
  categories: defaultCategories(),
  accounts: [],
  budgets: { main: { total: 900000, cats: {}, days: {} } },
  tags: ['日常', '出差', '聚会'],
  rules: [],
  goals: [],
  schedules: [],
  chat: [],
  settings: {
    monthStart: 1, replyStyle: '温柔鼓励', currency: '人民币', showShots: true, showPlace: true, showPromo: true, push: true,
    pushItems: { 每日记账: true, 预算提醒: true, 功能推荐: true, 账单回顾: true },
    appIcon: '默认', autoRecord: false, hideMoney: false, homeCard: 'budget',
  },
  profile: { name: '毛毛球', gender: '', phone: '138****0000', wechat: false, avatar: '', id: 'KAPIDEMO' },
});
