/**
 * 种子数据：模拟 8 个用户过去 7 天的行为与订单
 * 让后台一打开就有真实感，不用等你自己点
 */
const store = require('./store');

const PRODUCTS = [
  { id: 'p1', img: '/images/products/p1.png', emoji: '🎁', name: '心意礼盒 · 一份小小惊喜', desc: '含贺卡 + 精美包装', price: 399, old: 499, sold: 1286, tag: '热销', cat: 'gift', on: true },
  { id: 'p2', img: '/images/products/p2.png', emoji: '🍰', name: '双层芝士蛋糕 6 寸', desc: '当日现做 · 冷链配送', price: 168, old: 218, sold: 942, tag: '新', cat: 'food', on: true },
  { id: 'p3', img: '/images/products/p3.png', emoji: '💐', name: '香槟玫瑰 11 支花束', desc: '含手提礼袋', price: 239, old: 299, sold: 671, tag: '', cat: 'gift', on: true },
  { id: 'p4', img: '/images/products/p4.png', emoji: '🍜', name: '招牌牛肉面 · 双人套餐', desc: '含小菜两份', price: 58, old: 78, sold: 3120, tag: '热销', cat: 'food', on: true },
  { id: 'p5', img: '/images/products/p5.png', emoji: '🎫', name: '电影通兑券 · 2 张', desc: '全国影院通用', price: 89, old: 120, sold: 2088, tag: '', cat: 'ticket', on: true },
  { id: 'p6', img: '/images/products/p6.png', emoji: '🧸', name: '毛绒玩偶 40cm', desc: '柔软亲肤面料', price: 129, old: 169, sold: 486, tag: '', cat: 'gift', on: true },
  { id: 'p7', img: '/images/products/p7.png', emoji: '☕', name: '手冲咖啡礼盒', desc: '3 种风味豆', price: 199, old: 259, sold: 733, tag: '新品', cat: 'food', on: true },
  { id: 'p8', img: '/images/products/p8.png', emoji: '🍱', name: '日式便当 · 豪华版', desc: '含汤品与甜品', price: 76, old: 98, sold: 1590, tag: '', cat: 'food', on: true },
  { id: 'p9', img: '/images/products/p9.png', emoji: '🎈', name: '生日气球装饰套装', desc: '含打气筒', price: 45, old: 68, sold: 322, tag: '', cat: 'gift', on: true },
  { id: 'p10', img: '/images/products/p10.png', emoji: '🍫', name: '比利时巧克力礼盒', desc: '24 粒装', price: 158, old: 198, sold: 867, tag: '', cat: 'food', on: true },
  { id: 'p11', img: '/images/products/p11.png', emoji: '🎟️', name: '景区门票 · 双人', desc: '含讲解服务', price: 218, old: 280, sold: 205, tag: '', cat: 'ticket', on: true },
  { id: 'p12', img: '/images/products/p12.png', emoji: '🛍️', name: '商场通用购物卡 200 元', desc: '实体卡顺丰包邮', price: 200, old: 200, sold: 1103, tag: '', cat: 'gift', on: true }
];

const USERS = [
  { uid: 'u1001', nick: '小鹿', avatar: '🦌', city: '杭州', device: 'iPhone 15', joinDaysAgo: 32 },
  { uid: 'u1002', nick: '阿哲', avatar: '🐻', city: '上海', device: 'iPhone 14', joinDaysAgo: 28 },
  { uid: 'u1003', nick: '阿May', avatar: '🐰', city: '深圳', device: 'Xiaomi 14', joinDaysAgo: 21 },
  { uid: 'u1004', nick: '老王', avatar: '🐯', city: '成都', device: 'Huawei Mate60', joinDaysAgo: 18 },
  { uid: 'u1005', nick: '小林', avatar: '🐨', city: '北京', device: 'iPhone 13', joinDaysAgo: 12 },
  { uid: 'u1006', nick: '小陈', avatar: '🦊', city: '广州', device: 'OPPO Find X', joinDaysAgo: 9 },
  { uid: 'u1007', nick: '小周', avatar: '🐼', city: '武汉', device: 'vivo X100', joinDaysAgo: 5 },
  { uid: 'u1008', nick: '演示用户', avatar: '🌙', city: '南京', device: 'iPhone 15 Pro', joinDaysAgo: 2 }
];

const PAGES_POOL = ['home', 'detail', 'cashier', 'success', 'poster', 'orders', 'me', 'share'];
const PAGE_NAMES = {
  home: '首页', detail: '商品详情', cashier: '收银台', success: '支付成功',
  poster: '分享海报', orders: '我的订单', me: '我的', share: '代付落地页'
};

function pad2(x) { return String(x).padStart(2, '0'); }
function fmt(d) {
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) +
    ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
}
function dayKey(d) {
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}
function rand(n) { return Math.floor(Math.random() * n); }
function pick(arr) { return arr[rand(arr.length)]; }

function genNo(d) {
  return '' + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) +
    pad2(d.getHours()) + pad2(d.getMinutes()) + pad2(d.getSeconds()) + rand(9000) + 1000;
}

function seed() {
  const now = new Date();
  const events = [];
  const orders = [];

  /* ---- 7 天行为事件 ---- */
  for (let dayAgo = 6; dayAgo >= 0; dayAgo--) {
    /* 每天活跃用户数不同，周末多一些 */
    const base = dayAgo === 0 ? 4 : 3 + rand(4);
    const activeCount = Math.min(USERS.length, base);
    const shuffled = USERS.slice().sort(() => Math.random() - 0.5).slice(0, activeCount);

    shuffled.forEach((u, ui) => {
      /* 当天访问时段：10 点 - 22 点 */
      const baseHour = 10 + rand(12);
      let t = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayAgo,
        baseHour, rand(60), rand(60));

      /* 每个人当天走到漏斗的哪一步：这是漏斗有区分度的关键 */
      const depth = Math.random();
      /* depth < 0.20 只看首页就离开
         0.20-0.50 浏览商品
         0.50-0.70 加购
         0.70-0.85 提交订单
         0.85-1.00 支付成功 */
      let maxStep;
      if (depth < 0.20) maxStep = 0;       // 只进首页
      else if (depth < 0.50) maxStep = 1;  // 浏览商品
      else if (depth < 0.70) maxStep = 2;  // 加购
      else if (depth < 0.85) maxStep = 3;  // 提交订单
      else maxStep = 4;                    // 支付成功

      const n = 3 + rand(8);
      let browsing = null;

      for (let i = 0; i < n; i++) {
        t = new Date(t.getTime() + (30 + rand(240)) * 1000);
        if (t > now) break;

        let type, page, extra = {};

        if (i === 0) {
          type = 'enter'; page = 'home';
        } else {
          /* 在 maxStep 允许的范围内随机选一个动作，越往后概率越低 */
          const r = Math.random();
          if (maxStep === 0) {
            /* 只逛首页 */
            type = r < 0.75 ? 'view_page' : 'leave';
            page = r < 0.75 ? 'home' : 'home';
          } else if (maxStep === 1) {
            if (r < 0.55) {
              type = 'view_product';
              const p = pick(PRODUCTS);
              browsing = p; page = 'detail';
              extra = { productId: p.id, productName: p.name, price: p.price };
            } else {
              type = 'view_page'; page = pick(['home', 'me', 'orders']);
            }
          } else if (maxStep === 2) {
            if (r < 0.42) {
              type = 'view_product';
              const p = pick(PRODUCTS);
              browsing = p; page = 'detail';
              extra = { productId: p.id, productName: p.name, price: p.price };
            } else if (r < 0.78) {
              type = 'add_cart';
              const p = browsing || pick(PRODUCTS);
              browsing = p; page = 'detail';
              extra = { productId: p.id, productName: p.name, price: p.price };
            } else {
              type = 'view_page'; page = pick(['home', 'me']);
            }
          } else if (maxStep === 3) {
            if (r < 0.30) {
              type = 'view_product';
              const p = pick(PRODUCTS);
              browsing = p; page = 'detail';
              extra = { productId: p.id, productName: p.name, price: p.price };
            } else if (r < 0.55) {
              type = 'add_cart';
              const p = browsing || pick(PRODUCTS);
              browsing = p; page = 'detail';
              extra = { productId: p.id, productName: p.name, price: p.price };
            } else if (r < 0.80) {
              type = 'submit_order';
              const p = browsing || pick(PRODUCTS);
              page = 'cashier';
              extra = { productId: p.id, productName: p.name, price: p.price };
            } else {
              type = 'view_page'; page = pick(['home', 'orders']);
            }
          } else {
            /* maxStep === 4：走到支付 */
            if (r < 0.25) {
              type = 'view_product';
              const p = pick(PRODUCTS);
              browsing = p; page = 'detail';
              extra = { productId: p.id, productName: p.name, price: p.price };
            } else if (r < 0.45) {
              type = 'add_cart';
              const p = browsing || pick(PRODUCTS);
              browsing = p; page = 'detail';
              extra = { productId: p.id, productName: p.name, price: p.price };
            } else if (r < 0.65) {
              type = 'submit_order';
              const p = browsing || pick(PRODUCTS);
              page = 'cashier';
              extra = { productId: p.id, productName: p.name, price: p.price };
            } else if (r < 0.82) {
              type = 'pay_success'; page = 'success';
              extra = { productId: (browsing || {}).id || '', productName: (browsing || {}).name || '', price: (browsing || {}).price || 0 };
            } else {
              type = 'view_page'; page = pick(['home', 'poster', 'orders']);
            }
          }
        }

        events.push({
          id: 'e' + (events.length + 1),
          uid: u.uid,
          nick: u.nick,
          avatar: u.avatar,
          type,
          page,
          pageName: PAGE_NAMES[page] || page,
          ts: t.getTime(),
          time: fmt(t),
          day: dayKey(t),
          ...extra
        });
      }

      /* ---- 只有走到第 4 步的用户才产生「已支付」订单 ---- */
      if (maxStep === 4) {
        const p = browsing || pick(PRODUCTS);
        const qty = 1 + rand(2);
        const specExtra = pick([0, 0, 50, 20]);
        const amount = (p.price + specExtra) * qty;
        const ot = new Date(t.getTime() + (60 + rand(600)) * 1000);
        orders.push({
          no: genNo(ot),
          uid: u.uid,
          nick: u.nick,
          avatar: u.avatar,
          title: p.name,
          emoji: p.emoji,
          img: p.img || ('/images/products/' + p.id + '.png'),
          productId: p.id,
          amount,
          qty,
          spec: specExtra === 50 ? '豪华版 +¥50' : specExtra === 20 ? '送礼包装 +¥20' : '标准版',
          status: 'paid',
          time: fmt(ot),
          ts: ot.getTime(),
          day: dayKey(ot),
          payName: pick(['微信支付', '支付宝', '余额支付']),
          to: pick(['阿哲', '小林', '小陈', '妹妹', '同事', '朋友']),
          note: pick(['', '', '', '生日快乐！', '天冷了，记得吃热乎的～', '一起吃'])
        });
      } else if (maxStep === 3) {
        /* 提交了但没付：待付款或已关闭 */
        const p = browsing || pick(PRODUCTS);
        const qty = 1 + rand(2);
        const specExtra = pick([0, 0, 50, 20]);
        const amount = (p.price + specExtra) * qty;
        const ot = new Date(t.getTime() + (60 + rand(600)) * 1000);
        orders.push({
          no: genNo(ot),
          uid: u.uid,
          nick: u.nick,
          avatar: u.avatar,
          title: p.name,
          emoji: p.emoji,
          img: p.img || ('/images/products/' + p.id + '.png'),
          productId: p.id,
          amount,
          qty,
          spec: specExtra === 50 ? '豪华版 +¥50' : specExtra === 20 ? '送礼包装 +¥20' : '标准版',
          status: Math.random() < 0.65 ? 'wait' : 'closed',
          time: fmt(ot),
          ts: ot.getTime(),
          day: dayKey(ot),
          payName: '',
          to: pick(['阿哲', '小林', '小陈', '妹妹', '同事', '朋友']),
          note: pick(['', '', '生日快乐！', '一起吃'])
        });
      }
    });
  }

  /* 按时间排序 */
  events.sort((a, b) => a.ts - b.ts);
  orders.sort((a, b) => b.ts - a.ts);

  const users = USERS.map(u => {
    const d = new Date(now.getTime() - u.joinDaysAgo * 86400000);
    return {
      ...u,
      joinTime: fmt(d),
      joinTs: d.getTime()
    };
  });

  store.write('products', PRODUCTS);
  store.write('users', users);
  store.write('events', events);
  store.write('orders', orders);

  console.log('[seed] users=%d events=%d orders=%d', users.length, events.length, orders.length);
  return { users, events, orders, products: PRODUCTS };
}

module.exports = { seed, PRODUCTS, USERS, PAGE_NAMES };
