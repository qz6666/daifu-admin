# Render 点击式部署（照着做）

代码已在 GitHub：**https://github.com/qz6666/daifu-admin**
最新提交 `bcbd5e3`，89 个文件。

我已在**完全相同的环境**（PORT=10000、HOST=0.0.0.0、NODE_ENV=production、无 DATA_DIR）验证过启动和功能，都正常。

---

## 第 1 步：打开 Render 并登录

浏览器打开 **https://render.com**

点右上角 **Get Started** 或 **Sign in**

选 **GitHub** 登录（不要用邮箱注册，用 GitHub 最省事）

第一次会要求授权，点 **Authorize Render**，然后：
- 选 **Only select repositories**
- 勾选 **daifu-admin**
- 点 **Install**

---

## 第 2 步：创建 Web Service

登录后，点右上角 **New +**（蓝色按钮）

选 **Web Service**

---

## 第 3 步：选仓库

会看到 **Connect a repository** 列表

找到 **daifu-admin**，点右边的 **Connect**

> 如果没看到，点 **Configure account** 重新授权，或点 **refresh** 刷新

---

## 第 4 步：填配置

这是最关键的一步，**照下面填**：

| 字段 | 填什么 | 说明 |
|---|---|---|
| **Name** | `daifu-admin` | 会变成域名前缀，可自定义 |
| **Region** | **Singapore (Southeast Asia)** | 离国内最近，别选默认的 Oregon |
| **Branch** | `main` | 默认就是 |
| **Root Directory** | **留空** | 不要填 |
| **Runtime** | `Node` | 自动识别 |
| **Build Command** | `echo "no build needed"` | 零依赖，不需要构建 |
| **Start Command** | `node server/index.js` | ⚠️ 必须完全一致 |
| **Instance Type** | **Free** | $0/月 |

---

## 第 5 步：加环境变量

在同一个页面往下滚，找到 **Environment Variables**

点 **Add Environment Variable**，加两条：

| Key | Value |
|---|---|
| `NODE_ENV` | `production` |
| `TRUST_PROXY` | `1` |

⚠️ **不要加这两条**：
- `PORT` — Render 自动注入，加了会冲突
- `DATA_DIR` — 免费版没有持久磁盘，加了会启动失败

---

## 第 6 步：创建

点页面最下方蓝色按钮 **Create Web Service**

开始构建，你会看到日志在滚动。

---

## 第 7 步：等构建完成

大约 **1-2 分钟**。

看到这个就成功了：

```
[store] 数据目录: /opt/render/project/src/server/data
[server] 上传目录: /opt/render/project/src/admin/uploads
[seed] users=8 events=196 orders=7

  代付系统 · 演示服务端已启动
  ─────────────────────────────────────
  监听       0.0.0.0:10000  [生产模式]
  管理后台   http://127.0.0.1:10000/admin
  API        http://127.0.0.1:10000/api/ping
  数据       8 个用户 · 196 条行为 · 7 笔订单
  ─────────────────────────────────────
  纯演示环境，不接任何真实支付

  ┌─────────────────────────────────────┐
  │  首次启动，已生成超级管理员账号      │
  └─────────────────────────────────────┘
  账号：admin
  密码：admin2aea1c          ← 记下这串！
```

**把「密码：」后面那串记下来**，登录要用。

页面顶部会显示你的地址，形如：
```
https://daifu-admin-xxxx.onrender.com
```

---

## 第 8 步：访问

浏览器打开：

```
https://你的地址.onrender.com/admin
```

第一次打开可能要等 **30-60 秒**（免费版冷启动），页面会显示 "Loading..." 或白屏，耐心等。

用日志里的账号密码登录。

---

## 第 9 步：立刻改密码 ⚠️

登录后：
1. 左侧 **账号管理**
2. admin 那行点 **编辑**
3. 密码框填新密码（至少 6 位）
4. 点 **保存**

改完会被踢下线，用新密码重新登录。

**这一步必须做**，因为日志里的密码是明文，而且默认密码太弱。

---

## 第 10 步：创建账号给别人

1. 左侧 **账号管理**
2. 点 **+ 新建账号**
3. 填：
   - 账号：如 `zhangsan`
   - 昵称：如 `张三`
   - 密码：点 **随机密码** 自动生成
   - 角色：
     - **只读** — 只能看，不能改
     - **运营** — 能改商品订单，不能管账号
     - **超级管理员** — 全部权限
4. 点 **保存**
5. 弹出提示框，**复制那组账号密码**发给对方

---

## 完成后的样子

你的地址：`https://daifu-admin-xxxx.onrender.com/admin`

对方用你给的账号密码就能登录，看到：

- **运营大屏** — 今日收入、订单、用户数、待支付，7 日趋势图、订单转化环形图、热销 TOP5、实时动态
- **商品管理** — 增删改查，能传图片
- **订单管理** — 状态筛选、搜索、标记已付/退款
- **用户管理** — 每个用户的浏览轨迹
- **转化分析** — 漏斗图
- **账号管理** — 你创建的账号

---

## 免费版必须知道的三个坑

### 坑 1：数据会丢

每次重新部署、或者服务休眠后重启，数据重置成初始状态。

**界面照常能用**，但：
- 你改的密码没了（变回日志里那个）
- 你创建的账号没了
- 改过的商品没了

**应对**：只是演示就接受；要存数据看下面「数据保活」。

### 坑 2：15 分钟不访问会休眠

下次打开要等 30-60 秒。

**应对**：配 UptimeRobot 保活（免费，见下）。

### 坑 3：每月 750 小时

单服务够用（一月 730 小时）。别开第二个服务。

---

## 数据保活（可选）

如果想让数据不丢，用 `SNAPSHOT` 机制：

### 1. 本地导出

```bash
cd F:\搭建小程序
node tools/snapshot.js export
```

输出约 3KB 的 Base64 串。

### 2. 填到 Render

Render 控制台 → 你的服务 → **Environment** → **Add Environment Variable**：

| Key | Value |
|---|---|
| `SNAPSHOT` | 粘贴那串 Base64 |

保存后重新部署，日志里会看到：
```
[snapshot] 已从环境变量恢复 4 个文件
```

### 3. 以后更新

改了数据后重新导出，更新 `SNAPSHOT` 变量。

**注意**：只存账号/商品/订单/用户，不存行为日志。订单多了会超过环境变量大小限制（约 64KB）。

> 真要长期用，建议升级 **Starter $7/月 + 挂磁盘**，配 `DATA_DIR=/var/data` 就一劳永逸。

---

## 保活（防休眠，免费）

### UptimeRobot

1. 注册 https://uptimerobot.com （免费）
2. **Add New Monitor**
3. 填：
   - Monitor Type: `HTTP(s)`
   - Friendly Name: `代付后台`
   - URL: `https://你的地址.onrender.com/api/ping`
   - Monitoring Interval: **5 minutes**
4. **Create Monitor**

每 5 分钟自动访问一次，服务不休眠。

---

## 排错

### Build failed

点 **Logs** 看错误。常见原因：
- Start Command 写错 → 必须是 `node server/index.js`
- 加了 `DATA_DIR` → 删掉

### Application failed to start

Logs 最后几行有具体错误。最可能：
- `DATA_DIR` 指向不存在的路径 → 删掉这个变量
- 端口冲突 → 确认没设 `PORT`

### 打开 502 / 白屏

免费版冷启动，等 30-60 秒再刷新。

### 一直 Loading

看 Logs 服务是否真的启动成功。如果日志停在 "Starting service..." 很久，可能是内存不足，重启一次试试。

### 忘记密码

改 `SNAPSHOT` 变量重新部署，或者：
Render 控制台 → **Environment** → 加一个临时变量触发重新部署 → 数据重置 → 新密码在日志里。

### 想改域名

免费版域名是 `服务名-随机串.onrender.com`，不能改前缀。
想自定义域名：Settings → **Custom Domain**，需要你自己有域名。

---

## 自动部署

Render 默认开启。以后你改代码：

```bash
cd F:\搭建小程序
git add .
git commit -m "改了 xxx"
git push
```

Render 会自动检测并重新部署（1-2 分钟）。

---

## 对照检查清单

部署时逐项打勾：

- [ ] Render 用 GitHub 登录
- [ ] 授权了 daifu-admin 仓库
- [ ] Region 选了 **Singapore**
- [ ] Build Command = `echo "no build needed"`
- [ ] Start Command = `node server/index.js`
- [ ] Instance Type = **Free**
- [ ] 加了 `NODE_ENV=production`
- [ ] 加了 `TRUST_PROXY=1`
- [ ] **没有**加 `PORT`
- [ ] **没有**加 `DATA_DIR`
- [ ] 日志里看到了初始密码
- [ ] 能打开 `/admin` 并登录
- [ ] **改掉了默认密码**
- [ ] 创建了给别人的账号

---

## 卡住了怎么办

把 **Logs 最后 20 行**贴给我，我帮你看。

或者告诉我卡在第几步，我给更细的说明。
