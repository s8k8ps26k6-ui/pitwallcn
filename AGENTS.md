# LAPMETRY agent instructions

For UI/UX design, implementation, and visual or interaction acceptance, follow [Design Governance](docs/homepage-3/DESIGN_GOVERNANCE.md). This is the current policy on this development line.

Before implementing or reviewing a UI change, load the actual `apple-design` skill from Emil Kowalski's skills repository. Install it in the execution environment if missing using:

```sh
npx skills@latest add emilkowalski/skills --skill apple-design -a codex
```

Upstream: https://github.com/emilkowalski/skills/blob/main/skills/apple-design/SKILL.md

Read the skill and relevant references; record its version. If unavailable, mark design review blocked. Hallmark and prior custom visual review checklists are historical only and must not be used as approval gates. Do not use Apple aesthetics as a substitute for LAPMETRY's own motorsport identity.

Keep design review, engineering QA and explicit user design approval separate. Preserve the existing engineering checks and protected routes and components. Do not merge main, deploy production or redesign unrelated surfaces solely because the review policy changed.
