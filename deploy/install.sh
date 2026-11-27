#!/usr/bin/env bash
#
# 一键部署脚本（Ubuntu / Debian）
#
# 用法：
#   chmod +x deploy/install.sh
#   sudo ./deploy/install.sh your-domain.com
#
# 做的事：
#   1. 装 Node.js 20
#   2. 创建 www-data 用户权限
#   3. 复制项目到 /opt/daifu
#   4. 注册 systemd 服务并启动
#   5. 装 Nginx + 配置反代
#   6. 用 certbot 申请 HTTPS 证书
#   7. 配置每日自动备份
#
set -e

DOMAIN="${1:-}"
APP_DIR="/opt/daifu"
SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [ -z "$DOMAIN" ]; then
  echo "用法：sudo ./deploy/install.sh your-domain.com"
  echo ""
  echo "注意：域名必须已经解析到这台服务器的 IP"
  exit 1
fi

if [ "$EUID" -ne 0 ]; then
  echo "请用 sudo 运行"
  exit 1
fi

echo "=========================================="
echo "  代付系统演示后台 · 部署"
echo "  域名：$DOMAIN"
echo "  目录：$APP_DIR"
echo "=========================================="
echo ""

# ---------- 1. Node.js ----------
if ! command -v node &> /dev/null; then
  echo "[1/7] 安装 Node.js 20…"
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
else
  echo "[1/7] Node.js 已安装：$(node -v)"
fi

# ---------- 2. 依赖 ----------
echo "[2/7] 安装 Nginx / certbot…"
apt-get update -qq
apt-get install -y nginx certbot python3-certbot-nginx rsync

# ---------- 3. 复制项目 ----------
echo "[3/7] 复制项目到 $APP_DIR…"
mkdir -p "$APP_DIR"
rsync -a --delete \
  --exclude 'node_modules' \
  --exclude '.git' \
  --exclude '_dev' \
  --exclude '_douyin' \
  --exclude '_shots' \
  --exclude 'backups' \
  "$SRC_DIR/" "$APP_DIR/"

mkdir -p "$APP_DIR"/{logs,backups,server/data,admin/uploads}
chown -R www-data:www-data "$APP_DIR"

# ---------- 4. systemd ----------
echo "[4/7] 注册 systemd 服务…"
sed "s|/opt/daifu|$APP_DIR|g" "$APP_DIR/deploy/daifu.service" > /etc/systemd/system/daifu.service
systemctl daemon-reload
systemctl enable daifu
systemctl restart daifu

sleep 2
if systemctl is-active --quiet daifu; then
  echo "      服务已启动"
else
  echo "      ❌ 服务启动失败，看日志：journalctl -u daifu -n 50"
  exit 1
fi

# ---------- 5. Nginx ----------
echo "[5/7] 配置 Nginx…"
sed "s/your-domain.com/$DOMAIN/g" "$APP_DIR/deploy/nginx.conf" > /etc/nginx/conf.d/daifu.conf

# 先注释掉 SSL 部分，等证书签发后再启用
cat > /etc/nginx/conf.d/daifu-temp.conf <<EOF
server {
    listen 80;
    server_name $DOMAIN;
    location /.well-known/acme-challenge/ { root /var/www/certbot; }
    location / { proxy_pass http://127.0.0.1:3000; proxy_set_header Host \$host; }
}
EOF

mv /etc/nginx/conf.d/daifu.conf /etc/nginx/conf.d/daifu.conf.pending
mkdir -p /var/www/certbot

nginx -t && systemctl reload nginx

# ---------- 6. HTTPS ----------
echo "[6/7] 申请 HTTPS 证书…"
if certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos --register-unsafely-without-email --redirect; then
  echo "      证书签发成功"
else
  echo "      ⚠️  证书签发失败（域名可能还没解析），先用 HTTP 访问"
fi

# 启用完整配置
mv /etc/nginx/conf.d/daifu-temp.conf /etc/nginx/conf.d/daifu-temp.conf.disabled
mv /etc/nginx/conf.d/daifu.conf.pending /etc/nginx/conf.d/daifu.conf
nginx -t && systemctl reload nginx || echo "      ⚠️  Nginx 配置有问题，请检查"

# 证书自动续期
systemctl enable certbot.timer 2>/dev/null || true

# ---------- 7. 自动备份 ----------
echo "[7/7] 配置每日自动备份…"
cat > /etc/cron.daily/daifu-backup <<EOF
#!/bin/sh
cd $APP_DIR && /usr/bin/node server/backup.js --keep 30 >> $APP_DIR/logs/backup.log 2>&1
EOF
chmod +x /etc/cron.daily/daifu-backup

# ---------- 完成 ----------
echo ""
echo "=========================================="
echo "  ✅ 部署完成"
echo "=========================================="
echo ""
echo "  访问地址：https://$DOMAIN/admin"
echo ""
echo "  ⚠️  首次启动的账号密码在日志里，立刻查看并修改："
echo "     journalctl -u daifu -n 30 | grep -A2 '账号'"
echo ""
echo "  常用命令："
echo "     systemctl status daifu     查看状态"
echo "     journalctl -u daifu -f     实时日志"
echo "     systemctl restart daifu    重启"
echo "     node server/backup.js      手动备份"
echo ""
echo "  防火墙（如果开了 ufw）："
echo "     ufw allow 80,443/tcp"
echo "     不要开放 3000 端口"
echo ""
