# 陶仙居外卖评价回复助手

[打开工作台](https://review.citygenius.top/) · [下载 50 条模拟评价](test/模拟评价.csv)

## 评价分类与提醒

店主可以粘贴评价，也可以导入 CSV 或 TXT 文件，每批最多 50 条。系统按好评、中评和差评分组，优先显示差评和待处理数量。两组各 50 条的模拟评价中，本地分类结果分别有 50 条与预设分类一致。

## 回复草稿

回复围绕顾客提到的具体问题起草。例如顾客反映少送配菜，草稿会先回应漏送问题，再请顾客通过平台联系门店核对。店主可以调整语气和处理方式。系统会隐藏电话、订单号等个人信息。

## 店主确认

回复先存为草稿，差评需要再确认一次。确认后写入本地记录，店主可导出 CSV。实际发布由店主复制到外卖平台完成，工具不会自动发出回复。

## 操作截图

[导入评价](docs/screenshots/01-blank-start.png) · [差评提醒](docs/screenshots/02-bad-review-alert.png) · [修改回复](docs/screenshots/03-multi-turn-refine.png) · [隐藏个人信息](docs/screenshots/04-good-pii-redact.png) · [统计与导出](docs/screenshots/05-stats-and-export.png)

## 本地运行

使用 Node.js 24，在仓库根目录执行：

```bash
npm install
npm run build
bash start.sh
```

打开[本地工作台](http://127.0.0.1:4180/studio?agent=19)。运行测试用 `npm test`，检查代码用 `npm run lint`。在线生成文案需在服务端配置 `OPENDESIGN_API_KEY`。

[架构图](docs/architecture.png) · [网页](src/) · [接口](server/) · [业务模块](agents/) · [测试](test/)
