# LAPMETRY 维护指南

## 2027 赛历预览与 2026 归档

首页的「2027 预览」进入 `/schedule?season=2027`，`&format=sprint` 只列冲刺周末。`/schedule`、`/schedule?season=2026`、旧地球选站、收藏和带 `session` 的 2026 数据链接保留原有行为。预览不扩展地球赛道注册表。

- 2026-12-24 核对 [FIA 公告](https://www.fia.com/news/2027-fia-formula-one-world-championship-calendar-announced)、[F1 赛历及认证条件](https://corp.formula1.com/2027-calendar-announced-with-10-sprint-events/) 和 [F1 现行赛历](https://www.formula1.com/en/racing/2027)。24 站含 10 个冲刺周末，季前测试不计轮次。伊斯坦布尔仍标注须通过 FIA 赛道认证。
- 在 `src/lib/atlas/season-2027.ts` 按 [FIA 当地时刻表](https://www.fia.com/events/fia-formula-one-world-championship/season-2027/2027-fia-formula-1-start-times) 录入首日、赛制及五个赛段，以 [F1 公布的开赛时间](https://www.formula1.com/en/latest/article/official-grand-prix-start-times-for-2027-f1-season-confirmed.1rQfmyNMmlfKoSXqRXuP6G) 交叉核对。每个赛段按所在日的赛道时区换算，北京时间可能跨日。更新时复核墨尔本夏令时、拉斯维加斯周四至周六及跨月周末。月份导航以当地正赛日归类。
- `/races/2027/<eventId>` 只展示计划时间。即使附带旧赛段参数也不加载成绩、预测、天气或其他 OpenF1 数据。未来接入时逐站核实当年的 `meeting_key`、`circuit_key` 和 `session_key`，再单独开放对应数据入口。预览数据不可由 2026 赛站推导。
- 执行 `npm run test:unit`，构建后用 `PLAYWRIGHT_PRODUCTION=1 npm run test:e2e -- tests/e2e/calendar-preview.spec.ts tests/e2e/season-selection.spec.ts tests/e2e/race-data.spec.ts tests/e2e/event-identity.spec.ts` 核对新旧入口。

## 赛事标识

2026 年的 22 个周末在 `src/lib/atlas/season-2026.ts` 定义。按赛道当地日历日确定周末，包含当地结束日。比赛周状态并不证明比赛正在进行。赛程由 `events-2026.ts` 读取 `race-calendar.ts`。未确认的开赛时间不参与赛段倒计时。

`race-detail.ts` 中的 `getSeasonRaces` 汇总赛历和赛道。日本站的地图编号是 `japan`，详情主键是 `japan-gp-2026`。在 `src/lib/event-source.ts` 维护单独核对的 OpenF1 年份、meeting 1281 和 circuit 46。轮次、国家、城市和名称均不能替代主键。新增赛季需复核 OpenF1 meetings 与 sessions，检查同国多站、冲刺周末、取消和改期。不要直接导入候选报告。

- `session-selection.ts` 负责校验查询、筛选已开始且未取消的赛段。本站链接只查对应 meeting。全季入口只读一次年度赛段表。旧 `?session=` 深链接查单个编号。无法验证时显示空状态，禁止改用 latest。
- 分站链接由 `raceDataHref` 生成。详情的 `section=data` 只渲染所选的服务端面板，默认成绩。切换 `view` 时沿用 `session`，禁用预取。圈速排名和差距由该赛段记录圈速计算，与比赛名次分开。
- 带 `event` 的旧数据页和 `/race-weekend` 转至对应详情，旧 `section=recap` 等同于 `section=data`。无赛事标识的旧入口保留跨站选择与历史赛段查询。`/live` 仅作断开说明。
- `/atlas-v2` 与 `/atlas-v2/prototype` 重定向到首页并保留参数。`station` 可传站名编号或 eventId。`view` 恢复全球、欧洲或分站焦点。收藏继续使用原有本地存储键。

## 渲染与交互

首页入口在 `src/components/home-globe`，视口和时钟由 `use-globe-runtime.ts` 管理。抽屉只有收起和全屏两个手机停靠状态。正文独立滚动，选站和拖动不得重建 Canvas。短横屏使用侧栏。

`atlas-v2/atlas-globe.tsx` 组织节点、标签和命中测试。`globe-camera.tsx` 管理投影、惯性、飞行和视口同步。`earth-system.tsx` 与 `earth-shaders.ts` 管理光照、材质和纹理。后台或抽屉全屏时暂停帧循环。可用 `/?measure=1` 检查 Canvas 生命周期和渲染计数，不能用它推断真机 GPU 帧率。

在仓库根目录用 Blender 4.3 执行 `blender -b -t 2 -P scripts/render-circuits.py -- japan monaco italy`，去掉末尾三个编号会更新所有线路。技术图与立体图共用已有中心线。厚度、路宽和光照为示意。地图原点及线路顺序依赖来源，发布前需逐站核对当季 FIA 图。资产授权见根目录清单。

## 请求与发布

- OpenF1 只在服务端调用。旧的通用代理及三个 f1 API 已移除。测试可将 OPENF1_BASE_URL 指向受控数据服务。请勿把任何凭据放入浏览器变量或 URL。
- 单实例内同 URL 合并请求，最多 16 个在途、每固定分钟预算 60 次，热缓存最多 32 项，每项不超过 256 KiB、30 秒。Next 缓存另有 60 秒重验证。读取超时默认 6.5 秒，应用读取上限 16 MiB。冷启动和多实例不会共享预算。上游故障仍可能导致部分模块不可用。
- CSP 允许框架内联脚本与样式，生产禁用 eval 和浏览器源映射。Preview 的 noindex 只约束索引，身份访问由 Vercel Deployment Protection 控制。公开网页下发的 JS 和素材仍可读取。
- 月度日历检查只上传候选报告。手动运行并选择 draft 才给独立作业写入权限。创建草稿需要 GitHub Actions 的 PR 权限。质量工作流按 main 与手动触发规则运行。
- 发布前按 README 运行检查和 `git diff --check`。私有化前需核对 Vercel 项目所有者的 GitHub Login Connection、私有仓库授权、Actions 免费额度和应用访问范围。线上部署与设计验收分别记录。
