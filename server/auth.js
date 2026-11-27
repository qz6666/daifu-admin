/**
 * 账号与鉴权
 *
 * 设计：
 *  - 密码用 scrypt + 随机盐，不存明文
 *  - 会话用随机 token，存服务端内存 + 落盘（重启不掉线）
 *  - 角色：owner（超管）/ admin（运营）/ viewer（只读）
 *  - 权限矩阵集中在 can() 里，路由层统一调用
 */
const crypto = require('crypto');
const store = require('./store');

const SESSIONS_KEY = 'sessions';
const USERS_KEY = 'accounts';

/* 会话有效期：7 天 */
const SESSION_TTL = 7 * 24 * 60 * 60 * 1000;

/* ================= 密码 ================= */
function hashPassword(password, salt) {
  const s = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, s, 64, { N: 16384, r: 8, p: 1 }).toString('hex');
  return { salt: s, hash };
}

function verifyPassword(password, salt, hash) {
  try {
    const h = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex');
    /* 定长比较，避免时序攻击 */
    const a = Buffer.from(h, 'hex');
    const b = Buffer.from(hash, 'hex');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch (e) {
    return false;
  }
}

/* ================= 角色 ================= */
const ROLES = {
  owner: {
    name: '超级管理员',
    desc: '全部权限，可管理账号',
    perms: ['view', 'goods', 'orders', 'users', 'reset', 'accounts', 'settings']
  },
  admin: {
    name: '运营',
    desc: '可改商品、订单，不能管账号',
    perms: ['view', 'goods', 'orders', 'users', 'settings']
  },
  viewer: {
    name: '只读',
    desc: '只能看数据，不能改任何东西',
    perms: ['view']
  }
};

function can(user, perm) {
  if (!user) return false;
  const r = ROLES[user.role];
  if (!r) return false;
  return r.perms.indexOf(perm) >= 0;
}

/* ================= 账号 ================= */
function listAccounts() {
  const list = store.read(USERS_KEY, []);
  /* 不返回密码字段 */
  return list.map(u => ({
    id: u.id, username: u.username, nick: u.nick, role: u.role,
    createdAt: u.createdAt, lastLogin: u.lastLogin || '—',
    disabled: !!u.disabled
  }));
}

function findByName(username) {
  const list = store.read(USERS_KEY, []);
  return list.find(u => u.username.toLowerCase() === String(username || '').toLowerCase());
}

function findById(id) {
  const list = store.read(USERS_KEY, []);
  return list.find(u => u.id === id);
}

function createAccount({ username, password, nick, role }) {
  if (!username || !/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
    return { ok: false, error: '账号需 3-20 位字母、数字或下划线' };
  }
  if (!password || password.length < 6) {
    return { ok: false, error: '密码至少 6 位' };
  }
  if (!ROLES[role]) {
    return { ok: false, error: '角色不合法' };
  }
  if (findByName(username)) {
    return { ok: false, error: '该账号已存在' };
  }

  const list = store.read(USERS_KEY, []);
  const { salt, hash } = hashPassword(password);
  const rec = {
    id: 'a' + Date.now().toString(36) + crypto.randomBytes(3).toString('hex'),
    username: username,
    nick: nick || username,
    role: role,
    salt: salt,
    hash: hash,
    createdAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
    lastLogin: '',
    disabled: false
  };
  list.push(rec);
  store.write(USERS_KEY, list);
  return { ok: true, account: listAccounts().find(a => a.id === rec.id) };
}

function updateAccount(id, patch) {
  const list = store.read(USERS_KEY, []);
  const i = list.findIndex(u => u.id === id);
  if (i < 0) return { ok: false, error: '账号不存在' };

  if (patch.nick !== undefined) list[i].nick = patch.nick;
  if (patch.role !== undefined) {
    if (!ROLES[patch.role]) return { ok: false, error: '角色不合法' };
    /* 不能把最后一个 owner 降级 */
    if (list[i].role === 'owner' && patch.role !== 'owner') {
      const owners = list.filter(u => u.role === 'owner' && !u.disabled);
      if (owners.length <= 1) return { ok: false, error: '至少要保留一个超级管理员' };
    }
    list[i].role = patch.role;
  }
  if (patch.disabled !== undefined) {
    if (list[i].role === 'owner' && patch.disabled) {
      const owners = list.filter(u => u.role === 'owner' && !u.disabled);
      if (owners.length <= 1) return { ok: false, error: '不能禁用最后一个超级管理员' };
    }
    list[i].disabled = !!patch.disabled;
  }
  if (patch.password) {
    if (patch.password.length < 6) return { ok: false, error: '密码至少 6 位' };
    const { salt, hash } = hashPassword(patch.password);
    list[i].salt = salt;
    list[i].hash = hash;
    /* 改密码后踢掉该账号所有会话 */
    const sess = store.read(SESSIONS_KEY, {});
    Object.keys(sess).forEach(t => { if (sess[t].accountId === id) delete sess[t]; });
    store.write(SESSIONS_KEY, sess);
  }

  store.write(USERS_KEY, list);
  return { ok: true, account: listAccounts().find(a => a.id === id) };
}

function deleteAccount(id, currentId) {
  const list = store.read(USERS_KEY, []);
  const target = list.find(u => u.id === id);
  if (!target) return { ok: false, error: '账号不存在' };
  if (id === currentId) return { ok: false, error: '不能删除自己正在使用的账号' };
  if (target.role === 'owner') {
    const owners = list.filter(u => u.role === 'owner' && !u.disabled);
    if (owners.length <= 1) return { ok: false, error: '不能删除最后一个超级管理员' };
  }
  const next = list.filter(u => u.id !== id);
  store.write(USERS_KEY, next);

  const sess = store.read(SESSIONS_KEY, {});
  Object.keys(sess).forEach(t => { if (sess[t].accountId === id) delete sess[t]; });
  store.write(SESSIONS_KEY, sess);

  return { ok: true };
}

/* ================= 会话 ================= */
function createSession(account) {
  const token = crypto.randomBytes(32).toString('hex');
  const sess = store.read(SESSIONS_KEY, {});
  /* 顺手清掉过期会话 */
  const now = Date.now();
  Object.keys(sess).forEach(t => {
    if (!sess[t] || sess[t].expire < now) delete sess[t];
  });
  sess[token] = { accountId: account.id, expire: now + SESSION_TTL };
  store.write(SESSIONS_KEY, sess);
  return token;
}

function getSession(token) {
  if (!token) return null;
  const sess = store.read(SESSIONS_KEY, {});
  const s = sess[token];
  if (!s) return null;
  if (s.expire < Date.now()) {
    delete sess[token];
    store.write(SESSIONS_KEY, sess);
    return null;
  }
  const acc = findById(s.accountId);
  if (!acc || acc.disabled) return null;
  return acc;
}

function destroySession(token) {
  const sess = store.read(SESSIONS_KEY, {});
  delete sess[token];
  store.write(SESSIONS_KEY, sess);
}

/* ================= 登录 ================= */
function login(username, password) {
  const acc = findByName(username);
  /* 账号不存在也走一遍哈希，避免用响应时间探测账号是否存在 */
  if (!acc) {
    hashPassword(String(password || ''));
    return { ok: false, error: '账号或密码错误' };
  }
  if (acc.disabled) {
    return { ok: false, error: '该账号已被禁用' };
  }
  if (!verifyPassword(String(password || ''), acc.salt, acc.hash)) {
    return { ok: false, error: '账号或密码错误' };
  }

  /* 更新最后登录时间 */
  const list = store.read(USERS_KEY, []);
  const i = list.findIndex(u => u.id === acc.id);
  if (i >= 0) {
    list[i].lastLogin = new Date().toISOString().slice(0, 19).replace('T', ' ');
    store.write(USERS_KEY, list);
  }

  const token = createSession(acc);
  return {
    ok: true,
    token: token,
    user: {
      id: acc.id, username: acc.username, nick: acc.nick, role: acc.role,
      roleName: (ROLES[acc.role] || {}).name || acc.role,
      perms: (ROLES[acc.role] || {}).perms || []
    }
  };
}

/* ================= 初始化默认账号 ================= */
function ensureDefaultOwner() {
  const list = store.read(USERS_KEY, null);
  if (list && list.length) return null;

  /* 首次启动：生成随机密码，打印到控制台 */
  const pwd = 'admin' + crypto.randomBytes(3).toString('hex');
  const r = createAccount({
    username: 'admin',
    password: pwd,
    nick: '超级管理员',
    role: 'owner'
  });
  if (r.ok) return { username: 'admin', password: pwd };
  return null;
}

/* 从请求里取 token：优先 Authorization: Bearer，其次 Cookie */
function tokenFromReq(req) {
  const auth = req.headers['authorization'] || '';
  const m = auth.match(/^Bearer\s+(.+)$/i);
  if (m) return m[1].trim();

  const cookie = req.headers['cookie'] || '';
  const cm = cookie.match(/(?:^|;\s*)df_token=([^;]+)/);
  if (cm) return decodeURIComponent(cm[1]);

  return '';
}

module.exports = {
  ROLES, can,
  hashPassword, verifyPassword,
  listAccounts, findByName, findById,
  createAccount, updateAccount, deleteAccount,
  createSession, getSession, destroySession,
  login, ensureDefaultOwner,
  tokenFromReq
};
