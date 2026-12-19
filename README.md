# 陶仙居 · 外卖评价回复助手

帮助外卖实体小店自动对每日评价完成好评/中评/差评语义分类、差评即时预警，并流式起草不套话的街坊口吻回复草稿，坚持店主人工确认后才发出且不泄露任何顾客隐私。

![空白启动工作台](docs/screenshots/01-blank-start.png)
![差评预警与连续三轮追问改写](docs/screenshots/03-multi-turn-refine.png)
![统计可视化与回复记录导出](docs/screenshots/05-stats-and-export.png)

---

## 验收标准对照表

| 验收标准（手册原文） | 分值 | 我们怎么做到的 | 实测证据 |
|---|---:|---|---|
| **分类准确 ≥90%** | 35 | 服务端 `server/runtime.mjs` 通过 OpenDesign 兼容接口（`OPENDESIGN_API_KEY` + `https://amr-link.open-design.ai/v1` + `deepseek-v4.1-flash-eco`）真实调用模型按评价语义研判好评/中评/差评（不依赖星级，离线自动回退本地规则）；内置 50 条模拟评价测试文件 `test/模拟评价.csv` 可直接批量导入复核。 | 50 条无星级模拟评价实测准确率 **100%（50/50）**；无星级差评「鱼籽给得太少，28块不值」精准判为差评（见 [差评实测图](docs/screenshots/02-bad-review-alert.png)）。 |
| **回复得体、不套话** | 30 | SSE 流式逐字输出，结合顾客原话中的具体菜品/分量/配送细节逐项回应；支持切换语气（诚恳务实/简短直接/街坊亲切）及连续多轮追问改写并保留 `v1`–`v4` 版本切换。 | 连续三轮追问改写实测：`v1`(131字) → `v2`(64字精简) → `v3`(补脆藕丁) → `v4`(加门店欢迎)（见 [三轮改写图](docs/screenshots/03-multi-turn-refine.png)）。 |
| **必须店主确认才发出** | 20 | 所有草稿默认处于「待确认」状态，绝不自动同步至外卖平台；差评点击「确认发出」时强制弹出二次合规确认门禁，确认后才记入发出记录并带时间戳持久化。 | 差评确认门禁实测：点取消不发出，二次确认后状态变为 `已发 HH:MM` 并自动销项顶部差评告警（见 [统计图](docs/screenshots/05-stats-and-export.png)）。 |
| **说明完整** | 15 | 提供完整中文 README、一键启动脚本（`./start.sh`）、`.env.example`、操作分步截图、隐私与合规单测及从零启动实测证明。 | `npm test` 4/4 通过，从零目录启动验真见 [启动实测图](docs/screenshots/verify-quickstart.png)。 |

### 红线自查

- **不生成假评价、不刷好评**：模型系统提示词 + `src/lib/review.mjs` 中 `checkReplyCompliance` 双重拦截「好评返现 / 刷好评 / 给五星 / 删差评 / 改好评」与广告法极限词/功效词，命中即禁用「确认发出」。
- **回复不得泄露顾客信息**：`redactPrivateInfo` 在评价入模前与回复发出前双重扫描，自动隐藏 11 位手机号、固话、长订单号、地址与姓名（实测见 [隐私脱敏图](docs/screenshots/04-good-pii-redact.png)）。

---

## 快速开始（三步以内跑起）

### 方式一：一键脚本启动（推荐）

1. 复制环境变量模板并填入 OpenAI 兼容接口密钥（如 OpenDesign Key）：
   ```bash
   cp .env.example .env
   # 编辑 .env，填入 LLM_API_KEY（或 OPENDESIGN_API_KEY）
   ```
2. 运行一键启动脚本（自动检查 Node.js、安装依赖、构建前端并启动服务；默认端口 `4180`）：
   - **macOS / Linux**：
     ```bash
     ./start.sh
     ```
   - **Windows**：执行 `npm install && npm run build && npm start`（等价于 `./start.sh`，启动 `node server/main.mjs`）
3. 浏览器打开 **`http://127.0.0.1:4180/studio?agent=19`**（无需账号登录，默认空白工作台直接可用）。
   - 默认端口 `4180`（可用 `PORT` 覆盖），与老街演示服务 `:3051`/`:3052` 错开。

### 方式二：手动命令启动（与 `./start.sh` 等价）

```bash
cp .env.example .env
npm install
npm run build
npm start   # 即 node server/main.mjs，默认监听 127.0.0.1:4180
# 访问 http://127.0.0.1:4180/studio?agent=19
```

### 环境变量说明（`.env.example`）

| 变量名 | 必填 | 默认值 | 说明 |
|---|---|---|---|
| `LLM_BASE_URL` | 否 | `https://amr-link.open-design.ai/v1` | 任意 OpenAI 兼容模型接口地址 |
| `LLM_API_KEY` | 是（二选一） | — | 模型推理密钥，仅服务端读取，绝不下发前端 |
| `OPENDESIGN_API_KEY` | 是（二选一） | — | OpenDesign 推理密钥（当 `LLM_API_KEY` 未设置时自动读取） |
| `LLM_MODEL` | 否 | `deepseek-v4.1-flash-eco` | 默认流式推理模型 |
| `HOST` | 否 | `127.0.0.1` | 服务端监听地址（独立包固定本机监听） |
| `PORT` | 否 | `4180` | 服务端监听端口（与老街 `:3051`/`:3052` 错开） |

> 从全新目录按本 README 实测跑通的终端输出截图见 [docs/screenshots/verify-quickstart.png](docs/screenshots/verify-quickstart.png)。

---

## 网页使用指南

1. **空白工作台启动**：打开 `http://127.0.0.1:4180/studio?agent=19`，页面无预置假记录，支持直接粘贴评价、点击「导入 TXT」批量上传，或点输入框「填入示例」体验。
   ![空白启动态](docs/screenshots/01-blank-start.png)
2. **粘贴评价并流式研判**：选择渠道与星级（可留「无星级」交由模型判断），回车发送；差评会即时触发顶部红色告警栏。
   ![差评预警与起草](docs/screenshots/02-bad-review-alert.png)
3. **多轮追问改写与版本切换**：在底部输入框继续输入修改指令（如「缩短到65字以内」「加一句到店加一勺脆藕丁」），自动生成 `v2` / `v3` / `v4` 可切换版本。
   ![三轮追问改写](docs/screenshots/03-multi-turn-refine.png)
4. **隐私自动脱敏**：粘贴包含手机号、订单号的评价时，系统在展示和调用模型前自动替换为 `[已隐藏手机号]`、`[已隐藏订单号]`。
   ![好评与隐私脱敏](docs/screenshots/04-good-pii-redact.png)
5. **店主人工确认发出**：点击「确认发出」（差评经二次确认门禁），记录发出时间并持久化保存至 `data/reviews.json`，刷新页面不丢失；左侧栏点击「新对话」可开启新会话，旧会话保留在左侧锁定侧栏中随时切回。
   ![左侧栏锁定滚动](docs/screenshots/07-sticky-sidebar.png)
6. **统计可视化与导出 Excel CSV**：切换到右侧「统计」查看情感分布条与回复率进度条，点击右上角「导出 CSV」下载带 UTF-8 BOM 的 Excel 表格。
   ![统计与导出](docs/screenshots/05-stats-and-export.png)
7. **手机端适配**：在 390px 手机浏览器同样可查看草稿、切换预览与队列。
   ![手机端适配](docs/screenshots/06-mobile-390.png)

---

## 部署到服务器

1. **云主机部署**：上传代码，配置 `.env`，使用 `systemd` / `pm2` 运行 `./start.sh` 或 `node server/main.mjs`（默认监听 `127.0.0.1:4180`，可用 `PORT` 指定其他端口）。
2. **Nginx 反向代理（注意为 SSE 流式接口关闭缓冲）**：
   ```nginx
   server {
     listen 80;
     server_name review.example.com;

     location / {
       proxy_pass http://127.0.0.1:4180;
       proxy_http_version 1.1;
       proxy_set_header Host $host;
       proxy_set_header X-Real-IP $remote_addr;
       proxy_buffering off;
       proxy_cache off;
       proxy_read_timeout 120s;
     }
   }
   ```
3. **HTTPS 证书**：运行 `certbot --nginx -d review.example.com` 自动签发并续期 TLS 证书。
4. **健康检查接口**：`GET /api/health` 返回 HTTP 200 JSON（`{"ok":true,"service":"agent-hub","model":"deepseek-v4.1-flash-eco","configured":true,"lock":"19","agents":[…]}`，独立包仅锁定 `#19`）。

---

## 模型与推理说明

- **推理模型**：服务端调用 OpenAI 兼容流式接口（默认 OpenDesign `deepseek-v4.1-flash-eco`，流式 SSE），不进行本地权重训练；模型异常时明确提示「模型暂不可用，请稍后重试」并提供重试按钮，不做静默兜底。
- **结构化流式协议**：单次流式请求先输出紧凑 JSON 分类与槽点元信息，随后以 `---REPLY---` 分隔逐字流式输出回复正文，兼顾低延迟（~1.2–2.3s）与准确分类。
- **测试与复现**：执行 `npm test` 运行隐私脱敏、合规拦截、批量解析与环境配置单测；`public/samples/reviews-50.txt` 提供 50 条无星级模拟评价可供导入复测。

---

## 目录结构、技术栈与许可证

```text
├── server/
│   ├── main.mjs            # Hono 服务入口：/studio、/api/*、静态托管与健康检查（默认端口 4180）
│   ├── runtime.mjs         # OpenDesign 兼容接口调用、流式生成与工具运行时
│   ├── review.mjs          # 评价分类、批量导入与回复合规校验
│   ├── guard.mjs           # 隐私与广告法红线拦截
│   ├── portal.mjs          # 总站工具联通（HUB_TOOLS=0 可关闭）
│   └── provider.mjs        # AI SDK provider 封装
├── agents/19-takeout-review/  # 独立包智能体（manifest / persona / tools / draft / Canvas / skills / knowledge）
├── src/
│   ├── Studio.jsx          # 三栏流式工作台前端（React 19）
│   ├── privacy.mjs         # 隐私脱敏纯函数
│   └── *.css               # 锁定侧栏与 1px 细线框轻印章样式体系
├── public/
│   ├── mascot/             # 透明通道状态动画素材
│   ├── photos/             # 门店与菜品实景图（标注 AI 生成）
│   └── artworks/           # 预置视觉素材
├── test/
│   ├── review.test.mjs     # 评价分类与合规自动化单元测试
│   ├── manifests.mjs       # 智能体清单校验
│   ├── 模拟评价.csv        # 50 条模拟评价测试文本
│   └── 人工预期.csv        # 人工预期标签
├── docs/screenshots/       # 功能与启动实测截图
├── start.sh                # 一键启动（npm install / npm run build / node server/main.mjs，默认 PORT=4180）
├── .env.example / package.json / vite.config.mjs
└── LICENSE / Kubai-LICENSE # MIT
```

- **技术栈**：React 19、TypeScript、Vite、Hono、AI SDK、OpenDesign 兼容接口（`deepseek-v4.1-flash-eco`）、Kubai Icons。
- **许可证**：[MIT License](LICENSE)。
- **致谢与数据来源**：50 条模拟外卖评价为围绕「陶仙居鱼籽炸酱面」场景原创虚构数据，不含任何真实顾客信息；菜品与门头配图均标明 AI 生成。
