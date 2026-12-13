# LAPMETRY 3.0

**Motorsport first. Data second. Globe first.**

面向中文观众的独立 F1 赛事与数据网站。Next.js 15 App Router、React 19、TypeScript、Three.js 和 WebGL2。本站与 Formula 1、FIA、车队及数据提供方没有隶属关系。

## 从选站到赛段

- 首页 `/` 提供全球视角、欧洲近景、ROUND 选站和比赛周摘要。例子见 `/?station=japan&view=global`。旧 Atlas 入口跳到首页。
- 赛历 `/schedule?event=japan-gp-2026` 可筛选冲刺周末、收藏赛事及赛道。收藏只保存在当前浏览器。
- 详情 `/races/2026/japan-gp-2026` 提供赛程、技术图、立体线路与比赛数据。添加 `?section=data` 查看成绩。切换赛控、圈速或天气时只加载所选内容，赛段与视图可通过链接分享。
- 比赛结果、赛控、圈速和天气共用赛事与赛段校验。例子见 `/races/2026/abu-dhabi-gp-2026?section=data&view=weather&session=11436`。本地赛历仅覆盖 2026，早年 OpenF1 赛段可用编号直接访问。
- 积分和车手使用 Jolpica。实时计时未接入。资讯源待授权，赛前报告只展示已有的有效结果。天气与计时可能缺测，本站不生成补值。

## 本地开发

使用 Node.js 22.18+ 或 24 与 npm。无需前端密钥。安装依赖后以 `npm run dev` 开发。

```sh
npm ci
npm run typecheck
npm run lint
npm run test:unit
npm run build
npm run test:e2e:install
PLAYWRIGHT_PRODUCTION=1 npm run test:e2e
```

已有 Chromium 可设置 `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`。生产构建用 `npm start` 预览。Playwright 会独立启动 3100 端口。

## 维护与使用范围

[维护指南](docs/architecture/maintenance.md) · [设计规则](docs/homepage-3/DESIGN_GOVERNANCE.md) · [安全报告](SECURITY.md) · [历史版本](docs/history/readme-milestones.md)

本开发线自 `7c03cdf` 后的维护者新增原创内容按 [LICENSE](LICENSE) 保留权利。历史 MIT 授权继续有效，见 [LICENSE-MIT](LICENSE-MIT)。第三方数据、赛道几何、图片、字体、商标与独立授权软件按各自条款使用。参阅[来源与权利清单](THIRD_PARTY_NOTICES.md)。
