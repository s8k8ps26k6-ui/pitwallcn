# LAPMETRY 维护入口

开发线基于 `0287f12`。先看 [AGENTS.md](../../AGENTS.md) 和 [现行设计规则](../homepage-3/DESIGN_GOVERNANCE.md)。旧版设计稿及架构快照用于查历史决定。下表路径相对 `src/`。

## 改一个功能，从哪里开始

| 要改的内容 | 入口 | 边界 |
| --- | --- | --- |
| 首页选站、切换视角 | `components/home-globe/home-globe.tsx` | `/` 和 `/home-next` 共用首页。地图、赛程、赛季导航和手机赛事脉搏共用选中的比赛 |
| 首屏、切后台、WebGL 不可用 | `components/home-globe/use-globe-runtime.ts` | 集中处理时钟、容器尺寸、减少动态效果和图形上下文。场景本身在 `components/atlas-v2/atlas-globe.tsx` |
| 比赛周面板 | `components/home-globe/race-panel.tsx` | 赛程和时区在同目录 `weekend-schedule.tsx`。拖动和吸附由 `components/atlas-prototype/use-race-sheet.ts` 负责，该目录仍有线上调用方 |
| 桌面赛季导航、手机底栏 | `components/home-globe/season-rail.tsx`、`components/mobile-race-dock.tsx` | 保持在首页内，切到数据页后卸载 |
| 赛历 | `components/season-calendar/season-calendar.tsx` | 月份链接指向筛选后该月第一站。赛道轮廓、国旗和站名格式见 `components/race-shared/` |
| 站点日期、场次、赛道 | `lib/atlas/race-detail.ts` | `getSeasonRaces` 汇总 `season-2026.ts`、`events-2026.ts` 和 `circuit-registry.ts`。具体场次来自 `lib/race-calendar.ts` |
| OpenF1 赛段选择 | `lib/session-selection.ts`、`lib/session-options.ts` | 前者负责加载和解析链接，后者只做过滤及排序。页面共用 `components/data-session-selector.tsx` |
| 成绩、圈速、天气、赛控 | `app/<路由>/page.tsx`、`lib/<模块>-service.ts` | 请求出口在 `lib/openf1-client.ts`。共享排版在 `app/data-pages.module.css`，页面独有样式放在页面旁 |
| 导航、全局外观 | `components/site-shell.tsx`、`components/site-header.tsx` | 先查仓库根目录 `tokens.css` 和 `app/globals.css`。单个组件的例外写进自己的 CSS Module |

## 三个容易改错的地方

1. **赛站和赛段有不同的标识。** 以日本站为例，地图选站用 `race.id`（`japan`），赛历和详情用 `eventId`（`/schedule?event=japan-gp-2026`、`/races/2026/japan-gp-2026`），线路查 `circuitId`。OpenF1 的 `?session=` 接收正整数赛段编号。旧赛段可以不在近期列表里，不要给它套用最新站名。
2. **时间和数据来源。** 首页自动选站使用同一时钟，手动选站优先。比赛周可切赛道当地时间和北京时间，未确认的时间保持待定。成绩最多取近期 5 站，每站按正赛、冲刺赛、排位赛排序。天气取 8 站，圈速和赛控各取 4 站，按已开始的赛段倒序。天气缺测时保留空缺，零值有效。上游没有数据时显示来源状态。实时计时仍未接入。
3. **抽屉和画布。** 手机抽屉只有收起和全屏两个停靠位置。正文独立滚动，点击和键盘也能操作。选站或拖动时保持 Canvas 实例。手机全球视角以约 70% 屏宽为目标，短屏受高度限制。地图地名使用英文，赛事信息使用中文。

## 验证改动

首次运行使用 `npm ci`，本地预览用 `npm run dev`。改动时先测相关部分，提交前集中跑完整检查。浏览器测试首次使用前执行 `npm run test:e2e:install`。

```sh
npm run typecheck
npm run lint
npm run test:unit
npm run build
PLAYWRIGHT_PRODUCTION=1 npm run test:e2e
git diff --check
```

- 赛段排序看 `scripts/session-options.test.mjs`。赛季和赛道逻辑看 `src/lib/atlas/*.test.ts`。
- 选站联动和筛选看 `tests/e2e/season-selection.spec.ts`。页面边界、加载错误和窄屏布局看 `tests/e2e/route-boundaries.spec.ts`。
- 移动 Chromium 项目关闭了 WebGL，用于覆盖降级路径。改动地球或抽屉后还要打开 WebGL 检查缩放、反向拖动、快速开合、旋转和减少动态效果。真机手感与性能需要单独记录。
