# 部署到 Render（GitHub 自动部署）

Render 是一个免费的云平台，连上 GitHub 后自动构建部署，自带 HTTPS 域名。

---

## ⚠️ 先说清楚免费版的坑

Render 免费版有三个硬限制，**不了解会踩坑**：

| 限制 | 影响 | 应对 |
|---|---|---|
| **文件系统是临时的** | 每次重新部署/重启，数据全丢 | 必须挂持久磁盘（付费）或用外部存储 |
| **15 分钟无访问会休眠** | 下次访问要等 30-60 秒唤醒 | 用定时任务保活，或接受冷启动 |
| **每月 750 小时** | 单个服务够用（一个月 730 小时） | 别开多个服务 |

**关键问题**：免费版**不支持持久磁盘**（Disk 功能要 Starter $7/月）。
所以数据会丢，这是无法绕过的。

### 三个选择

| 方案 | 成本 | 数据 | 适合 |
|---|---|---|---|
| **A. 免费版 + 数据可丢** | $0 | 重启就重置 | 纯演示，给别人看看界面 |
| **B. Starter + 持久磁盘** | $7/月 | 永久保存 | 真的要存数据 |
| **C. 免费版 + 外部存储** | $0 | 存 Supabase/Upstash | 想省钱又要存数据（要改代码） |

**下面的步骤按方案 A 走**（免费）。如果你要数据不丢，看文末「方案 B」。

---

## 前置：推到 GitHub

### 1. 初始化仓库

```bash
cd F:\搭建小程序

# 设置你的身份（换成你自己的）
git config --global user.name "你的名字"
git config --global user.email "你的邮箱"

# 初始化
git init
git branch -M main
```

### 2. 确认 .gitignore 生效

`.gitignore` 已经排除了：
- `tools/cloudflared.exe`（52MB 二进制）
- `_douyin/`（9MB 视频素材）
- `server/data/`（运行时数据）
- `_dev/`、`_shots/`（开发文件）

检查一下要提交多少：

```bash
git add .
git status --short | Measure-Object -Line
```

应该只有 60 来个文件，几 MB。如果看到 `cloudflared.exe` 或 `video.mp4`，说明 .gitignore 没生效。

### 3. 提交并推送

```bash
git commit -m "初始提交：代付系统演示后台"

# 在 GitHub 上先创建一个空仓库（不要勾选 README）
# 然后把地址换成你的
git remote add origin https://github.com/你的用户名/daifu-admin.git
git push -u origin main
```

如果推送要密码，GitHub 现在要求用 **Personal Access Token**：
Settings → Developer settings → Personal access tokens → Generate new token → 勾 `repo` 权限 → 复制 token 当密码用。

---

## 部署到 Render

### 1. 注册

打开 [render.com](https://render.com)，用 **GitHub 账号**登录（最方便，会自动授权访问仓库）。

不需要信用卡就能用免费版。

### 2. 创建 Web Service

1. 点右上角 **New +** → **Web Service**
2. 选 **Build and deploy from a Git repository**
3. 连接你的 GitHub，选 `daifu-admin` 仓库
4. 填配置：

| 字段 | 填什么 |
|---|---|
| **Name** | `daifu-admin`（会变成域名前缀） |
| **Region** | **Singapore**（离国内最近） |
| **Branch** | `main` |
| **Runtime** | `Node` |
| **Build Command** | 留空，或填 `echo "无需构建"` |
| **Start Command** | `node server/index.js` |
| **Plan** | **Free** |

5. 点 **Advanced** → **Add Environment Variable**，加这些：

| Key | Value |
|---|---|
| `NODE_ENV` | `production` |
| `TRUST_PROXY` | `1` |
| `HOST` | `0.0.0.0` |

> `PORT` 不用加，Render 自动注入（默认 10000）。

6. 点 **Create Web Service**

### 3. 等构建

Render 会自动：
1. 拉代码
2. 装依赖（本项目零依赖，几秒完成）
3. 启动 `node server/index.js`
4. 分配一个 `https://daifu-admin-xxxx.onrender.com` 的地址

看 **Logs** 标签，等到出现：

```
代付系统 · 演示服务端已启动
  ─────────────────────────────────────
  监听       0.0.0.0:10000  [生产模式]
  管理后台   http://127.0.0.1:10000/admin
  ...
  ┌─────────────────────────────────────┐
  │  首次启动，已生成超级管理员账号      │
  └─────────────────────────────────────┘
  账号：admin
  密码：admin1a2b3c
```

**记下这个密码**，登录要用。

### 4. 访问

打开 `https://你的服务名.onrender.com/admin`

第一次打开可能要等 **30-60 秒**（免费版冷启动），之后会快。

用上面的账号密码登录，然后**立刻改密码**。

---

## 部署后必做

### 改密码

登录 → 账号管理 → 编辑 admin → 填新密码 → 保存

### 创建账号给别人

账号管理 → 新建账号 → 选角色 → 把账号密码发给对方。

### 记住：数据会丢

免费版每次重新部署、或者服务休眠后重启，数据都会重置成初始状态（8 个用户、12 件商品、随机订单）。

**这不影响演示**——重启后自动重新生成种子数据，看起来还是正常的。

但如果你创建了账号、改了商品，重启后就没了。

---

## 让服务不休眠（免费）

免费版 15 分钟无访问就休眠。用免费监控服务定期访问一下就能保活：

### 用 UptimeRobot（免费）

1. 注册 [uptimerobot.com](https://uptimerobot.com)（免费版够用）
2. Add New Monitor
3. 填：
   - Monitor Type: `HTTP(s)`
   - Friendly Name: `代付后台`
   - URL: `https://你的服务名.onrender.com/api/ping`
   - Monitoring Interval: **5 minutes**
4. 保存

这样每 5 分钟自动访问一次，服务就不会休眠了。

> ⚠️ 注意：Render 免费版每月 750 小时，24 小时不停跑是 730 小时，勉强够。但如果你还开了别的服务就会超额。

### 用 cron-job.org

同理，注册 [cron-job.org](https://cron-job.org)，创建一个每 5 分钟访问 `/api/ping` 的任务。

---

## 自动部署

Render 默认开启自动部署：**你往 GitHub push 代码，它自动重新部署**。

```bash
# 改完代码
git add .
git commit -m "更新了 xxx"
git push
```

等 1-2 分钟，Render 自动更新。

可以在 Settings → **Auto-Deploy** 关掉，改成手动点 Deploy。

---

## 方案 B：要数据不丢（$7/月）

如果数据必须保存，升级到 Starter 计划并挂磁盘：

1. Render 控制台 → 你的服务 → **Settings** → 改 Plan 为 **Starter**
2. 左侧 **Disks** → **Add Disk**
   - Name: `data`
   - Mount Path: `/var/data`
   - Size: `1 GB`
3. 回到 **Environment**，改两个变量：

| Key | Value |
|---|---|
| `DATA_DIR` | `/var/data` |
| `UPLOAD_DIR` | `/var/data/uploads` |

4. 保存，服务会重新部署

这样数据就存在持久磁盘上，重启不丢。

> 也可以把 `UPLOAD_DIR` 设成 `/var/data/uploads`，上传的商品图也持久化。

---

## 常见问题

### 部署失败：Build failed

看 Logs。常见原因：
- Start Command 写错（应该是 `node server/index.js`）
- 端口不是 `process.env.PORT`（本项目已处理）

### 打开是 502 / Application failed to start

看 Logs 最后几行。通常是：
- `DATA_DIR` 路径不可写 → 删掉这个环境变量，用默认路径
- 端口冲突 → 确认代码里是 `process.env.PORT || 3000`

### 打开很慢（30-60 秒）

免费版冷启动，正常。配 UptimeRobot 保活能解决。

### 数据没了

免费版正常现象。要保存数据请升级到 Starter + 磁盘（方案 B）。

### 图片上传后不显示

免费版文件系统临时，重启就丢。要持久化需要方案 B 的磁盘。

### 域名太长

Render 免费版域名是 `服务名-随机串.onrender.com`，不能自定义。
要自定义域名需要绑定自己的域名（免费版支持，但需要你先有域名）。

---

## 免费方案对比

| | Render 免费 | Cloudflare Tunnel | 云服务器 |
|---|---|---|---|
| 成本 | $0 | $0 | ¥30-60/月 |
| 地址 | 固定 | 每次变 | 固定 |
| 需要开自己电脑 | **否** ✅ | 是 | 否 |
| 数据持久 | ❌ 丢 | ✅ 存本机 | ✅ |
| 冷启动 | 有（30-60s） | 无 | 无 |
| 稳定性 | 一般 | 取决你网络 | 高 |

**建议**：
- **只是给别人看看界面** → Render 免费版（不用开电脑，最省心）
- **要存数据 + 不花钱** → 继续用 Cloudflare Tunnel（数据在你本机）
- **正经长期用** → 云服务器

---

## 一句话总结

```bash
# 1. 推到 GitHub
git init && git add . && git commit -m "init"
git remote add origin https://github.com/你/daifu-admin.git
git push -u origin main

# 2. Render 上 New → Web Service → 选仓库 → Free → Create
# 3. 等 2 分钟，拿 https://xxx.onrender.com/admin
```

数据会丢，但界面能看，适合演示。
