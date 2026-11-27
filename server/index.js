/**
 * 代付系统 · 演示服务端
 * 零依赖，只用 Node 原生 http / fs
 *
 * 职责：
 *  1. 给小程序提供 API（商品、下单、埋点）
 *  2. 给管理后台提供统计 API（UV/PV/漏斗/趋势/用户轨迹）
 *  3. 托管管理后台静态页面
 *
 * ⚠️ 这是演示服务端，不接任何真实支付。订单状态由本地模拟产生。
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const store = require('./store');
const { seed, PRODUCTS, PAGE_NAMES } = require('./seed');
const auth = require('./auth');
const ratelimit = require('./ratelimit');

const PORT = Number(process.env.PORT) || 3000;
/* 生产部署建议 HOST=0.0.0.0（默认），只本机调试可设 127.0.0.1 */
const HOST = process.env.HOST || '0.0.0.0';
const IS_PROD = process.env.NODE_ENV === 'production';
/* 反代层数，用于信任 X-Forwarded-For */
const TRUST_PROXY = process.env.TRUST_PROXY === '1';
const ROOT = path.join(__dirname, '..');
const ADMIN_DIR = path.join(ROOT, 'admin');
const MP_DIR = path.join(ROOT, 'miniprogram');
/* 上传目录
   优先级：UPLOAD_DIR > DATA_DIR/uploads > admin/uploads
   这样云平台只配 DATA_DIR 一个变量，上传目录自动跟着走 */
const UPLOAD_DIR = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : process.env.DATA_DIR
    ? path.join(path.resolve(process.env.DATA_DIR), 'uploads')
    : path.join(ROOT, 'admin', 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
console.log('[server] 上传目录:', UPLOAD_DIR);

/* ================= 初始化 ================= */
function ensureData() {
  const users = store.read('users', null);
  if (!users || !users.length) {
    console.log('[init] 首次启动，生成种子数据…');
    seed();
  }
}
/* 云平台：先从环境变量恢复数据快照（如果有） */
try {
  require('../tools/snapshot').restoreOnBoot();
} catch (e) {
  console.warn('[snapshot] 模块加载失败:', e.message);
}

ensureData();

/* 首次启动生成超管账号，密码打印在控制台 */
const INIT_ACCOUNT = auth.ensureDefaultOwner();

/* ================= 工具 ================= */
function json(res, code, data) {
  const body = JSON.stringify(data);
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readBody(req, limit) {
  const MAX = limit || (8 * 1024 * 1024);   /* 默认 8MB，够放 base64 图片 */
  return new Promise((resolve) => {
    let buf = '';
    let tooBig = false;
    req.on('data', (c) => {
      if (tooBig) return;
      buf += c;
      if (buf.length > MAX) {
        tooBig = true;
        buf = '';
      }
    });
    req.on('end', () => {
      if (tooBig) { resolve({ __tooBig: true }); return; }
      try { resolve(JSON.parse(buf || '{}')); }
      catch (e) { resolve({}); }
    });
    req.on('error', () => resolve({}));
  });
}

function pad2(x) { return String(x).padStart(2, '0'); }
function fmt(d) {
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) +
    ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
}
function dayKey(d) {
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}
function today() { return dayKey(new Date()); }
function daysAgo(n) {
  return dayKey(new Date(Date.now() - n * 86400000));
}

/* ================= 鉴权辅助 ================= */
/* 取真实客户端 IP：反代后要用 X-Forwarded-For */
function clientIp(req) {
  const xff = req.headers['x-forwarded-for'];
  if (xff) {
    /* 取第一个（最原始的客户端） */
    const first = String(xff).split(',')[0].trim();
    if (first) return first;
  }
  const real = req.headers['x-real-ip'];
  if (real) return String(real).trim();

  const ip = req.socket && (req.socket.remoteAddress || '');
  /* ::ffff:1.2.3.4 → 1.2.3.4 */
  return String(ip).replace(/^::ffff:/, '') || 'unknown';
}

function currentUser(req) {
  const token = auth.tokenFromReq(req);
  return auth.getSession(token);
}

function setCookie(res, name, value, maxAgeSec) {
  const parts = [
    name + '=' + encodeURIComponent(value),
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=' + (maxAgeSec || 0)
  ];
  const prev = res.getHeader('Set-Cookie');
  const list = prev ? (Array.isArray(prev) ? prev : [prev]) : [];
  list.push(parts.join('; '));
  res.setHeader('Set-Cookie', list);
}

/* 返回 null 表示通过，否则返回已发送的响应 */
function requirePerm(req, res, perm) {
  const user = currentUser(req);
  if (!user) {
    json(res, 401, { ok: false, error: '未登录', needLogin: true });
    return false;
  }
  if (perm && !auth.can(user, perm)) {
    json(res, 403, { ok: false, error: '没有权限执行此操作' });
    return false;
  }
  return true;
}

/* ================= 实时事件（SSE） ================= */
const sseClients = new Set();

function broadcast(event) {
  const payload = 'data: ' + JSON.stringify(event) + '\n\n';
  sseClients.forEach((res) => {
    try { res.write(payload); } catch (e) { sseClients.delete(res); }
  });
}

/* ================= 埋点写入 ================= */
function recordEvent(ev) {
  const events = store.read('events', []);
  const now = new Date(ev.ts || Date.now());
  const item = {
    id: 'e' + (events.length + 1),
    uid: ev.uid || 'anonymous',
    nick: ev.nick || '游客',
    avatar: ev.avatar || '👤',
    type: ev.type || 'view_page',
    page: ev.page || 'home',
    pageName: PAGE_NAMES[ev.page] || ev.page || '未知',
    ts: now.getTime(),
    time: fmt(now),
    day: dayKey(now),
    productId: ev.productId || '',
    productName: ev.productName || '',
    price: ev.price || 0
  };
  events.push(item);
  store.write('events', events);
  broadcast({ kind: 'event', data: item });
  return item;
}

/* ================= 统计计算 ================= */
function buildStats(rangeDays) {
  const events = store.read('events', []);
  const orders = store.read('orders', []);
  const users = store.read('users', []);
  const products = store.read('products', PRODUCTS);

  const from = Date.now() - (rangeDays - 1) * 86400000;
  const fromDay = dayKey(new Date(from));

  const inRange = (x) => x.day >= fromDay;

  const evs = events.filter(inRange);
  const ords = orders.filter(inRange);

  /* --- 基础指标 --- */
  const todayK = today();
  const todayEvs = events.filter(e => e.day === todayK);
  const todayOrds = orders.filter(o => o.day === todayK);

  const uvToday = new Set(todayEvs.map(e => e.uid)).size;
  const pvToday = todayEvs.length;
  const paidToday = todayOrds.filter(o => o.status === 'paid');
  const gmvToday = paidToday.reduce((s, o) => s + o.amount, 0);

  /* --- 趋势（按天） --- */
  const trend = [];
  for (let i = rangeDays - 1; i >= 0; i--) {
    const dk = daysAgo(i);
    const de = events.filter(e => e.day === dk);
    const dor = orders.filter(o => o.day === dk);
    const paid = dor.filter(o => o.status === 'paid');
    trend.push({
      day: dk,
      label: dk.slice(5),
      uv: new Set(de.map(e => e.uid)).size,
      pv: de.length,
      orders: dor.length,
      paid: paid.length,
      gmv: Math.round(paid.reduce((s, o) => s + o.amount, 0) * 100) / 100
    });
  }

  /* --- 漏斗 ---
     口径：到达第 N 步的用户 = 有过第 N 步或更深步骤行为的用户（累积口径）
     这样不会出现「提交订单人数 > 加购人数」的负流失 */
  const STEP_OF = {
    enter: 0,
    view_page: 0,
    leave: 0,
    view_product: 1,
    add_cart: 2,
    submit_order: 3,
    pay_success: 4
  };
  /* 每个用户到达过的最深步骤 */
  const userDepth = {};
  evs.forEach(e => {
    const s = STEP_OF[e.type];
    if (s === undefined) return;
    if (userDepth[e.uid] === undefined || s > userDepth[e.uid]) {
      userDepth[e.uid] = s;
    }
  });
  /* 有已支付订单的用户，必然到达第 4 步 */
  ords.filter(o => o.status === 'paid').forEach(o => {
    userDepth[o.uid] = 4;
  });

  const depths = Object.values(userDepth);
  const funnel = [
    { step: '进入首页', users: depths.filter(d => d >= 0).length },
    { step: '浏览商品', users: depths.filter(d => d >= 1).length },
    { step: '加入购物车', users: depths.filter(d => d >= 2).length },
    { step: '提交订单', users: depths.filter(d => d >= 3).length },
    { step: '支付成功', users: depths.filter(d => d >= 4).length }
  ];
  const f0 = funnel[0].users || 1;
  funnel.forEach((f, i) => {
    f.rate = Math.round(f.users / f0 * 1000) / 10;
    f.dropRate = i === 0 ? 0 : Math.round((1 - f.users / (funnel[i - 1].users || 1)) * 1000) / 10;
  });

  /* --- 页面热度 --- */
  const pageMap = {};
  evs.forEach(e => {
    if (!pageMap[e.page]) pageMap[e.page] = { page: e.page, name: PAGE_NAMES[e.page] || e.page, pv: 0, users: new Set() };
    pageMap[e.page].pv++;
    pageMap[e.page].users.add(e.uid);
  });
  const pages = Object.values(pageMap)
    .map(p => ({ page: p.page, name: p.name, pv: p.pv, uv: p.users.size }))
    .sort((a, b) => b.pv - a.pv);

  /* --- 商品热度 --- */
  const prodMap = {};
  evs.filter(e => e.type === 'view_product' && e.productId).forEach(e => {
    if (!prodMap[e.productId]) {
      const p = products.find(x => x.id === e.productId) || {};
      prodMap[e.productId] = { id: e.productId, name: e.productName || p.name, emoji: p.emoji || '📦', views: 0, orders: 0, gmv: 0 };
    }
    prodMap[e.productId].views++;
  });
  ords.forEach(o => {
    if (prodMap[o.productId]) {
      prodMap[o.productId].orders++;
      if (o.status === 'paid') prodMap[o.productId].gmv += o.amount;
    }
  });
  const hotProducts = Object.values(prodMap)
    .map(p => ({ ...p, gmv: Math.round(p.gmv * 100) / 100 }))
    .sort((a, b) => b.views - a.views)
    .slice(0, 8);

  /* --- 用户列表（带汇总） --- */
  const userRows = users.map(u => {
    const ue = evs.filter(e => e.uid === u.uid);
    const uo = ords.filter(o => o.uid === u.uid);
    const paid = uo.filter(o => o.status === 'paid');
    const lastEv = ue.length ? ue[ue.length - 1] : null;
    return {
      uid: u.uid,
      nick: u.nick,
      avatar: u.avatar,
      city: u.city,
      device: u.device,
      joinTime: u.joinTime,
      pv: ue.length,
      orders: uo.length,
      paidOrders: paid.length,
      gmv: Math.round(paid.reduce((s, o) => s + o.amount, 0) * 100) / 100,
      lastActive: lastEv ? lastEv.time : '—',
      lastActiveTs: lastEv ? lastEv.ts : 0,
      lastPage: lastEv ? lastEv.pageName : '—',
      active: lastEv ? (Date.now() - lastEv.ts < 30 * 60000) : false
    };
  }).sort((a, b) => b.lastActiveTs - a.lastActiveTs);

  /* --- 实时事件流（最近 40 条） --- */
  const recent = events.slice(-40).reverse();

  return {
    range: rangeDays,
    today: {
      uv: uvToday, pv: pvToday,
      orders: todayOrds.length,
      paid: paidToday.length,
      gmv: Math.round(gmvToday * 100) / 100,
      convRate: pvToday ? Math.round(paidToday.length / pvToday * 1000) / 10 : 0
    },
    total: {
      users: users.length,
      events: events.length,
      orders: orders.length,
      paid: orders.filter(o => o.status === 'paid').length,
      gmv: Math.round(orders.filter(o => o.status === 'paid').reduce((s, o) => s + o.amount, 0) * 100) / 100
    },
    trend,
    funnel,
    pages,
    hotProducts,
    users: userRows,
    recent,
    /* 环形图/待支付统计要用到订单状态分布 */
    orders: ords.map(o => ({
      no: o.no, status: o.status, amount: o.amount,
      title: o.title, emoji: o.emoji, img: o.img, time: o.time
    })),
    orderStats: {
      all: ords.length,
      paid: ords.filter(o => o.status === 'paid').length,
      wait: ords.filter(o => o.status === 'wait').length,
      closed: ords.filter(o => o.status === 'closed').length,
      refund: ords.filter(o => o.status === 'refund').length
    }
  };
}

/* ================= 路由 ================= */
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

function serveFile(res, filePath) {
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': 'no-store'
    });
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  const parsed = new URL(req.url, 'http://127.0.0.1');
  const p = parsed.pathname;
  const q = Object.fromEntries(parsed.searchParams.entries());
  const method = req.method;

  /* CORS 预检 */
  if (method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS'
    });
    res.end();
    return;
  }

  try {
    /* ---------- 健康检查 ---------- */
    if (p === '/api/ping') {
      return json(res, 200, { ok: true, time: fmt(new Date()), version: '1.0.0' });
    }

    /* ---------- 登录 ---------- */
    if (p === '/api/login' && method === 'POST') {
      const body = await readBody(req);
      const ip = clientIp(req);
      const uname = String(body.username || '');

      /* 先看是否已被锁 */
      const st = ratelimit.check(ip, uname);
      if (st.locked) {
        const mins = Math.ceil(st.retryAfter / 60);
        return json(res, 429, {
          ok: false,
          error: st.reason + '，请 ' + mins + ' 分钟后再试',
          retryAfter: st.retryAfter
        });
      }

      const r = auth.login(uname, body.password);

      if (!r.ok) {
        const f = ratelimit.recordFail(ip, uname);
        if (f.locked) {
          return json(res, 429, {
            ok: false,
            error: '登录失败次数过多，请 15 分钟后再试',
            retryAfter: f.retryAfter
          });
        }
        /* 提示剩余次数（还剩 1-2 次时提醒，避免直接锁死让人困惑） */
        const tip = f.remaining <= 2 ? '（再错 ' + f.remaining + ' 次将锁定 15 分钟）' : '';
        return json(res, 401, { ok: false, error: r.error + tip });
      }

      /* 成功：清空失败记录 */
      ratelimit.recordSuccess(ip, uname);
      setCookie(res, 'df_token', r.token, 7 * 24 * 3600);
      return json(res, 200, { ok: true, token: r.token, user: r.user });
    }

    /* ---------- 登出 ---------- */
    if (p === '/api/logout' && method === 'POST') {
      const token = auth.tokenFromReq(req);
      if (token) auth.destroySession(token);
      setCookie(res, 'df_token', '', 0);
      return json(res, 200, { ok: true });
    }

    /* ---------- 当前登录用户 ---------- */
    if (p === '/api/me' && method === 'GET') {
      const u = currentUser(req);
      if (!u) return json(res, 401, { ok: false, error: '未登录', needLogin: true });
      return json(res, 200, {
        ok: true,
        user: {
          id: u.id, username: u.username, nick: u.nick, role: u.role,
          roleName: (auth.ROLES[u.role] || {}).name || u.role,
          perms: (auth.ROLES[u.role] || {}).perms || []
        }
      });
    }

    /* ---------- 改自己的密码 ---------- */
    if (p === '/api/me/password' && method === 'POST') {
      const u = currentUser(req);
      if (!u) return json(res, 401, { ok: false, error: '未登录', needLogin: true });
      const body = await readBody(req);
      if (!auth.verifyPassword(String(body.oldPassword || ''), u.salt, u.hash)) {
        return json(res, 400, { ok: false, error: '原密码不正确' });
      }
      if (!body.newPassword || String(body.newPassword).length < 6) {
        return json(res, 400, { ok: false, error: '新密码至少 6 位' });
      }
      const r = auth.updateAccount(u.id, { password: String(body.newPassword) });
      if (!r.ok) return json(res, 400, { ok: false, error: r.error });
      return json(res, 200, { ok: true, msg: '密码已修改，请重新登录' });
    }

    /* ---------- 角色列表 ---------- */
    if (p === '/api/admin/roles' && method === 'GET') {
      if (!requirePerm(req, res, 'accounts')) return;
      return json(res, 200, {
        ok: true,
        data: Object.keys(auth.ROLES).map(k => ({
          id: k, name: auth.ROLES[k].name,
          desc: auth.ROLES[k].desc, perms: auth.ROLES[k].perms
        }))
      });
    }

    /* ---------- 账号列表 ---------- */
    if (p === '/api/admin/accounts' && method === 'GET') {
      if (!requirePerm(req, res, 'accounts')) return;
      return json(res, 200, { ok: true, data: auth.listAccounts() });
    }

    /* ---------- 新建账号 ---------- */
    if (p === '/api/admin/accounts' && method === 'POST') {
      if (!requirePerm(req, res, 'accounts')) return;
      const body = await readBody(req);
      const r = auth.createAccount({
        username: body.username,
        password: body.password,
        nick: body.nick,
        role: body.role || 'viewer'
      });
      if (!r.ok) return json(res, 400, { ok: false, error: r.error });
      return json(res, 200, { ok: true, data: r.account });
    }

    /* ---------- 改账号（角色/昵称/密码/禁用） ---------- */
    if (p.startsWith('/api/admin/accounts/') && method === 'POST') {
      if (!requirePerm(req, res, 'accounts')) return;
      const id = decodeURIComponent(p.replace('/api/admin/accounts/', ''));
      const body = await readBody(req);
      const r = auth.updateAccount(id, body);
      if (!r.ok) return json(res, 400, { ok: false, error: r.error });
      return json(res, 200, { ok: true, data: r.account });
    }

    /* ---------- 删账号 ---------- */
    if (p.startsWith('/api/admin/accounts/') && method === 'DELETE') {
      if (!requirePerm(req, res, 'accounts')) return;
      const id = decodeURIComponent(p.replace('/api/admin/accounts/', ''));
      const me = currentUser(req);
      const r = auth.deleteAccount(id, me ? me.id : '');
      if (!r.ok) return json(res, 400, { ok: false, error: r.error });
      return json(res, 200, { ok: true });
    }

    /* ---------- 小程序：商品列表 ---------- */
    if (p === '/api/products' && method === 'GET') {
      const products = store.read('products', PRODUCTS);
      const list = q.all === '1' ? products : products.filter(x => x.on !== false);
      return json(res, 200, { ok: true, data: list });
    }

    /* ---------- 小程序：下单 ---------- */
    if (p === '/api/order' && method === 'POST') {
      const body = await readBody(req);
      const orders = store.read('orders', []);
      const now = new Date();
      const o = {
        no: body.no || ('' + now.getFullYear() + pad2(now.getMonth() + 1) + pad2(now.getDate()) +
          pad2(now.getHours()) + pad2(now.getMinutes()) + pad2(now.getSeconds()) + Math.floor(Math.random() * 9000 + 1000)),
        uid: body.uid || 'anonymous',
        nick: body.nick || '游客',
        avatar: body.avatar || '👤',
        title: body.title || '未知商品',
        emoji: body.emoji || '📦',
        img: body.img || '',
        productId: body.productId || '',
        amount: Number(body.amount) || 0,
        qty: Number(body.qty) || 1,
        spec: body.spec || '标准版',
        status: body.status || 'wait',
        time: fmt(now),
        ts: now.getTime(),
        day: dayKey(now),
        payName: body.payName || '',
        to: body.to || '',
        note: body.note || ''
      };
      orders.unshift(o);
      store.write('orders', orders);
      recordEvent({
        uid: o.uid, nick: o.nick, avatar: o.avatar,
        type: o.status === 'paid' ? 'pay_success' : 'submit_order',
        page: o.status === 'paid' ? 'success' : 'cashier',
        productId: o.productId, productName: o.title, price: o.amount
      });
      broadcast({ kind: 'order', data: o });
      return json(res, 200, { ok: true, data: o });
    }

    /* ---------- 小程序：埋点上报 ---------- */
    if (p === '/api/track' && method === 'POST') {
      const body = await readBody(req);
      const list = Array.isArray(body.events) ? body.events : [body];
      const saved = list.map(e => recordEvent(e));
      return json(res, 200, { ok: true, count: saved.length });
    }

    /* ---------- 后台：统计总览 ---------- */
    if (p === '/api/admin/stats' && method === 'GET') {
      if (!requirePerm(req, res, 'view')) return;
      const range = Math.max(1, Math.min(30, Number(q.range) || 7));
      return json(res, 200, { ok: true, data: buildStats(range) });
    }

    /* ---------- 后台：实时事件流（SSE） ---------- */
    if (p === '/api/admin/stream' && method === 'GET') {
      if (!requirePerm(req, res, 'view')) return;
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*'
      });
      res.write('retry: 3000\n\n');
      sseClients.add(res);
      const ping = setInterval(() => {
        try { res.write(': ping\n\n'); } catch (e) { /* 忽略 */ }
      }, 25000);
      req.on('close', () => {
        clearInterval(ping);
        sseClients.delete(res);
      });
      return;
    }

    /* ---------- 后台：用户轨迹 ---------- */
    if (p.startsWith('/api/admin/user/') && method === 'GET') {
      if (!requirePerm(req, res, 'view')) return;
      const uid = decodeURIComponent(p.replace('/api/admin/user/', ''));
      const events = store.read('events', []).filter(e => e.uid === uid);
      const orders = store.read('orders', []).filter(o => o.uid === uid);
      const users = store.read('users', []);
      const user = users.find(u => u.uid === uid) || { uid, nick: uid, avatar: '👤' };

      /* 合并成一条时间轴 */
      const timeline = [
        ...events.map(e => ({
          ts: e.ts, time: e.time, kind: 'event', type: e.type,
          title: eventTitle(e), desc: e.pageName + (e.productName ? ' · ' + e.productName : ''),
          page: e.page
        })),
        ...orders.map(o => ({
          ts: o.ts, time: o.time, kind: 'order', type: o.status,
          title: orderTitle(o), desc: o.emoji + ' ' + o.title + ' × ' + o.qty,
          amount: o.amount, no: o.no, status: o.status
        }))
      ].sort((a, b) => a.ts - b.ts);

      return json(res, 200, { ok: true, data: { user, timeline, events, orders } });
    }

    /* ---------- 后台：订单列表 ---------- */
    if (p === '/api/admin/orders' && method === 'GET') {
      if (!requirePerm(req, res, 'view')) return;
      let orders = store.read('orders', []);
      if (q.status && q.status !== 'all') orders = orders.filter(o => o.status === q.status);
      if (q.kw) {
        const k = String(q.kw).toLowerCase();
        orders = orders.filter(o => (o.no + o.title + o.nick).toLowerCase().includes(k));
      }
      return json(res, 200, { ok: true, data: orders });
    }

    /* ---------- 后台：改订单状态 ---------- */
    if (p.startsWith('/api/admin/order/') && method === 'POST') {
      if (!requirePerm(req, res, 'orders')) return;
      const no = decodeURIComponent(p.replace('/api/admin/order/', ''));
      const body = await readBody(req);
      const orders = store.read('orders', []);
      const i = orders.findIndex(o => o.no === no);
      if (i < 0) return json(res, 404, { ok: false, error: '订单不存在' });
      orders[i] = { ...orders[i], ...body };
      store.write('orders', orders);
      broadcast({ kind: 'order_update', data: orders[i] });
      return json(res, 200, { ok: true, data: orders[i] });
    }

    /* ---------- 后台：商品增删改 ---------- */
    if (p === '/api/admin/products' && method === 'GET') {
      if (!requirePerm(req, res, 'view')) return;
      let list = store.read('products', PRODUCTS);

      /* 服务端查询：关键词 / 分类 / 上架状态 */
      if (q.cat && q.cat !== 'all') {
        list = list.filter(x => x.cat === q.cat);
      }
      if (q.status === 'on') list = list.filter(x => x.on !== false);
      if (q.status === 'off') list = list.filter(x => x.on === false);
      if (q.kw) {
        const k = String(q.kw).toLowerCase();
        list = list.filter(x =>
          ((x.name || '') + ' ' + (x.desc || '') + ' ' + (x.id || '')).toLowerCase().includes(k)
        );
      }
      if (q.sort === 'price') list = list.slice().sort((a, b) => a.price - b.price);
      if (q.sort === 'sold') list = list.slice().sort((a, b) => b.sold - a.sold);

      return json(res, 200, { ok: true, total: list.length, data: list });
    }
    if (p === '/api/admin/products' && method === 'POST') {
      if (!requirePerm(req, res, 'goods')) return;
      const body = await readBody(req);
      const products = store.read('products', PRODUCTS);
      const idx = products.findIndex(x => x.id === body.id);
      if (idx >= 0) products[idx] = { ...products[idx], ...body };
      else products.unshift(body);
      store.write('products', products);
      return json(res, 200, { ok: true, data: body });
    }
    if (p.startsWith('/api/admin/products/') && method === 'DELETE') {
      if (!requirePerm(req, res, 'goods')) return;
      const id = p.replace('/api/admin/products/', '');
      let products = store.read('products', PRODUCTS);
      products = products.filter(x => x.id !== id);
      store.write('products', products);
      return json(res, 200, { ok: true });
    }

    /* ---------- 后台：上传商品图（base64 dataURL） ---------- */
    if (p === '/api/admin/upload' && method === 'POST') {
      if (!requirePerm(req, res, 'goods')) return;
      const body = await readBody(req, 6 * 1024 * 1024);
      if (body.__tooBig) {
        return json(res, 413, { ok: false, error: '请求体过大（图片需小于 4MB）' });
      }
      const dataUrl = String(body.dataUrl || '');
      const m = dataUrl.match(/^data:image\/(png|jpe?g|gif|webp|svg\+xml);base64,(.+)$/i);
      if (!m) return json(res, 400, { ok: false, error: '图片格式不支持（仅 png/jpg/gif/webp/svg）' });

      let ext = m[1].toLowerCase().replace('jpeg', 'jpg').replace('svg+xml', 'svg');
      const buf = Buffer.from(m[2], 'base64');
      if (buf.length > 4 * 1024 * 1024) {
        return json(res, 400, { ok: false, error: '图片不能超过 4MB' });
      }

      const name = 'g_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8) + '.' + ext;
      fs.writeFileSync(path.join(UPLOAD_DIR, name), buf);
      return json(res, 200, { ok: true, url: '/admin/uploads/' + name, size: buf.length });
    }

    /* ---------- 后台：重置演示数据 ---------- */
    if (p === '/api/admin/reset' && method === 'POST') {
      if (!requirePerm(req, res, 'reset')) return;
      seed();
      return json(res, 200, { ok: true, msg: '演示数据已重置' });
    }

    /* ---------- 小程序预览（模拟器） ---------- */
    if (p === '/preview') {
      return serveFile(res, path.join(ROOT, '小程序预览.html'));
    }

    /* ---------- 静态：管理后台 ---------- */
    if (p === '/' || p === '/admin' || p === '/admin/') {
      if (!currentUser(req)) {
        res.writeHead(302, { Location: '/login' });
        res.end();
        return;
      }
      return serveFile(res, path.join(ADMIN_DIR, 'index.html'));
    }

    /* ---------- 登录页（公开） ---------- */
    if (p === '/login') {
      return serveFile(res, path.join(ADMIN_DIR, 'login.html'));
    }
    if (p.startsWith('/admin/')) {
      const rel = p.replace('/admin/', '');
      /* 防目录穿越 */
      const f = path.join(ADMIN_DIR, rel);
      if (!f.startsWith(ADMIN_DIR)) {
        return json(res, 403, { ok: false, error: 'Forbidden' });
      }
      /* 上传的商品图是公开资源（小程序、<img> 都要能读） */
      if (rel.startsWith('uploads/')) {
        const upFile = path.join(UPLOAD_DIR, rel.replace('uploads/', ''));
        if (!upFile.startsWith(UPLOAD_DIR)) {
          return json(res, 403, { ok: false, error: 'Forbidden' });
        }
        return serveFile(res, upFile);
      }
      /* 其余后台文件需要登录 */
      if (!currentUser(req)) {
        res.writeHead(302, { Location: '/login' });
        res.end();
        return;
      }
      return serveFile(res, f);
    }

    /* ---------- 静态：商品图 ---------- */
    if (p.startsWith('/images/')) {
      const f = path.join(MP_DIR, p.replace(/^\//, ''));
      return serveFile(res, f);
    }

    /* ---------- 静态：小程序源码（方便对照） ---------- */
    if (p.startsWith('/mp/')) {
      const f = path.join(MP_DIR, p.replace('/mp/', ''));
      return serveFile(res, f);
    }

    /* ---------- 默认 404 ---------- */
    json(res, 404, { ok: false, error: 'Not Found: ' + p });

  } catch (e) {
    console.error('[error]', e);
    json(res, 500, { ok: false, error: e.message });
  }
});

server.listen(PORT, HOST, () => {
  const ev = store.read('events', []).length;
  const or = store.read('orders', []).length;
  const us = store.read('users', []).length;
  console.log('');
  console.log('  代付系统 · 演示服务端已启动');
  console.log('  ─────────────────────────────────────');
  console.log('  监听       ' + HOST + ':' + PORT + (IS_PROD ? '  [生产模式]' : '  [开发模式]'));
  console.log('  管理后台   http://' + (HOST === '0.0.0.0' ? '127.0.0.1' : HOST) + ':' + PORT + '/admin');
  console.log('  API        http://' + (HOST === '0.0.0.0' ? '127.0.0.1' : HOST) + ':' + PORT + '/api/ping');
  console.log('  数据       ' + us + ' 个用户 · ' + ev + ' 条行为 · ' + or + ' 笔订单');
  console.log('  ─────────────────────────────────────');
  console.log('  纯演示环境，不接任何真实支付');
  console.log('');
  if (IS_PROD && INIT_ACCOUNT) {
    console.log('');
    console.log('  ⚠️  生产模式下生成了初始账号，请立刻登录修改密码！');
    console.log('');
  }
  if (INIT_ACCOUNT) {
    console.log('  ┌─────────────────────────────────────┐');
    console.log('  │  首次启动，已生成超级管理员账号      │');
    console.log('  └─────────────────────────────────────┘');
    console.log('  账号：' + INIT_ACCOUNT.username);
    console.log('  密码：' + INIT_ACCOUNT.password);
    console.log('');
    console.log('  请立刻登录并修改密码，这串只在本次显示。');
    console.log('');
  }
});

/* ================= 优雅关闭 ================= */
['SIGTERM', 'SIGINT'].forEach(sig => {
  process.on(sig, () => {
    console.log('');
    console.log('  收到 ' + sig + '，正在关闭…');
    server.close(() => {
      console.log('  已关闭');
      process.exit(0);
    });
    /* 5 秒还没关完就强制退出 */
    setTimeout(() => process.exit(1), 5000).unref();
  });
});

/* 未捕获异常：记录但不立刻崩，避免单个请求搞挂整个服务 */
process.on('uncaughtException', (e) => {
  console.error('[uncaughtException]', e && e.stack || e);
});
process.on('unhandledRejection', (e) => {
  console.error('[unhandledRejection]', e && e.stack || e);
});

/* ================= 事件文案 ================= */
function eventTitle(e) {
  const map = {
    enter: '进入小程序',
    view_page: '浏览页面',
    view_product: '查看商品',
    add_cart: '加入购物车',
    submit_order: '提交订单',
    pay_success: '支付成功',
    leave: '离开'
  };
  return map[e.type] || e.type;
}
function orderTitle(o) {
  const map = { paid: '支付成功', wait: '待付款', closed: '订单关闭', refund: '已退款' };
  return map[o.status] || o.status;
}
