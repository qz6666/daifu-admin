/**
 * 免费公网隧道管理
 *
 * 用法：
 *   node tools/tunnel.js start    启动隧道，打印公网地址
 *   node tools/tunnel.js stop     停止
 *   node tools/tunnel.js status   查看状态
 *
 * 原理：调用 cloudflared 的快速隧道（无需 Cloudflare 账号）
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const http = require('http');

const ROOT = path.join(__dirname, '..');
const BIN = path.join(__dirname, 'cloudflared.exe');
const PID_FILE = path.join(__dirname, 'tunnel.pid');
const URL_FILE = path.join(__dirname, 'tunnel.url');
const LOG_FILE = path.join(__dirname, 'tunnel.log');

function checkServer() {
  return new Promise((resolve) => {
    http.get('http://127.0.0.1:3000/api/ping', (r) => {
      let b = '';
      r.on('data', c => b += c);
      r.on('end', () => resolve(r.statusCode === 200));
    }).on('error', () => resolve(false));
  });
}

async function start() {
  if (!fs.existsSync(BIN)) {
    console.error('找不到 tools/cloudflared.exe');
    process.exit(1);
  }

  const alive = await checkServer();
  if (!alive) {
    console.error('服务端没在跑。先执行：node server/index.js');
    process.exit(1);
  }

  /* 清理旧进程 */
  stop(true);

  console.log('正在建立隧道…');
  const out = fs.openSync(LOG_FILE, 'w');
  const proc = spawn(BIN, ['tunnel', '--url', 'http://127.0.0.1:3000', '--no-autoupdate'], {
    cwd: __dirname,
    stdio: ['ignore', out, out],
    detached: true,
    windowsHide: true
  });
  proc.unref();

  fs.writeFileSync(PID_FILE, String(proc.pid));

  /* 从日志里抓地址 */
  let url = '';
  for (let i = 0; i < 40; i++) {
    await new Promise(r => setTimeout(r, 1000));
    if (!fs.existsSync(LOG_FILE)) continue;
    const log = fs.readFileSync(LOG_FILE, 'utf8');
    const m = log.match(/https:\/\/[a-z0-9\-]+\.trycloudflare\.com/);
    if (m) { url = m[0]; break; }
  }

  if (!url) {
    console.error('隧道建立失败，日志在 tools/tunnel.log');
    process.exit(1);
  }

  fs.writeFileSync(URL_FILE, url);

  /* 等 DNS 生效 */
  await new Promise(r => setTimeout(r, 3000));

  console.log('');
  console.log('  ═══════════════════════════════════════════════════');
  console.log('   公网地址（发给别人就能用）：');
  console.log('');
  console.log('   ' + url + '/admin');
  console.log('');
  console.log('  ═══════════════════════════════════════════════════');
  console.log('');
  console.log('  提示：');
  console.log('   · 第一次打开会有 Cloudflare 提示页，点 Continue');
  console.log('   · 这个地址是临时的，关掉就失效，每次重启都会变');
  console.log('   · 你的电脑必须保持开机、服务保持运行');
  console.log('   · 停止隧道：node tools/tunnel.js stop');
  console.log('');
}

function stop(silent) {
  if (!fs.existsSync(PID_FILE)) {
    if (!silent) console.log('没有正在运行的隧道');
    return;
  }
  const pid = Number(fs.readFileSync(PID_FILE, 'utf8'));
  try {
    process.kill(pid);
    if (!silent) console.log('隧道已停止');
  } catch (e) {
    if (!silent) console.log('进程已不存在');
  }
  try { fs.unlinkSync(PID_FILE); } catch (e) {}
  try { fs.unlinkSync(URL_FILE); } catch (e) {}
}

function status() {
  if (!fs.existsSync(PID_FILE)) {
    console.log('隧道未运行');
    return;
  }
  const pid = Number(fs.readFileSync(PID_FILE, 'utf8'));
  let alive = false;
  try { process.kill(pid, 0); alive = true; } catch (e) {}

  if (!alive) {
    console.log('隧道进程已结束（可能被关掉了）');
    return;
  }

  const url = fs.existsSync(URL_FILE) ? fs.readFileSync(URL_FILE, 'utf8').trim() : '(未获取到)';
  console.log('隧道运行中');
  console.log('  公网地址: ' + url + '/admin');
  console.log('  进程 PID: ' + pid);
}

const cmd = process.argv[2] || 'start';
if (cmd === 'start') start();
else if (cmd === 'stop') stop();
else if (cmd === 'status') status();
else {
  console.log('用法：node tools/tunnel.js [start|stop|status]');
}
