/**
 * 数据层：JSON 文件持久化
 *
 * 零依赖，直接用 fs 读写。
 *
 * 数据目录可通过环境变量 DATA_DIR 指定：
 *  - 本地运行：默认 ./server/data
 *  - Render / 云平台：指向挂载的持久磁盘，如 /var/data
 *  - Docker：指向数据卷，如 /app/server/data
 */
const fs = require('fs');
const path = require('path');

/* 优先用环境变量，否则用默认路径 */
const DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, 'data');

try {
  if (!fs.existsSync(DIR)) fs.mkdirSync(DIR, { recursive: true });
} catch (e) {
  console.error('[store] 无法创建数据目录:', DIR, e.message);
  process.exit(1);
}

/* 启动时打印数据目录，方便确认是否挂载成功 */
console.log('[store] 数据目录:', DIR);

function file(name) { return path.join(DIR, name + '.json'); }

function read(name, fallback) {
  try {
    const raw = fs.readFileSync(file(name), 'utf8');
    return JSON.parse(raw);
  } catch (e) {
    return fallback;
  }
}

function write(name, data) {
  try {
    fs.writeFileSync(file(name), JSON.stringify(data, null, 1), 'utf8');
    return true;
  } catch (e) {
    console.error('[store] write failed:', name, e.message);
    return false;
  }
}

module.exports = { read, write, DIR };
