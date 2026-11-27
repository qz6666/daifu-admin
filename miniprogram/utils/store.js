/**
 * 公共工具：存储、格式化、订单号、主题读写
 * 全部走 wx.getStorageSync / wx.setStorageSync，本地持久化
 */

const { getTheme } = require('./themes');
const { SEED_PRODUCTS, seedOrders } = require('./data');

const K_THEME = 'df_theme';
const K_GOODS = 'df_goods';
const K_ORDERS = 'df_orders';
const K_LAYOUT = 'df_layout';

/* ---------- 主题 ---------- */
function getThemeId() {
  try {
    return wx.getStorageSync(K_THEME) || 'alipay';
  } catch (e) {
    return 'alipay';
  }
}

function setThemeId(id) {
  try { wx.setStorageSync(K_THEME, id); } catch (e) { /* 忽略 */ }
}

function theme() {
  return getTheme(getThemeId());
}

/* ---------- 布局 ---------- */
function getLayout() {
  try { return wx.getStorageSync(K_LAYOUT) || 'grid'; } catch (e) { return 'grid'; }
}
function setLayout(v) {
  try { wx.setStorageSync(K_LAYOUT, v); } catch (e) { /* 忽略 */ }
}

/* ---------- 商品 ---------- */
function getGoods() {
  try {
    const raw = wx.getStorageSync(K_GOODS);
    if (raw && Array.isArray(raw) && raw.length) return raw;
  } catch (e) { /* 落到种子 */ }
  return SEED_PRODUCTS.map(p => Object.assign({}, p));
}

function saveGoods(list) {
  try { wx.setStorageSync(K_GOODS, list); return true; } catch (e) { return false; }
}

function resetGoods() {
  const seed = SEED_PRODUCTS.map(p => Object.assign({}, p));
  saveGoods(seed);
  return seed;
}

function getGoodsById(id) {
  return getGoods().find(p => p.id === id) || null;
}

function onSaleGoods(cat) {
  let list = getGoods().filter(p => p.on !== false);
  if (cat && cat !== 'all') list = list.filter(p => p.cat === cat);
  return list;
}

/* ---------- 订单 ---------- */
function getOrders() {
  try {
    const raw = wx.getStorageSync(K_ORDERS);
    if (raw && Array.isArray(raw) && raw.length) return raw;
  } catch (e) { /* 落到种子 */ }
  const seed = seedOrders();
  try { wx.setStorageSync(K_ORDERS, seed); } catch (e) { /* 忽略 */ }
  return seed;
}

function saveOrders(list) {
  try { wx.setStorageSync(K_ORDERS, list); return true; } catch (e) { return false; }
}

function addOrder(o) {
  const list = getOrders();
  list.unshift(o);
  saveOrders(list);
  return list;
}

function getOrderByNo(no) {
  return getOrders().find(o => o.no === no) || null;
}

function updateOrder(no, patch) {
  const list = getOrders();
  const i = list.findIndex(o => o.no === no);
  if (i < 0) return null;
  list[i] = Object.assign({}, list[i], patch);
  saveOrders(list);
  return list[i];
}

/* ---------- 格式化 ---------- */
function money(n) {
  const v = Number(n) || 0;
  return '¥' + v.toFixed(2);
}

function pad2(x) { return String(x).padStart(2, '0'); }

function nowStr() {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function orderNo() {
  const d = new Date();
  const r = Math.floor(Math.random() * 9000 + 1000);
  return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}${pad2(d.getHours())}${pad2(d.getMinutes())}${pad2(d.getSeconds())}${r}`;
}

function toast(title, icon) {
  wx.showToast({ title, icon: icon || 'none', duration: 1800 });
}

const STATUS_MAP = {
  paid: { text: '已支付', cls: 'st-done' },
  wait: { text: '待付款', cls: 'st-wait' },
  closed: { text: '已关闭', cls: 'st-closed' },
  refund: { text: '已退款', cls: 'st-refund' }
};

module.exports = {
  K_THEME, K_GOODS, K_ORDERS, K_LAYOUT,
  getThemeId, setThemeId, theme,
  getLayout, setLayout,
  getGoods, saveGoods, resetGoods, getGoodsById, onSaleGoods,
  getOrders, saveOrders, addOrder, getOrderByNo, updateOrder,
  money, nowStr, orderNo, toast, STATUS_MAP, pad2
};
