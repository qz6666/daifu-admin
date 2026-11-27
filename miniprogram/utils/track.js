/**
 * 埋点上报
 *
 * 设计要点：
 *  1. 攒批 + 定时上报，避免每次点击都发请求
 *  2. 上报失败静默忽略，绝不影响业务
 *  3. 离线时缓存在本地，下次联网补发（最多留 200 条）
 */
const api = require('./api');

const QUEUE_KEY = 'df_track_queue';
const MAX_QUEUE = 200;
const FLUSH_DELAY = 2000;

let queue = [];
let timer = null;
let flushing = false;

/* 当前用户身份（演示环境固定一个，真实项目来自 wx.login 换取的 openid） */
const USER = {
  uid: 'u1008',
  nick: '演示用户',
  avatar: '🌙'
};

function loadQueue() {
  try {
    const raw = wx.getStorageSync(QUEUE_KEY);
    if (Array.isArray(raw)) return raw;
  } catch (e) { /* 忽略 */ }
  return [];
}

function saveQueue() {
  try {
    wx.setStorageSync(QUEUE_KEY, queue.slice(-MAX_QUEUE));
  } catch (e) { /* 忽略 */ }
}

function flush() {
  if (flushing || !queue.length) return;
  flushing = true;

  const batch = queue.slice(0, 50);
  api.track(batch).then(() => {
    queue = queue.slice(batch.length);
    saveQueue();
    flushing = false;
    if (queue.length) scheduleFlush();
  }).catch(() => {
    /* 失败就留着，下次再试 */
    flushing = false;
  });
}

function scheduleFlush() {
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    flush();
  }, FLUSH_DELAY);
}

/**
 * 记录一个事件
 * @param {string} type enter|view_page|view_product|add_cart|submit_order|pay_success|leave
 * @param {object} extra { page, productId, productName, price }
 */
function track(type, extra) {
  const e = Object.assign({
    uid: USER.uid,
    nick: USER.nick,
    avatar: USER.avatar,
    type: type,
    page: 'home',
    ts: Date.now()
  }, extra || {});

  queue.push(e);
  if (queue.length > MAX_QUEUE) queue = queue.slice(-MAX_QUEUE);
  saveQueue();
  scheduleFlush();
}

/* 进入页面时统一调用：上报一次 view_page，同时把页面名带上 */
function trackPage(page, extra) {
  track('view_page', Object.assign({ page: page }, extra || {}));
}

/* 进入小程序（每个会话一次） */
function trackEnter() {
  track('enter', { page: 'home' });
}

module.exports = {
  track,
  trackPage,
  trackEnter,
  flush,
  USER
};
