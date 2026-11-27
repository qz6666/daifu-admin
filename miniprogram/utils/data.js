/**
 * 商品 / 分类 / 支付方式 数据
 * 演示数据，全部本地，不含任何真实支付能力
 */

const SEED_PRODUCTS = [
  { id: 'p1', img: '/images/products/p1.png', emoji: '🎁', name: '心意礼盒 · 一份小小惊喜', desc: '含贺卡 + 精美包装', price: 399.0, old: 499, sold: 1286, tag: '热销', cat: 'gift', on: true },
  { id: 'p2', img: '/images/products/p2.png', emoji: '🍰', name: '双层芝士蛋糕 6 寸', desc: '当日现做 · 冷链配送', price: 168.0, old: 218, sold: 942, tag: '新', cat: 'food', on: true },
  { id: 'p3', img: '/images/products/p3.png', emoji: '💐', name: '香槟玫瑰 11 支花束', desc: '含手提礼袋', price: 239.0, old: 299, sold: 671, tag: '', cat: 'gift', on: true },
  { id: 'p4', img: '/images/products/p4.png', emoji: '🍜', name: '招牌牛肉面 · 双人套餐', desc: '含小菜两份', price: 58.0, old: 78, sold: 3120, tag: '热销', cat: 'food', on: true },
  { id: 'p5', img: '/images/products/p5.png', emoji: '🎫', name: '电影通兑券 · 2 张', desc: '全国影院通用', price: 89.0, old: 120, sold: 2088, tag: '', cat: 'ticket', on: true },
  { id: 'p6', img: '/images/products/p6.png', emoji: '🧸', name: '毛绒玩偶 40cm', desc: '柔软亲肤面料', price: 129.0, old: 169, sold: 486, tag: '', cat: 'gift', on: true },
  { id: 'p7', img: '/images/products/p7.png', emoji: '☕', name: '手冲咖啡礼盒', desc: '3 种风味豆', price: 199.0, old: 259, sold: 733, tag: '新品', cat: 'food', on: true },
  { id: 'p8', img: '/images/products/p8.png', emoji: '🍱', name: '日式便当 · 豪华版', desc: '含汤品与甜品', price: 76.0, old: 98, sold: 1590, tag: '', cat: 'food', on: true },
  { id: 'p9', img: '/images/products/p9.png', emoji: '🎈', name: '生日气球装饰套装', desc: '含打气筒', price: 45.0, old: 68, sold: 322, tag: '', cat: 'gift', on: true },
  { id: 'p10', img: '/images/products/p10.png', emoji: '🍫', name: '比利时巧克力礼盒', desc: '24 粒装', price: 158.0, old: 198, sold: 867, tag: '', cat: 'food', on: true },
  { id: 'p11', img: '/images/products/p11.png', emoji: '🎟️', name: '景区门票 · 双人', desc: '含讲解服务', price: 218.0, old: 280, sold: 205, tag: '', cat: 'ticket', on: true },
  { id: 'p12', img: '/images/products/p12.png', emoji: '🛍️', name: '商场通用购物卡 200 元', desc: '实体卡顺丰包邮', price: 200.0, old: 200, sold: 1103, tag: '', cat: 'gift', on: true }
];

const CATS = [
  { id: 'all', name: '全部' },
  { id: 'food', name: '美食外卖' },
  { id: 'gift', name: '礼物鲜花' },
  { id: 'ticket', name: '票券卡券' }
];

const PAY_METHODS = [
  { id: 'wechat', name: '微信支付', desc: '推荐使用 · 安全快捷', ico: '💬', color: '#07c160' },
  { id: 'alipay', name: '支付宝', desc: '支持花呗分期', ico: '🔷', color: '#1677ff' },
  { id: 'balance', name: '余额支付', desc: '当前余额 ¥1,286.50', ico: '💰', color: '#ff9500' }
];

const SPECS = ['标准版', '豪华版 +¥50', '送礼包装 +¥20'];
const SPEC_EXTRA = [0, 50, 20];

/** 演示订单 */
function seedOrders() {
  const mk = (no, emoji, title, pid, amount, status, time, payName, user, to, note) =>
    ({ no, emoji, title, img: pid ? ('/images/products/' + pid + '.png') : '', productId: pid || '', amount, status, time, payName, user, to, note });
  return [
    mk('202611271340011234', '🎁', '心意礼盒 · 一份小小惊喜', 'p1', 399.0, 'paid', '2026-11-27 13:40', '微信支付', '小鹿', '阿哲', '天冷了，记得吃热乎的～'),
    mk('202611271339120087', '🍰', '双层芝士蛋糕 6 寸', 'p2', 168.0, 'wait', '2026-11-27 13:39', '', '演示用户', '小林', '生日快乐！'),
    mk('202611271338450032', '💐', '香槟玫瑰 11 支花束', 'p3', 239.0, 'paid', '2026-11-27 13:38', '支付宝', '阿May', '小陈', ''),
    mk('202611271337100741', '🍜', '招牌牛肉面 · 双人套餐', 'p4', 58.0, 'paid', '2026-11-27 13:37', '微信支付', '老王', '老李', '一起吃'),
    mk('202611271335020019', '🎫', '电影通兑券 · 2 张', 'p5', 89.0, 'closed', '2026-11-27 13:35', '', '演示用户', '小周', ''),
    mk('202611271332180055', '🧸', '毛绒玩偶 40cm', 'p6', 129.0, 'paid', '2026-11-27 13:32', '余额支付', '小鹿', '妹妹', ''),
    mk('202611271330400211', '☕', '手冲咖啡礼盒', 'p7', 199.0, 'refund', '2026-11-27 13:30', '微信支付', '阿哲', '同事', '退款已处理'),
    mk('202611271328050178', '🍱', '日式便当 · 豪华版', 'p8', 76.0, 'paid', '2026-11-27 13:28', '支付宝', '演示用户', '朋友', '')
  ];
}

module.exports = {
  SEED_PRODUCTS, CATS, PAY_METHODS, SPECS, SPEC_EXTRA, seedOrders
};
