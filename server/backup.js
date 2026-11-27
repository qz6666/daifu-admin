/**
 * 数据备份
 *
 * 用法：
 *   node server/backup.js            # 备份一次
 *   node server/backup.js --list     # 列出已有备份
 *   node server/backup.js --keep 30  # 只保留最近 30 份
 *
 * 备份位置：backups/YYYYMMDD-HHmmss/
 * 建议用 cron / 计划任务每天跑一次
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DATA_DIR = path.join(__dirname, 'data');
const BACKUP_DIR = path.join(ROOT, 'backups');

const FILES = ['accounts.json', 'sessions.json', 'products.json', 'orders.json', 'events.json', 'users.json'];

function pad2(n) { return String(n).padStart(2, '0'); }

function stamp() {
  const d = new Date();
  return '' + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate())
    + '-' + pad2(d.getHours()) + pad2(d.getMinutes()) + pad2(d.getSeconds());
}

function ensureDir(p) {
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
}

/* ---------- 备份 ---------- */
function backup() {
  ensureDir(BACKUP_DIR);
  const dir = path.join(BACKUP_DIR, stamp());
  ensureDir(dir);

  let count = 0;
  let bytes = 0;
  FILES.forEach(f => {
    const src = path.join(DATA_DIR, f);
    if (!fs.existsSync(src)) return;
    const dst = path.join(dir, f);
    fs.copyFileSync(src, dst);
    count++;
    bytes += fs.statSync(dst).size;
  });

  /* 写一份清单，方便恢复时确认 */
  fs.writeFileSync(path.join(dir, '_manifest.json'), JSON.stringify({
    time: new Date().toISOString(),
    files: count,
    bytes: bytes,
    note: '代付系统演示数据备份'
  }, null, 2), 'utf8');

  console.log('[backup] 完成：' + dir);
  console.log('[backup] ' + count + ' 个文件，' + (bytes / 1024).toFixed(1) + ' KB');
  return dir;
}

/* ---------- 列出 ---------- */
function list() {
  if (!fs.existsSync(BACKUP_DIR)) {
    console.log('还没有任何备份');
    return [];
  }
  const dirs = fs.readdirSync(BACKUP_DIR)
    .filter(d => /^\d{8}-\d{6}$/.test(d))
    .sort()
    .reverse();

  if (!dirs.length) {
    console.log('还没有任何备份');
    return [];
  }

  console.log('共 ' + dirs.length + ' 份备份：');
  dirs.forEach(d => {
    const full = path.join(BACKUP_DIR, d);
    let size = 0;
    try {
      fs.readdirSync(full).forEach(f => { size += fs.statSync(path.join(full, f)).size; });
    } catch (e) { /* 忽略 */ }
    console.log('  ' + d + '   ' + (size / 1024).toFixed(1) + ' KB');
  });
  return dirs;
}

/* ---------- 清理旧备份 ---------- */
function prune(keep) {
  if (!fs.existsSync(BACKUP_DIR)) return;
  const dirs = fs.readdirSync(BACKUP_DIR)
    .filter(d => /^\d{8}-\d{6}$/.test(d))
    .sort()
    .reverse();

  const toDelete = dirs.slice(keep);
  toDelete.forEach(d => {
    const full = path.join(BACKUP_DIR, d);
    fs.rmSync(full, { recursive: true, force: true });
    console.log('[backup] 已删除旧备份：' + d);
  });
  if (!toDelete.length) console.log('[backup] 没有需要清理的旧备份');
}

/* ---------- 恢复（危险操作，需要确认） ---------- */
function restore(dirName) {
  const dir = path.join(BACKUP_DIR, dirName);
  if (!fs.existsSync(dir)) {
    console.error('备份不存在：' + dirName);
    process.exit(1);
  }

  /* 先把当前数据再备份一份，防止恢复错了 */
  const safety = backup();
  console.log('[restore] 当前数据已备份到：' + safety);

  let count = 0;
  FILES.forEach(f => {
    const src = path.join(dir, f);
    if (!fs.existsSync(src)) return;
    fs.copyFileSync(src, path.join(DATA_DIR, f));
    count++;
  });
  console.log('[restore] 已恢复 ' + count + ' 个文件');
  console.log('[restore] 请重启服务端生效');
}

/* ---------- 入口 ---------- */
const args = process.argv.slice(2);

if (args.indexOf('--list') >= 0) {
  list();
} else if (args.indexOf('--restore') >= 0) {
  const i = args.indexOf('--restore');
  const dirName = args[i + 1];
  if (!dirName) {
    console.error('用法：node server/backup.js --restore 20261127-203000');
    process.exit(1);
  }
  restore(dirName);
} else {
  backup();
  const ki = args.indexOf('--keep');
  const keep = ki >= 0 ? Number(args[ki + 1]) : 30;
  if (keep > 0) prune(keep);
}

module.exports = { backup, list, prune, restore };
