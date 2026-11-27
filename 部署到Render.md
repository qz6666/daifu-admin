# 部署到 Render（GitHub 自动部署）

代码已经在 GitHub：**https://github.com/qz6666/daifu-admin**

Render 免费、自带 HTTPS、不用开自己电脑。但有几个坑要先知道。

---

## ⚠️ 免费版的三个坑

| 限制 | 影响 |
|---|---|
| **文件系统临时** | 重新部署/重启后，数据全丢 |
| **15 分钟无访问休眠** | 下次访问等 30-60 秒唤醒 |
| **每月 750 小时** | 单服务够用（一月 730 小时） |

**数据会丢**是最大问题。我做了两个方案应对：

- **方案 A**：接受数据重置（重启后自动重新生成种子数据，界面照常能用）
- **方案 B**：用 `SNAPSHOT` 环境变量保存关键数据（账号、商品、订单）

---

## 部署步骤（5 分钟）

### 1. 打开 Render

[render.com](https://render.com) → 用 **GitHub 账号**登录

免费版不需要信用卡。

### 2. 创建 Web Service

1. **New +** → **Web Service**
2. 选 **Build and deploy from a Git repository**
3. 授权 GitHub，选仓库 `qz6666/daifu-admin`
4. 填配置：

| 字段 | 值 |
|---|---|
| **Name** | `daifu-admin` |
| **Region** | **Singapore** |
| **Branch** | `main` |
| **Runtime** | `Node` |
| **Build Command** | `echo "零依赖，无需构建"` |
| **Start Command** | `node server/index.js` |
| **Instance Type** | **Free** |

### 3. 加环境变量

展开 **Advanced** → **Add Environment Variable**：

| Key | Value |
|---|---|
| `NODE_ENV` | `production` |
| `TRUST_PROXY` | `1` |

> **不要加** `PORT`（Render 自动注入）、**不要加** `DATA_DIR`（免费版无持久磁盘，会启动失败）

### 4. 点 Create Web Service

等 1-2 分钟，Logs 里看到这个就成了：

```
[store] 数据目录: /opt/render/project/src/server/data
[seed] users=8 events=196 orders=7
  代付系统 · 演示服务端已启动
  ─────────────────────────────────────
  监听       0.0.0.0:10000  [生产模式]
  ┌─────────────────────────────────────┐
  │  首次启动，已生成超级管理员账号      │
  └─────────────────────────────────────┘
  账号：admin
  密码：admin2aea1c        ← 记下来
```

### 5. 访问

地址形如：`https://daifu-admin-xxxx.onrender.com/admin`

第一次打开要等 30-60 秒（冷启动）。用日志里的账号密码登录，**立刻改密码**。

---

## 方案 B：数据不丢（SNAPSHOT 机制）

Render 免费版不能挂磁盘，但我做了一个「数据快照」机制：

把账号/商品/订单压缩成 Base64 字符串，存到环境变量里，启动时自动恢复。

### 导出快照

在**本地**（数据最新的那台机器）跑：

```bash
cd F:\搭建小程序
node tools/snapshot.js export
```

会输出一大串 Base64（约 3KB）：

```
=== 数据快照 ===
原始大小: 6.6 KB
压缩后:   2.2 KB
Base64:   2.9 KB

把下面这串复制到 Render 的 SNAPSHOT 环境变量：

H4sIAAAAAAAAA+1dW2/bNhR+16/Q...
```

### 填到 Render

Render 控制台 → 你的服务 → **Environment** → **Add Environment Variable**：

| Key | Value |
|---|---|
| `SNAPSHOT` | 粘贴那串 Base64 |

保存后服务会重新部署，启动日志里会看到：

```
[snapshot] 已从环境变量恢复 4 个文件
```

### 什么时候要重新导出

改了账号、商品、订单之后，想让 Render 上也同步，就要：
1. 本地 `node tools/snapshot.js export`
2. 复制新的 Base64
3. 到 Render 更新 `SNAPSHOT` 变量

**这有点麻烦**，所以：

- 只是演示给人看 → **用方案 A**，别管数据
- 真要长期保存数据 → **升级到 $7/月 Starter + 磁盘**，见下面

> ⚠️ 环境变量有大小限制（约 64KB）。快照现在 3KB，但如果订单积累到几百条会超。
> 快照只存 `accounts / products / orders / users`，**不存 events**（行为日志太大）。

---

## 方案 C：$7/月 挂磁盘（真正持久化）

数据要长期保存，这是唯一干净的做法。

1. Render 控制台 → 服务 → **Settings** → Plan 改成 **Starter**（$7/月）
2. 左侧 **Disks** → **Add Disk**
   - Name: `data`
   - Mount Path: `/var/data`
   - Size: `1 GB`
3. **Environment** 加两个变量：

| Key | Value |
|---|---|
| `DATA_DIR` | `/var/data` |
| `UPLOAD_DIR` | `/var/data/uploads` |

4. 保存 → 重新部署

这样数据（含上传的商品图）都存在持久磁盘，重启不丢，也不用再折腾 SNAPSHOT。

---

## 让服务不休眠（免费）

免费版 15 分钟无访问就休眠，下次访问等 30-60 秒。

### 用 UptimeRobot 保活

1. 注册 [uptimerobot.com](https://uptimerobot.com)（免费）
2. **Add New Monitor**
   - Type: `HTTP(s)`
   - URL: `https://你的服务名.onrender.com/api/ping`
   - Interval: **5 minutes**
3. 保存

每 5 分钟自动访问一次，服务就不会休眠。

> ⚠️ 这样 24 小时不停跑约 730 小时/月，Render 免费额度 750 小时，勉强够。
> 如果开了第二个服务就会超额。

---

## 自动部署

Render 默认开启：**你 push 代码，它自动重新部署**。

```bash
cd F:\搭建小程序
git add .
git commit -m "改了 xxx"
git push
```

等 1-2 分钟自动更新。想关掉就去 Settings → **Auto-Deploy** 关闭。

---

## 常见问题

### Build failed

看 Logs。常见原因：
- Start Command 写错 → 必须是 `node server/index.js`
- 加了 `DATA_DIR` 但没挂磁盘 → 删掉这个变量

### Application failed to start

Logs 最后几行会有具体错误。最可能是 `DATA_DIR` 指向不存在的路径。

### 打开 502 / 白屏

免费版冷启动，等 30-60 秒再刷新。

### 数据没了

免费版正常现象。看上面方案 B 或 C。

### 图片上传后不显示

免费版文件系统临时，重启就丢。要持久化用方案 C。

### 域名太长想改

免费版域名是 `服务名-随机串.onrender.com`，不能改。想自定义域名：
Settings → **Custom Domain** → 填你的域名 → 按提示配 DNS。

---

## 和其他免费方案对比

| | Render 免费 | Cloudflare Tunnel | 云服务器 |
|---|---|---|---|
| 成本 | $0 | $0 | ¥30-60/月 |
| 要开自己电脑 | **否** ✅ | 是 | 否 |
| 地址固定 | **是** ✅ | 每次变 | 是 |
| 数据持久 | ❌ | ✅ 存本机 | ✅ |
| 冷启动 | 有 | 无 | 无 |
| 稳定性 | 一般 | 看网络 | 高 |

**怎么选**：
- **只想让别人看看界面** → Render（不用开电脑，最省心）
- **数据要留着** → Cloudflare Tunnel（数据在本机，看 [免费部署.md](免费部署.md)）
- **正经长期用** → 云服务器（看 [DEPLOY.md](DEPLOY.md)）

---

## 一句话总结

```
1. GitHub 已有代码 ✅（https://github.com/qz6666/daifu-admin）
2. Render → New Web Service → 选仓库 → Free → Create
3. 等 2 分钟 → https://xxx.onrender.com/admin
4. 日志里拿初始密码 → 登录 → 改密码
```

数据会丢，但界面能看，适合演示。
