/**
 * 登录限流：防暴力破解
 *
 * 双维度：
 *  - 按 IP：同一 IP 15 分钟内失败 10 次 → 锁 15 分钟
 *  - 按账号：同一账号 15 分钟内失败 5 次 → 锁 15 分钟
 *
 * 存在内存里（重启清空），对单机部署足够。
 * 多实例部署要换成 Redis。
 */
const store = require('./store');

const WINDOW_MS = 15 * 60 * 1000;   /* 统计窗口 15 分钟 */
const LOCK_MS = 15 * 60 * 1000;     /* 锁定时长 15 分钟 */

const IP_MAX_FAIL = 10;
const ACC_MAX_FAIL = 5;

/* { key: { fails: [timestamp...], lockedUntil: number } } */
let buckets = Object.create(null);

/* 定期清理过期数据，避免内存无限增长 */
let lastClean = Date.now();
function cleanIfNeeded() {
  const now = Date.now();
  if (now - lastClean < 60 * 1000) return;
  lastClean = now;

  Object.keys(buckets).forEach(k => {
    const b = buckets[k];
    if (!b) { delete buckets[k]; return; }
    b.fails = (b.fails || []).filter(t => now - t < WINDOW_MS);
    if (!b.fails.length && (!b.lockedUntil || b.lockedUntil < now)) {
      delete buckets[k];
    }
  });
}

function bucket(key) {
  if (!buckets[key]) buckets[key] = { fails: [], lockedUntil: 0 };
  return buckets[key];
}

/**
 * 检查是否被锁
 * @returns {{locked: boolean, retryAfter: number, reason: string}}
 */
function check(ip, username) {
  cleanIfNeeded();
  const now = Date.now();

  const ipKey = 'ip:' + ip;
  const accKey = 'acc:' + String(username || '').toLowerCase();

  const ipB = buckets[ipKey];
  if (ipB && ipB.lockedUntil > now) {
    return {
      locked: true,
      retryAfter: Math.ceil((ipB.lockedUntil - now) / 1000),
      reason: '该网络登录失败次数过多'
    };
  }

  const accB = buckets[accKey];
  if (accB && accB.lockedUntil > now) {
    return {
      locked: true,
      retryAfter: Math.ceil((accB.lockedUntil - now) / 1000),
      reason: '该账号登录失败次数过多'
    };
  }

  return { locked: false, retryAfter: 0, reason: '' };
}

/**
 * 记录一次失败
 * @returns {{locked: boolean, remaining: number, retryAfter: number}}
 */
function recordFail(ip, username) {
  const now = Date.now();

  const ipKey = 'ip:' + ip;
  const accKey = 'acc:' + String(username || '').toLowerCase();

  /* IP 维度 */
  const ipB = bucket(ipKey);
  ipB.fails = (ipB.fails || []).filter(t => now - t < WINDOW_MS);
  ipB.fails.push(now);
  if (ipB.fails.length >= IP_MAX_FAIL) {
    ipB.lockedUntil = now + LOCK_MS;
    ipB.fails = [];
  }

  /* 账号维度 */
  const accB = bucket(accKey);
  accB.fails = (accB.fails || []).filter(t => now - t < WINDOW_MS);
  accB.fails.push(now);
  if (accB.fails.length >= ACC_MAX_FAIL) {
    accB.lockedUntil = now + LOCK_MS;
    accB.fails = [];
  }

  const ipLeft = IP_MAX_FAIL - (ipB.fails.length || 0);
  const accLeft = ACC_MAX_FAIL - (accB.fails.length || 0);
  const remaining = Math.max(0, Math.min(ipLeft, accLeft));

  return {
    locked: ipB.lockedUntil > now || accB.lockedUntil > now,
    remaining: remaining,
    retryAfter: Math.ceil(LOCK_MS / 1000)
  };
}

/** 登录成功后清空该 IP + 账号的失败记录 */
function recordSuccess(ip, username) {
  delete buckets['ip:' + ip];
  delete buckets['acc:' + String(username || '').toLowerCase()];
}

/** 供测试/运维用：清空所有记录 */
function reset() {
  buckets = Object.create(null);
}

/** 供运维查看：当前被锁的 key 列表 */
function stats() {
  const now = Date.now();
  const locked = [];
  Object.keys(buckets).forEach(k => {
    const b = buckets[k];
    if (b && b.lockedUntil > now) {
      locked.push({ key: k, retryAfter: Math.ceil((b.lockedUntil - now) / 1000) });
    }
  });
  return { total: Object.keys(buckets).length, locked: locked };
}

module.exports = {
  check, recordFail, recordSuccess, reset, stats,
  IP_MAX_FAIL, ACC_MAX_FAIL, WINDOW_MS, LOCK_MS
};
