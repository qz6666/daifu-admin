/**
 * PM2 配置：生产环境进程管理
 *
 * 用法：
 *   npm i -g pm2
 *   pm2 start ecosystem.config.js
 *   pm2 save
 *   pm2 startup        # 开机自启
 *
 * 常用命令：
 *   pm2 logs daifu     查看日志
 *   pm2 restart daifu  重启
 *   pm2 stop daifu     停止
 *   pm2 monit          监控
 */
module.exports = {
  apps: [{
    name: 'daifu',
    script: 'server/index.js',
    cwd: __dirname,

    /* 单实例（数据存 JSON 文件，多实例会有写冲突） */
    instances: 1,
    exec_mode: 'fork',

    /* 崩溃自动重启 */
    autorestart: true,
    max_restarts: 10,
    min_uptime: '10s',
    restart_delay: 2000,

    /* 内存超限重启，防内存泄漏拖垮机器 */
    max_memory_restart: '300M',

    env: {
      NODE_ENV: 'production',
      PORT: 3000,
      HOST: '127.0.0.1',
      TRUST_PROXY: '1'
    },

    /* 日志 */
    output: 'logs/out.log',
    error: 'logs/err.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss',
    merge_logs: true,

    /* 日志轮转（需要 pm2-logrotate 模块） */
    // pm2 install pm2-logrotate
    // pm2 set pm2-logrotate:max_size 10M
    // pm2 set pm2-logrotate:retain 7

    /* 优雅关闭 */
    kill_timeout: 5000,
    wait_ready: false,
    listen_timeout: 10000
  }]
};
