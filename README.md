# skyland-sign · 森空岛多账号自动签到（EdgeOne Makers 版）

<p align="center">
  <a href="https://edgeone.ai/makers/new?repository-url=https%3A%2F%2Fgithub.com%2FThereChenSnow%2Fskyland-sign&amp;project-name=skyland-sign&amp;env=TOKEN%2CACCESS_PASSWORD&amp;env-description=%E6%A3%AE%E7%A9%BA%E5%B2%9B%20Token%EF%BC%88TOKEN%EF%BC%8C%E5%BF%85%E5%A1%AB%EF%BC%9B%E5%A4%9A%E8%B4%A6%E5%8F%B7%E7%94%A8%E8%8B%B1%E6%96%87%E9%80%97%E5%8F%B7%E5%88%86%E9%9A%94%EF%BC%8C%E4%BE%8B%E5%A6%82%20token1%2Ctoken2%EF%BC%89%E4%B8%8E%E7%BD%91%E7%AB%99%E8%AE%BF%E9%97%AE%E5%AF%86%E7%A0%81%EF%BC%88ACCESS_PASSWORD%EF%BC%8C%E5%BF%85%E5%A1%AB%EF%BC%8C%E8%87%AA%E5%B7%B1%E8%AE%BE%E7%BD%AE%EF%BC%89&amp;env-link=https%3A%2F%2Fgithub.com%2FThereChenSnow%2Fskyland-sign%23%E8%8E%B7%E5%8F%96-token">
    <img src="https://cdnstatic.tencentcs.com/edgeone/pages/deploy.svg" alt="使用 EdgeOne Makers 部署" />
  </a>
</p>

《明日方舟》/《明日方舟：终末地》森空岛**每日自动签到**，运行在腾讯云 **EdgeOne Makers** 的 Node.js 云函数上，**免费版即可使用**。
不需要服务器、不需要自己配定时任务、也不依赖 GitHub Actions 定时跑脚本。

- ✅ **多账号签到**：一个 `TOKEN` 环境变量填多个 Token，逐账号签到，单个账号失败不影响其他账号
- ✅ **网站访问密码**：`ACCESS_PASSWORD` 保护状态面板、签到记录和手动签到接口，未登录只看到密码验证页
- ✅ **每天 09:00 自动签到**（北京时间），登录后可以打开网页随时手动签到
- ✅ **自带状态面板**：今日状态、签到角色、连续天数、成功率、历史记录与完整日志
- ✅ **可选消息推送**：Server酱 Max、PushPlus、Qmsg
- ✅ **无需数据库**：签到记录自动存入 EdgeOne Blob，保留最近 120 条
- ✅ **敏感信息脱敏**：日志与推送内容中的 Token、推送密钥会自动替换为 `*****`

> 本项目由原 Python 版 [skyland-auto-sign](https://github.com/YueHen14/skyland-auto-sign) 移植为 Node.js 版，并针对 EdgeOne Makers 重新改造。
> 原项目地址：[ThereChenSnow/skyland-sign](https://github.com/ThereChenSnow/skyland-sign)（历史版本来自 [YueHen14/skyland-auto-sign](https://github.com/YueHen14/skyland-auto-sign)）。

---

## 🚀 一键部署（小白版，约 2 分钟）

<p align="center">
  <a href="https://edgeone.ai/makers/new?repository-url=https%3A%2F%2Fgithub.com%2FThereChenSnow%2Fskyland-sign&amp;project-name=skyland-sign&amp;env=TOKEN%2CACCESS_PASSWORD&amp;env-description=%E6%A3%AE%E7%A9%BA%E5%B2%9B%20Token%EF%BC%88TOKEN%EF%BC%8C%E5%BF%85%E5%A1%AB%EF%BC%9B%E5%A4%9A%E8%B4%A6%E5%8F%B7%E7%94%A8%E8%8B%B1%E6%96%87%E9%80%97%E5%8F%B7%E5%88%86%E9%9A%94%EF%BC%8C%E4%BE%8B%E5%A6%82%20token1%2Ctoken2%EF%BC%89%E4%B8%8E%E7%BD%91%E7%AB%99%E8%AE%BF%E9%97%AE%E5%AF%86%E7%A0%81%EF%BC%88ACCESS_PASSWORD%EF%BC%8C%E5%BF%85%E5%A1%AB%EF%BC%8C%E8%87%AA%E5%B7%B1%E8%AE%BE%E7%BD%AE%EF%BC%89&amp;env-link=https%3A%2F%2Fgithub.com%2FThereChenSnow%2Fskyland-sign%23%E8%8E%B7%E5%8F%96-token">
    <img src="https://cdnstatic.tencentcs.com/edgeone/pages/deploy.svg" alt="使用 EdgeOne Makers 部署" />
  </a>
</p>

<p align="center">
  <sub>打不开国际站？使用 <a href="https://console.cloud.tencent.com/edgeone/makers/new?repository-url=https%3A%2F%2Fgithub.com%2FThereChenSnow%2Fskyland-sign&amp;project-name=skyland-sign&amp;env=TOKEN%2CACCESS_PASSWORD&amp;env-description=%E6%A3%AE%E7%A9%BA%E5%B2%9B%20Token%EF%BC%88TOKEN%EF%BC%8C%E5%BF%85%E5%A1%AB%EF%BC%9B%E5%A4%9A%E8%B4%A6%E5%8F%B7%E7%94%A8%E8%8B%B1%E6%96%87%E9%80%97%E5%8F%B7%E5%88%86%E9%9A%94%EF%BC%8C%E4%BE%8B%E5%A6%82%20token1%2Ctoken2%EF%BC%89%E4%B8%8E%E7%BD%91%E7%AB%99%E8%AE%BF%E9%97%AE%E5%AF%86%E7%A0%81%EF%BC%88ACCESS_PASSWORD%EF%BC%8C%E5%BF%85%E5%A1%AB%EF%BC%8C%E8%87%AA%E5%B7%B1%E8%AE%BE%E7%BD%AE%EF%BC%89&amp;env-link=https%3A%2F%2Fgithub.com%2FThereChenSnow%2Fskyland-sign%23%E8%8E%B7%E5%8F%96-token">中国站一键部署</a></sub>
</p>

点击上方 **Deploy** 按钮后，按下面 5 步操作即可：

1. **登录 / 注册腾讯云**：按提示登录 EdgeOne Makers 控制台（免费）。
2. **选择仓库**：授权 GitHub 后，页面会自动预填 `ThereChenSnow/skyland-sign`，一般不用改。
3. **填写两个必填环境变量**：
   - `TOKEN`：粘贴你的森空岛 Token；**多个账号用英文逗号分隔**，例如 `token1,token2`（获取方法见下方 [获取 Token](#获取-token)）。
   - `ACCESS_PASSWORD`：**自己设置一个网站访问密码**（建议 12 位以上，字母数字混合），打开面板时需要输入。
4. **加速区域建议选「overseas（海外）」**：无需备案，国内通常可直接访问；已有备案域名可选国内区域。
5. **点击「立即创建 / 开始部署」**：等待约 1～3 分钟部署完成，打开分配的默认域名，输入 `ACCESS_PASSWORD` 登录后点「立即签到」测试，显示「今日已签到」就成功了。

之后每天北京时间 **09:00** 会自动签到，日常只需要打开面板查看结果即可。

> 想 Fork 到自己账号并自动同步更新？点击 GitHub 右上角 **Fork**，然后在部署按钮里把仓库换成你的 Fork 地址即可。

---

## 📖 获取 Token

每个账号单独获取一次即可：

1. 在浏览器登录 **森空岛官网**：<https://www.skland.com/>（使用你要签到的账号）。
2. 登录后打开账号信息接口：<https://web-api.skland.com/account/info/hg>。
3. 页面会返回一段 JSON，复制其中 `data.content` 对应的那串字符，这就是该账号的 Token。
4. 多个账号重复以上步骤，把多个 Token 填到 `TOKEN` 中，**英文逗号分隔**：

```text
第一个账号的Token,第二个账号的Token,第三个账号的Token
```

> 也支持每行一个（换行分隔）、完整账号 JSON、JSON 数组；程序会自动去重。
> 账号 Token 等同于登录凭据，**不要发给别人，也不要提交到 GitHub**。

---

## ✨ 功能说明

### 多账号签到

- 在 EdgeOne 项目的 **环境变量** 中配置 `TOKEN`，多个 Token 用英文逗号 `,` 分隔即可。
- 已经在使用旧部署？进入 EdgeOne 项目 → 设置 → 环境变量，把 `TOKEN` 改为 `旧Token,新Token`，保存后在「构建部署」点一次「重新部署」即可生效。
- 程序按顺序逐账号执行；某个账号 Token 失效或网络异常时，只记录该账号失败，**不会中断其他账号**。
- 多账号时日志会标记 `账号 1/2`、`账号 2/2`，状态面板会显示所有识别到的角色；某个账号失败时会显示黄色/失败标签。
- 一个账号如果同时绑定了《明日方舟》和《终末地》，两个游戏的角色都会签到。

### 每日自动签到

- 定时规则写在仓库的 `edgeone.json` 中，部署后自动创建定时任务，无需手动设置。
- 默认时间：**每天 09:00（Asia/Shanghai）**，实际触发可能有少量秒级延迟。
- 修改 `edgeone.json` 里的 `cron` 后重新部署即可调整时间。

### 状态面板

部署成功后访问默认域名或你的自定义域名，先输入 `ACCESS_PASSWORD` 登录，然后可以看到：

- **今日状态**：已签到 / 等待签到 / 今日未签到 / 失败
- **签到角色**：自动解析日志中的游戏、角色名、区服
- **统计**：连续签到天数、最近成功时间、近 30 次成功率、下次自动签到时间
- **立即签到**：手动触发一次签到（15 秒内只允许触发一次）
- **签到记录**：按成功/失败筛选，展开查看完整日志，最多保留最近 120 条
- **退出登录**：点击右上角「退出」清除登录状态

登录成功后浏览器会保存一个 HttpOnly Cookie，有效期 7 天；未登录访问网站只会看到密码验证页，`/api/status` 和手动签到接口也会返回 401。定时任务内部调用不受影响。

状态面板的数据保存在 **EdgeOne Blob**（`skyland-sign` 命名空间）中，不需要自己申请数据库。免费版 Blob 额度为 1 GB 存储，个人使用完全够用。

---

## ⚙️ 环境变量

在 EdgeOne 项目 → **设置 / 环境变量** 中配置。

| 变量 | 必填 | 说明 |
| --- | --- | --- |
| `TOKEN` | **是** | 森空岛 Token。多个账号用英文逗号分隔，例如 `token1,token2`；也支持换行分隔或 JSON 数组 |
| `ACCESS_PASSWORD` | **是** | 网站访问密码。打开状态面板、查看记录、网页手动签到都需要输入；请设置在 EdgeOne 环境变量中，不要写进仓库 |
| `TZ` | 否 | 时区，默认 `Asia/Shanghai` |
| `SERVERCHAN_SENDKEY` | 否 | Server酱 Max SendKey，形如 `scx-<uid>-<token>` |
| `PUSHPLUS_TOKEN` | 否 | PushPlus Token |
| `TOPIC` | 否 | PushPlus 群组编码（可选） |
| `QMSG_TOKEN` | 否 | Qmsg Token |
| `QQ` / `BOT` | 否 | Qmsg 推送的 QQ 号 / 机器人（可选） |
| `EXIT_WHEN_FAIL` | 否 | 默认 `on`：任何账号签到失败时接口返回 500，方便监控 |
| `EXIT_WHEN_PUSH_FAIL` | 否 | 默认 `off`：设为 `on` 后推送失败也返回 500 |
| `TRIGGER_KEY` | 否 | 网页手动签到的额外触发密钥（可选）。设置后网页点「立即签到」还需输入该密钥；日常使用 `ACCESS_PASSWORD` 即可，定时任务不受影响 |

> ⚠️ **修改环境变量后，需要重新部署一次才会生效**（在项目「构建部署」里点「重新部署」，或向 Git 仓库推送一次提交）。
> EdgeOne Makers 的项目环境变量没有独立的 Secret 类型，但只保存在你的项目配置中，不会出现在公开仓库里；请勿把 Token 写进代码或提交到 GitHub。

---

## 🔔 推送通知（可选）

不配置任何推送变量时，签到结果只会显示在状态面板中。配置后每次签到结果会推送到对应渠道：

- **Server酱 Max**：`SERVERCHAN_SENDKEY=scx-xxx`
- **PushPlus**：`PUSHPLUS_TOKEN=xxx`（可选 `TOPIC`）
- **Qmsg**：`QMSG_TOKEN=xxx`（可选 `QQ`、`BOT`）

推送内容中的 Token、推送密钥同样会自动脱敏；推送失败不影响签到，面板日志中会有记录。

---

## 🌐 自定义域名（可选）

1. 部署成功后进入 EdgeOne 项目 → **域名管理** → **添加自定义域名**。
2. 按页面提示到你的 DNS 服务商添加 **TXT 归属验证** 和 **CNAME** 记录。
3. 验证通过后等待状态变为「已生效」，HTTPS 证书会自动签发。

> 如果自定义域名没有在中国大陆备案，项目加速区域请选择 **overseas（海外）**，否则绑定自定义域名会提示 `Domain no icp`。

---

## 🧑‍💻 本地开发与 CLI 部署（可选）

```bash
# 安装依赖
npm install

# 本地开发（默认 http://localhost:8088）
npx edgeone makers dev

# 部署到 EdgeOne Makers
npx edgeone makers deploy . -n skyland-sign -a overseas
```

本地开发时可把变量写入 `.env`（已被 `.gitignore` 忽略，**不要提交**）：

```env
TOKEN=token1,token2
ACCESS_PASSWORD=your-password
TZ=Asia/Shanghai
```

---

## 🔌 接口说明

| 路径 | 方法 | 说明 |
| --- | --- | --- |
| `/` | GET | 签到状态面板（需先输入访问密码登录） |
| `/api/auth` | POST | 校验访问密码并写入登录 Cookie（7 天有效） |
| `/api/logout` | GET | 清除登录 Cookie 并返回登录页 |
| `/api/status` | GET | 返回今日状态、统计、角色列表与最近 40 条记录（需登录） |
| `/api/cron/sign` | POST | 执行一次签到并写入记录；网页按钮调用 `?source=web`（需登录），定时任务调用不带参数（免登录） |

`POST /api/cron/sign` 返回示例：

```json
{
  "success": true,
  "push_success": true,
  "logs": [
    "—— 账号 1/2 ——",
    "[明日方舟]角色某某#1234(官服)今日已签到",
    "—— 账号 2/2 ——",
    "[明日方舟]角色二号#5678(官服)今日已签到"
  ],
  "source": "web",
  "duration_ms": 6442,
  "recorded": true,
  "record_id": "179848XXXXXXX-xxxxxx"
}
```

---

## 🔐 安全与隐私

- 仓库中**不包含任何 Token、密码、密钥、`.env` 文件或本地配置**。
- Token、Server酱 SendKey、PushPlus / Qmsg Token 在日志、异常和推送正文中自动脱敏为 `*****`。
- `.gitignore` 已排除 `node_modules/`、`.env`、`.edgeone/` 等本地文件。
- 请只在 EdgeOne 项目的环境变量中填写敏感信息；不要写进 `README`、`edgeone.json` 或代码。
- 状态面板由 `ACCESS_PASSWORD` 保护：未登录只能看到密码验证页，接口返回 401；登录 Cookie 为 HttpOnly、SameSite=Lax，有效期 7 天。
- 修改 `ACCESS_PASSWORD` 并重新部署后，之前所有登录 Cookie 会自动失效；怀疑密码泄露时可立即更换。
- 如果怀疑 Token 泄露，请重新登录森空岛获取新 Token 并更新环境变量。

---

## ❓ 常见问题

**Q：部署后没有自动签到？**
先打开状态面板点「立即签到」确认 Token 和网络正常。定时任务由 `edgeone.json` 自动创建，时间是每天 09:00（北京时间），实际触发可能有秒级延迟；可在 EdgeOne 控制台的「定时任务 / 调度」中确认存在 `skyland-daily-sign`。

**Q：多账号怎么填？某个账号失效会影响其他账号吗？**
`TOKEN` 中用英文逗号分隔多个 Token 即可。各账号按顺序独立执行，一个失败不会中断其他账号；失败账号会在日志与面板中标记出来。

**Q：修改了 `TOKEN` 为什么不生效？**
EdgeOne Makers 修改环境变量后需要重新部署一次。到项目「构建部署」点击「重新部署」，或向 Git 仓库推送一次提交触发自动部署。

**Q：网站访问密码是什么？忘记了怎么办？**
网站访问密码就是环境变量 `ACCESS_PASSWORD`。忘记了就到 EdgeOne 项目 → 环境变量，把 `ACCESS_PASSWORD` 改成新密码并重新部署；旧登录状态会自动失效，用新密码登录即可。

**Q：为什么定时任务不需要访问密码？**
定时任务由 EdgeOne 内部每天 09:00 调用 `/api/cron/sign`（不带 `source=web`），中间件会直接放行；只有访问网站、查看状态和网页手动签到需要 `ACCESS_PASSWORD` 登录。

**Q：会不会封号 / 和 GitHub Actions 版有什么区别？**
本项目运行在 EdgeOne 自己的云函数上，不再依赖 GitHub Actions 定时任务；签到请求频率为每天一次（另加你手动点击的次数），与正常签到行为一致。请勿使用来路不明的 Token 或高频刷接口。

**Q：免费吗？**
EdgeOne Makers 免费版即可运行本项目：Cloud Functions 每月 100 万次调用、Blob 存储 1 GB、复杂操作（写/列举）20 万次、简单操作（读）100 万次、数据传输 10 GB。按每天 1 次签到计算，用量远远低于免费额度。

**Q：项目部署失败 / 页面 404？**
确认 EdgeOne 创建项目时选择的仓库根目录是整个仓库根目录（包含 `index.html` 和 `edgeone.json`），而不是子目录；等待部署日志显示成功后再访问。

**Q：支持《明日方舟：终末地》吗？**
支持。只要森空岛账号绑定了对应角色，程序会一并签到。

---

## 📁 项目结构

```text
skyland-sign/
├── index.html                        # 签到状态面板（无外部依赖）
├── middleware.js                     # 站点访问密码保护、登录态校验
├── edgeone.json                      # EdgeOne 配置：定时任务、函数时长
├── package.json                      # 依赖：@edgeone/pages-blob
├── cloud-functions/
│   ├── api/
│   │   ├── auth.js                   # POST /api/auth：校验访问密码并写入 Cookie
│   │   ├── cron/sign.js              # POST /api/cron/sign：签到 + 写入记录
│   │   └── status.js                 # GET /api/status：状态与历史记录
│   └── _lib/
│       ├── skyland.js                # 鹰角通行证登录 / cred / 角色签到
│       ├── did.js                    # 设备指纹 dId 生成
│       ├── push.js                   # Server酱 Max / PushPlus / Qmsg
│       ├── store.js                  # Blob 记录、节流、多账号日志解析
│       ├── http.js                   # fetch 封装
│       ├── main.js                   # 签到 + 推送 + 退出状态
│       └── util.js                   # 环境变量、日志脱敏
├── .gitignore
├── .env.example                      # 环境变量示例（不含真实密钥）
├── LICENSE
└── README.md
```

---

## 🙏 致谢与许可

- 原 Python 项目：[YueHen14/skyland-auto-sign](https://github.com/YueHen14/skyland-auto-sign)（MIT License）
- 本项目在其签到逻辑基础上移植为 Node.js，并改造成 EdgeOne Makers 多账号版本。
- 使用 [MIT License](./LICENSE) 开源。