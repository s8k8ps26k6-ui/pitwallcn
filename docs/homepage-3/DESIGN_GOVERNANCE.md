# LAPMETRY 3.0 — Design Governance: Apple Design

状态：现行设计审查制度；具体产品设计仍待用户批准。本文件替换原有视觉与交互审查规则，不代表现有页面通过验收。适用于本开发线的所有后续 UI/UX 变更，包括 Homepage、Atlas、Calendar、Race Week 和 Race Detail。

## 1. 唯一现行设计审查 Skill

采用 Emil Kowalski 的 `apple-design`（第三方 Web 设计工程 Skill，源于 Apple WWDC 设计原则，不是 Apple 官方认证）作为主要且唯一具有设计审核权的 Skill。

- 上游：https://github.com/emilkowalski/skills/blob/main/skills/apple-design/SKILL.md
- Codex 安装入口：`npx skills@latest add emilkowalski/skills --skill apple-design -a codex`
- 每次设计实施前与设计验收前必须读取实际 Skill 及当前问题所需引用，记录使用的上游版本。若不可读取，标记 DESIGN REVIEW BLOCKED，不得以自编清单冒充 Skill 审查。
- Hallmark 以及此前自定义设计审查规则不再拥有设计通过或否决权，不得与 Apple Design 并行作为审批门槛。旧报告和日志仅保留作历史证据。若发现旧的强制审查调用，解除其设计审批作用。
- Apple 官方 HIG（https://developer.apple.com/design/human-interface-guidelines/）与适用的 Web 无障碍标准用于核对依据，不新增第二套设计审批 Skill。

## 2. LAPMETRY 产品边界

保留 Motorsport-first、Globe-first、真实地球与真实赛事数据、项目独立品牌和用户已确认的页面保护范围。Apple Design 是体验与设计质量标准，不是照抄苹果产品外观的要求。不强制白色背景、Liquid Glass、系统图标、统一大圆角或任意固定材质。任何原有切角、方形按钮、通栏抽屉、字标、固定 220ms 动效均无默认保留权；用户已经否决的方案不得作为现行标准复用。

移动抽屉仍只有收起/全屏两个最终状态；保持内容原生独立滚动、明确点击入口、底层页面不被拖动、地球 Canvas 连续性。现有生产首页与 Atlas 核心受保护；本制度变更本身不授权产品视觉重写或部署。

## 3. 审查流程

1. 实施前读取 Skill，以真实页面、截图、源码和用户确认的产品目标识别问题，不先套控件模板。
2. 审查构图和信息优先级、文字、间距、材质、导航、状态反馈与品牌；判断界面是否清楚、有辨识度且没有无意义装饰。
3. 审查交互实际行为：触摸反馈、跟手、反向中断、释放速度衔接、边界处理、手势冲突、滚动归属、空间关系及减少动效偏好。仅固定时长 CSS 动画、静态截图或模拟状态不能证明手势体验通过。
4. 依据实测核对可访问性：触控命中区、焦点、对比度、键盘替代操作、文字缩放与系统偏好；44 CSS px 移动主要控件命中区是项目目标，不等同于所有 Web 标准。
5. 每项问题记录页面/组件、环境、证据、对应 Skill 原则、严重程度、影响、建议及复验结果。区分实测、源码推断、审美判断和未验证。不能仅因没有明显违规即宣布设计优秀。
6. 真实浏览器分别核验桌面与移动；涉及 Globe、手势或 iOS 的变更必须补充真实 WebGL 与 Safari/真机证据，记录拖动、打断、快速反复操作及性能。若不可用则保留未验证，不用降级静态图或 Chromium 容器替代。

## 4. 独立的验收状态

- DESIGN REVIEW：BLOCKED / FAILED / PASSED（基于实际 Apple Design Skill 与证据）
- ENGINEERING QA：独立执行 build、typecheck、lint、unit、可用环境 E2E、diff 检查，以及既有数据、性能与回归检查。
- USER DESIGN APPROVAL：PENDING / APPROVED / REJECTED；只能由用户针对具体提交和预览明确决定。

三者不得互相代替。没有真实环境证据时，不得对相关设计宣布 PASSED。用户否决则重新评估方向，而非不断修饰已被否决的结构。所有技术阻塞和历史未验收项继续有效，见 ARCHITECTURE_AND_QA.md。

[早期设计与验收记录](design-history.md)保留用于追溯。3.0 的产品范围以当前任务和[维护指南](../architecture/maintenance.md)为准。
