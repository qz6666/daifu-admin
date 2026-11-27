# 长期部署指南

把系统部署到公网，让别人随时能用。本文两条路线，按你的情况选一条。

> ⚠️ **前置提醒**：这是**纯演示系统**（不接真实支付）。如果你打算真正做生意收钱，
> 请先看文末「合规红线」——无证做代收付是刑事风险，不是技术问题。

---

## 先选路线

| | 海外服务器 | 国内服务器 |
|---|---|---|
| **备案** | 不需要 | **必须**（ICP 备案，7-20 天） |
| **域名** | 直接解析 | 备案通过后才能解析 |
| **HTTPS** | certbot 自动 | certbot 自动 |
| **访问速度（国内）** | 较慢（100-300ms） | 快（10-50ms） |
| **价格** | $5/月起 | ¥30-60/月起 |
| **推荐场景** | 快速上线、个人项目 | 正经项目、国内用户 |

**国内服务器必须有备案**，这是硬性法规要求，没有备案域名 80/443 端口会被阻断。

---

## 路线 A：海外 VPS（最快，无需备案）

### 1. 买服务器

推荐（都支持支付宝/信用卡）：
- **Vultr** — $6/月，日本/新加坡节点，国内访问还行
- **DigitalOcean** — $6/月，新加坡
- **Hetzner** — €4/月，欧洲（国内延迟高）

配置：**1 核 1G 内存**就够（这系统很轻）。系统选 **Ubuntu 22.04**。

### 2. 配域名

在域名服务商（Cloudflare / Namesilo / 阿里云）添加 A 记录：

```
类型   名称    值
A      @       你的服务器IP
A      www     你的服务器IP
```

等 5 分钟，用 `ping your-domain.com` 确认解析到你的 IP。

> 💡 建议把域名托管到 **Cloudflare**（免费），能白嫖 CDN 加速和 DDoS 防护。

### 3. 连服务器

```bash
ssh root@你的服务器IP
```

### 4. 上传代码

在**你自己电脑**上执行（把项目传上去）：

```bash
# Windows 用这个（PowerShell）
scp -r "F:\搭建小程序" root@你的服务器IP:/tmp/daifu

# Mac/Linux
scp -r ./搭建小程序 root@你的服务器IP:/tmp/daifu
```

或者用 git（更推荐，以后更新方便）：
```bash
# 服务器上
cd /opt
git clone 你的仓库地址 daifu
```

### 5. 一键部署

```bash
cd /tmp/daifu
chmod +x deploy/install.sh
sudo ./deploy/install.sh your-domain.com
```

脚本自动完成：装 Node → 复制到 `/opt/daifu` → 配 systemd → 装 Nginx → 申请 HTTPS → 配每日备份。

### 6. 拿初始密码

```bash
journalctl -u daifu -n 30 | grep -A2 '账号'
```

看到类似：
```
账号：admin
密码：admin1a2b3c
```

### 7. 登录改密码

打开 `https://your-domain.com/admin`，用上面的账号密码登录，
然后「账号管理 → 编辑 → 填新密码 → 保存」。

**这一步必须做**，否则谁看到日志都能进。

### 8. 开防火墙

```bash
ufw allow 22/tcp      # SSH
ufw allow 80,443/tcp  # Web
ufw enable
```

⚠️ **不要开放 3000 端口**——Node 只监听 127.0.0.1，由 Nginx 转发。

---

## 路线 B：国内服务器（需备案）

### 1. 备案

买阿里云/腾讯云服务器 + 域名，然后在云厂商控制台提交 **ICP 备案**。

需要：身份证、手机号、域名、服务器（备案要求服务器至少 3 个月）。
时间：**7-20 个工作日**。

没备案之前，域名解析到国内服务器 80/443 会被阻断。

### 2. 后续步骤同路线 A

备案通过后，从路线 A 的「第 3 步」开始，完全一样。

---

## 部署后必做

### 改密码

```bash
# 如果忘了密码，用这个重置（会清空所有账号）
rm /opt/daifu/server/data/accounts.json
systemctl restart daifu
journalctl -u daifu -n 20 | grep -A2 '账号'
```

### 创建账号给别人

后台 →「账号管理」→「+ 新建账号」→ 选角色 → 保存后复制账号密码发给对方。

### 验证安全

```bash
# 1. 确认 3000 端口没暴露到公网（应该连接失败）
curl http://你的服务器IP:3000/api/ping

# 2. 确认 HTTPS 正常
curl -I https://your-domain.com/admin

# 3. 确认未登录跳转
curl -I https://your-domain.com/admin
# 应该返回 302 到 /login

# 4. 测试限流
for i in {1..6}; do curl -s -X POST https://your-domain.com/api/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"wrong"}'; echo; done
# 第 5 次起应该返回「登录失败次数过多」
```

---

## 日常运维

### 查看状态

```bash
systemctl status daifu        # 服务状态
journalctl -u daifu -f        # 实时日志
journalctl -u daifu -n 100    # 最近 100 行
```

### 重启 / 停止

```bash
systemctl restart daifu
systemctl stop daifu
```

### 更新代码

```bash
cd /opt/daifu
git pull                    # 或者重新 scp 上传
systemctl restart daifu
```

### 备份

**自动**：`/etc/cron.daily/daifu-backup` 每天凌晨自动跑，保留 30 份。

**手动**：
```bash
cd /opt/daifu
node server/backup.js              # 备份一次
node server/backup.js --list       # 看所有备份
node server/backup.js --keep 60    # 备份并只留 60 份
node server/backup.js --restore 20261127-203000   # 恢复
```

备份在 `/opt/daifu/backups/`，建议定期下载到本地：
```bash
# 在你电脑上执行
scp -r root@服务器IP:/opt/daifu/backups ./backups
```

### 看实时数据

后台「运营大屏」的「实时动态」会自动刷新，不用手动操作。

---

## 用 Docker 部署（可选）

如果你熟悉 Docker，这样更干净：

```bash
cd /opt/daifu
docker compose up -d
docker compose logs -f
```

数据在宿主机 `./server/data`，删容器不丢。

带 HTTPS 的话，取消 `docker-compose.yml` 里 `caddy` 服务的注释，改 `deploy/Caddyfile` 里的域名，Caddy 会自动申请证书。

---

## 故障排查

### 打不开网站

```bash
# 1. 服务在跑吗
systemctl status daifu

# 2. Node 本身通吗
curl http://127.0.0.1:3000/api/ping

# 3. Nginx 通吗
curl -I http://127.0.0.1

# 4. 域名解析对吗
ping your-domain.com

# 5. 防火墙开了吗
ufw status
```

### HTTPS 证书失败

```bash
# 域名必须能访问到 80 端口
curl http://your-domain.com/.well-known/acme-challenge/test

# 手动重新申请
certbot --nginx -d your-domain.com
```

### 实时推送不工作

Nginx 必须关缓冲。检查配置里有：
```nginx
proxy_buffering off;
proxy_read_timeout 24h;
```
改完 `systemctl reload nginx`。

### 内存占用高

```bash
free -h
ps aux | grep node
```
1G 内存够跑这个系统。如果持续涨，`systemctl restart daifu` 重启。

---

## 数据安全建议

| 项目 | 建议 |
|---|---|
| 备份 | 每日自动 + 每周下载一份到本地 |
| 密码 | 12 位以上，含大小写数字 |
| 账号 | 一人一号，离职就禁用（别共用） |
| 更新 | 每月 `apt update && apt upgrade` |
| 日志 | 定期看 `journalctl -u daifu`，有异常登录就查 |

---

## 合规红线（必读）

这套系统是**纯 UI 演示**，不接任何真实支付。但如果你打算改成能真收钱的版本，请注意：

| 行为 | 性质 | 后果 |
|---|---|---|
| 无支付牌照做代收代付 | **非法经营罪**（二清） | 5 年以上 |
| 用个人收款码聚合收款 | **二清** | 同上 |
| 帮别人过渡资金（跑分） | **帮信罪** | 3 年以下 |
| 用第四方支付通道（易支付等） | 违规，通道随时跑路 | 资金风险 + 连带责任 |

**合法做法**：
1. 用**微信支付 / 支付宝**官方接口
2. 需要**营业执照**（个体户也行）+ 商户号
3. 资金直接进你自己的商户账户，不经手别人的钱
4. 平台只做「下单 → 跳转官方支付 → 官方回调通知」的撮合

代付（帮朋友付款）本身不违法，但**必须走官方支付通道**，不能让资金在平台账户里停留、二次清算。

---

## 快速命令速查

```bash
# 服务
systemctl status daifu
systemctl restart daifu
journalctl -u daifu -f

# 备份
node server/backup.js
node server/backup.js --list

# Nginx
nginx -t
systemctl reload nginx

# 证书
certbot renew --dry-run

# 防火墙
ufw status
ufw allow 80,443/tcp
```
