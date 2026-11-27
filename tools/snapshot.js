/**
 * Render 免费版数据保活方案
 *
 * 问题：Render 免费版文件系统是临时的，重启后数据全丢。
 *
 * 解决：把关键数据（账号、商品、订单）打包成一个 Base64 字符串，
 * 存到环境变量里。启动时读环境变量恢复，改动时打印新值供你更新。
 *
 * 用法：
 *   1. 本地跑 node tools/snapshot.js export
 *      得到一个很长的 Base64 串
 *   2. 复制到 Render 的 Environment 变量 SNAPSHOT 里
 *   3. 服务启动时自动从 SNAPSHOT 恢复
 *   4. 改了数据后，跑 node tools/snapshot.js export 再更新一次
 *
 * 限制：环境变量有大小限制（Render 约 64KB），
 *      只适合存账号 + 商品 + 少量订单，不适合海量行为日志。
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

/* 只导出这些关键数据，events 太大不导 */
const KEY_FILES = ['accounts.json', 'products.json', 'orders.json', 'users.json'];

function dataDir() {
  return process.env.DATA_DIR
    ? path.resolve(process.env.DATA_DIR)
    : path.join(__dirname, '..', 'server', 'data');
}

/* ---------- 导出：打包成 Base64 ---------- */
function exportSnapshot() {
  const dir = dataDir();
  const bundle = {};

  KEY_FILES.forEach(f => {
    const full = path.join(dir, f);
    if (!fs.existsSync(full)) return;
    try {
      bundle[f.replace('.json', '')] = JSON.parse(fs.readFileSync(full, 'utf8'));
    } catch (e) {
      console.error('[snapshot] 读取失败:', f, e.message);
    }
  });

  const raw = JSON.stringify(bundle);
  /* 压缩再 Base64，能小 5-10 倍 */
  const gz = zlib.gzipSync(Buffer.from(raw, 'utf8'), { level: 9 });
  const b64 = gz.toString('base64');

  return {
    base64: b64,
    rawBytes: Buffer.byteLength(raw),
    gzBytes: gz.length,
    b64Length: b64.length
  };
}

/* ---------- 导入：从 Base64 恢复 ---------- */
function importSnapshot(b64) {
  if (!b64) return { ok: false, error: '没有快照数据' };

  let bundle;
  try {
    const gz = Buffer.from(b64, 'base64');
    const raw = zlib.gunzipSync(gz).toString('utf8');
    bundle = JSON.parse(raw);
  } catch (e) {
    return { ok: false, error: '快照解析失败：' + e.message };
  }

  const dir = dataDir();
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  let count = 0;
  Object.keys(bundle).forEach(k => {
    try {
      fs.writeFileSync(path.join(dir, k + '.json'), JSON.stringify(bundle[k], null, 1), 'utf8');
      count++;
    } catch (e) {
      console.error('[snapshot] 写入失败:', k, e.message);
    }
  });

  return { ok: true, files: count, keys: Object.keys(bundle) };
}

/* ---------- 启动时自动恢复 ---------- */
function restoreOnBoot() {
  const b64 = process.env.SNAPSHOT;
  if (!b64) return null;

  /* 只在数据目录为空时才恢复，避免覆盖已有数据 */
  const dir = dataDir();
  const hasData = fs.existsSync(path.join(dir, 'accounts.json'));

  if (hasData) {
    console.log('[snapshot] 已有数据，跳过恢复');
    return null;
  }

  const r = importSnapshot(b64);
  if (r.ok) {
    console.log('[snapshot] 已从环境变量恢复 %d 个文件', r.files);
  } else {
    console.error('[snapshot] 恢复失败:', r.error);
  }
  return r;
}

module.exports = { exportSnapshot, importSnapshot, restoreOnBoot, KEY_FILES };

/* ---------- CLI ---------- */
if (require.main === module) {
  const cmd = process.argv[2] || 'export';

  if (cmd === 'export') {
    const r = exportSnapshot();
    console.log('');
    console.log('=== 数据快照 ===');
    console.log('原始大小: ' + (r.rawBytes / 1024).toFixed(1) + ' KB');
    console.log('压缩后:   ' + (r.gzBytes / 1024).toFixed(1) + ' KB');
    console.log('Base64:   ' + (r.b64Length / 1024).toFixed(1) + ' KB');
    console.log('');
    if (r.b64Length > 60000) {
      console.log('⚠️  超过 60KB，Render 环境变量可能放不下');
      console.log('   建议减少 orders 数量，或者升级到付费磁盘');
      console.log('');
    }
    console.log('把下面这串复制到 Render 的 SNAPSHOT 环境变量：');
    console.log('');
    console.log(r.base64);
    console.log('');
  } else if (cmd === 'import') {
    const b64 = process.argv[3] || process.env.SNAPSHOT;
    const r = importSnapshot(b64);
    console.log(r.ok ? '✅ 恢复成功，' + r.files + ' 个文件' : '❌ ' + r.error);
  } else if (cmd === 'size') {
    const r = exportSnapshot();
    console.log('原始: ' + (r.rawBytes / 1024).toFixed(1) + ' KB');
    console.log('压缩: ' + (r.gzBytes / 1024).toFixed(1) + ' KB');
    console.log('Base64: ' + (r.b64Length / 1024).toFixed(1) + ' KB');
  } else {
    console.log('用法：');
    console.log('  node tools/snapshot.js export   导出快照');
    console.log('  node tools/snapshot.js import <base64>   导入快照');
    console.log('  node tools/snapshot.js size     查看大小');
  }
}
