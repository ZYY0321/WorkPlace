import type { Category, Kind, SubCategory } from './types';

const subs = (pid: string, s: string): SubCategory[] =>
  s.split(' ').filter(Boolean).map((x) => {
    const [id, name, icon] = x.split(':');
    return { id: `${pid}-${id}`, name, icon };
  });
const c = (kind: Kind, id: string, name: string, icon: string, children = ''): Category => ({ id, name, icon, kind, children: subs(id, children) });

/** icon 为 assets/img 下的文件名，或直接使用 emoji */
export const defaultCategories = (): Category[] => [
  c('expense', 'food', '餐饮', 'c-food', 'fast:快餐:s-fast bbq:烧烤:s-bbq hotpot:火锅:s-hotpot milktea:奶茶:s-milktea coffee:咖啡:s-coffee drink:饮品:s-drink dessert:甜品:s-dessert fruit:水果:s-fruit snack:零食:s-snack cook:做饭食材:s-ingredient'),
  c('expense', 'shop', '购物', 'c-shop', 'daily:生活用品:s-daily clothes:服饰鞋包:s-clothes digital:数码电器:s-digital beauty:美妆护肤:s-beauty care:个护服务:s-care'),
  c('expense', 'traffic', '交通', 'c-traffic', 'taxi:打车租车:s-taxi metro:地铁公交:🚇 train:火车飞机:🚄 bike:共享单车:🚲 fuel:加油停车:⛽'),
  c('expense', 'house', '住房', 'c-house', 'rent:房租:🏠 power:水电燃气:💡 net:话费网费:📶 fix:维修家政:🔧'),
  c('expense', 'fun', '休闲娱乐', 'c-fun', 'travel:旅游度假:s-travel movie:电影演出:🎬 game:游戏:🎮 sport:运动健身:🏃'),
  c('expense', 'medical', '医疗健康', 'c-medical', 'drug:药品:💊 clinic:门诊:🏥'),
  c('expense', 'study', '学习办公', 'c-study', 'book:书籍:📚 course:课程:🎓 tool:办公用品:📎'),
  c('expense', 'pet', '宠物', 'c-pet', 'food:宠物食品:🦴 care:宠物护理:🛁'),
  c('expense', 'baby', '母婴', 'c-baby', 'milk:奶粉辅食:🍼 toy:玩具:🧸'),
  c('expense', 'money', '资金往来', 'c-money', 'repay:还款:s-repay gift:红包礼金:🧧 lend:借出:🤝'),
  c('expense', 'insure', '保险理财', 'c-insure', 'ins:保险:☂️ loss:理财亏损:📉'),
  c('expense', 'other', '其他支出', 'c-other'),
  c('income', 'job', '职业收入', 'i-job', 'salary:工资:💼 bonus:奖金:🏆 part:兼职:🧑‍💻'),
  c('income', 'biz', '经营收入', 'i-biz', 'sale:销售:🛒 service:服务:🛎️ rent:租金:🏘️'),
  c('income', 'iinsure', '保险理财', 'i-insure', 'interest:利息:💹 dividend:分红:💰 claim:理赔:🧾'),
  c('income', 'imoney', '资金往来', 'i-money', 'gift:红包:🧧 back:收回借款:🤝 refund:报销:🧾 xfer:他人转账:💸'),
  c('income', 'second', '二手买卖', 'i-second'),
  c('income', 'luck', '好运收入', 'i-luck', 'lottery:中奖:🎉 cash:返现:💴'),
  c('income', 'living', '生活费', 'i-living'),
  c('income', 'iother', '其他收入', 'i-other'),
];

const KEYWORDS: [RegExp, string, string?][] = [
  [/奶茶|喜茶|奈雪|茶百道/, 'food', 'milktea'], [/咖啡|瑞幸|星巴克|拿铁/, 'food', 'coffee'], [/火锅|海底捞/, 'food', 'hotpot'],
  [/烧烤|烤串/, 'food', 'bbq'], [/水果|西瓜|苹果|葡萄/, 'food', 'fruit'], [/零食|薯片/, 'food', 'snack'], [/蛋糕|甜品/, 'food', 'dessert'],
  [/肯德基|麦当劳|汉堡|快餐/, 'food', 'fast'], [/饮料|可乐|果汁/, 'food', 'drink'], [/买菜|食材|菜场/, 'food', 'cook'],
  [/早餐|午饭|午餐|晚饭|晚餐|早饭|夜宵|外卖|吃|面|饭/, 'food'],
  [/打车|滴滴|出租/, 'traffic', 'taxi'], [/地铁|公交/, 'traffic', 'metro'], [/高铁|火车|机票|飞机/, 'traffic', 'train'], [/单车|骑行/, 'traffic', 'bike'], [/加油|停车/, 'traffic', 'fuel'],
  [/房租/, 'house', 'rent'], [/水费|电费|燃气/, 'house', 'power'], [/话费|网费/, 'house', 'net'],
  [/电影|演出|演唱会/, 'fun', 'movie'], [/游戏/, 'fun', 'game'], [/健身|运动/, 'fun', 'sport'], [/旅游|酒店|门票/, 'fun', 'travel'],
  [/药|感冒/, 'medical', 'drug'], [/医院|看病|挂号/, 'medical', 'clinic'], [/书/, 'study', 'book'], [/课/, 'study', 'course'],
  [/猫|狗|宠物/, 'pet'], [/衣服|鞋|裤|裙|包包/, 'shop', 'clothes'], [/手机|电脑|耳机|数码/, 'shop', 'digital'], [/护肤|口红|化妆/, 'shop', 'beauty'], [/纸巾|洗衣液|日用/, 'shop', 'daily'],
  [/买|购|淘宝|京东|超市/, 'shop'], [/还款/, 'money', 'repay'],
];
const INCOME: [RegExp, string, string?][] = [
  [/工资|薪水|发薪/, 'job', 'salary'], [/奖金/, 'job', 'bonus'], [/兼职/, 'job', 'part'], [/利息/, 'iinsure', 'interest'],
  [/红包/, 'imoney', 'gift'], [/报销/, 'imoney', 'refund'], [/中奖/, 'luck', 'lottery'], [/返现/, 'luck', 'cash'], [/二手|闲鱼/, 'second'], [/生活费/, 'living'],
];
export const guessCategory = (text: string, kind: Kind): { cat: string; sub?: string } => {
  const hit = (kind === 'income' ? INCOME : KEYWORDS).find(([re]) => re.test(text));
  if (!hit) return { cat: kind === 'income' ? 'iother' : 'other' };
  return { cat: hit[1], sub: hit[2] && `${hit[1]}-${hit[2]}` };
};
