<p align="center"><img src="docs/icon.svg" width="64" alt=""></p>
<h1 align="center">陶仙居外卖评价回复助手</h1>

先把需要处理的差评挑出来，帮店主起草一条针对具体问题的回复，定稿前再核对承诺。

[▶ 在线体验](https://review.citygenius.top/) · [🏠 数命平台总站](https://hub.citygenius.top/) · 演示视频：待补

## 对照赛题

### #19 · 要做什么

| 要求 | 实现方式 | 状态 |
| --- | --- | :---: |
| 读入评价，按好评、中评、差评分类 | 导入 CSV、TXT 或粘贴评价，按好评、中评、差评分组；每批最多 50 条。 | ✅ |
| 生成回复草稿，店主确认后才发出 | 店主逐条定稿，差评要再确认一次。确认只写本地台账，需手动复制到外卖平台发布。 | ⚠️ |
| 差评即时提醒店主 | 差评分组置顶，页内显示待处理数量，并可跳到首条差评。 | ✅ |

### 验收标准

| 标准 | 分值 | 实测证据 |
| --- | ---: | --- |
| 分类准确 ≥90% | 35 | `npm test`：本地分类器在内置和独立 CSV 两组模拟评价上分别为 50/50、50/50；不代表线上准确率。 |
| 回复得体、不套话 | 30 | 缺送样例的草稿回应缺错问题；50 条本地草稿通过用词检查，语气由店主复核。 |
| 必须店主确认才发出 | 20 | 缺确认或跳过差评复核返回 422；重复确认不重复记账，试图改写已确认回复返回 409。 |
| 说明完整 | 15 | 5 项测试通过，含分批失败、个人信息过滤、台账隔离和 CSV 导出。 |

### 试一条差评

导入 [模拟评价](test/模拟评价.csv)，选择一条差评，把处理方式改成门店能兑现的承诺。第一次确认后检查文案，第二次确认才会记入台账。导出 CSV 可核对结果。

## 架构

![陶仙居外卖评价回复助手架构图](docs/architecture.png)

- 前端：React 19 + Vite，`agents/19-takeout-review/Canvas.jsx` 负责导入、分组和确认。
- 后端：Node.js + Hono，`/api/reviews/batch-classify` 分批分析，`/api/reviews/confirm` 校验定稿。
- 存储：浏览器保留会话；确认记录按会话写入 `.local/ledger/` 下的 JSON 文件。
- 模型：OpenDesign 的 `deepseek-v4.1-flash-eco` 用于在线分类和回复改写；本地规则可初分和拟稿。图片识别调用 Tesseract 的 `chi_sim+eng` 语言包。

[下载交互架构图](docs/architecture.html)（保存后用浏览器打开）

## 快速开始

使用 Node.js 24 和 npm，在仓库根目录执行：

```bash
npm install --no-audit --no-fund
npm run build
npm test
bash start.sh
```

打开 [本地工作台](http://127.0.0.1:4180/studio?agent=19)。端口可用 `PORT` 调整。

配置见 [.env.example](.env.example)。在线功能从运行环境读取 `OPENDESIGN_API_KEY`。如需识别图片，另装 Tesseract 及简体中文、英文语言包；纯文字导入不需要。

## 目录结构

<details>
<summary>展开两层源码目录（省略依赖、缓存和构建产物）</summary>

```text
.
├── .env.example
├── .gitignore
├── Kubai-LICENSE
├── LICENSE
├── README.md
├── agents/
│   └── 19-takeout-review/
├── docs/
│   ├── architecture.html
│   ├── architecture.png
│   ├── icon.svg
│   └── screenshots/
├── index.html
├── package.json
├── public/
│   ├── artworks/
│   ├── mascot/
│   └── photos/
├── scripts/
│   └── measure-classification.mjs
├── server/
│   ├── guard.mjs
│   ├── main.mjs
│   ├── portal.mjs
│   ├── provider.mjs
│   ├── review.mjs
│   └── runtime.mjs
├── src/
│   ├── KubaiIcon.tsx
│   ├── Machine.jsx
│   ├── Mascot.jsx
│   ├── ObjectIcon.jsx
│   ├── Penguin.jsx
│   ├── Portal.jsx
│   ├── Resizer.jsx
│   ├── Sidebar.jsx
│   ├── StepsCard.jsx
│   ├── Studio.jsx
│   ├── Think.jsx
│   ├── Welcome.jsx
│   ├── clean-orb.jsx
│   ├── common.jsx
│   ├── data/
│   ├── hub.css
│   ├── icons.jsx
│   ├── kubai-data.ts
│   ├── main.jsx
│   ├── portal.css
│   ├── privacy.mjs
│   ├── sidebar.css
│   ├── single.jsx
│   ├── steps.css
│   ├── studio.css
│   ├── think.css
│   └── welcome.css
├── start.sh
├── test/
│   ├── manifests.mjs
│   ├── review.test.mjs
│   ├── 人工预期.csv
│   └── 模拟评价.csv
└── vite.config.mjs
```

</details>

## 合规与红线

- **不生成假评价、不刷好评**：模拟评价用于验收；工具只为已有评价拟回复，不代发、不提供刷评功能。
- **回复不得泄露顾客信息**：`src/privacy.mjs` 过滤姓名、电话和订单号，`server/guard.mjs` 再检查回复。发布前请手动核对遗漏。

## 截图

![差评提醒](docs/screenshots/02-bad-review-alert.png)

![修改草稿](docs/screenshots/03-multi-turn-refine.png)

![顾客信息脱敏](docs/screenshots/04-good-pii-redact.png)

![统计与导出](docs/screenshots/05-stats-and-export.png)
