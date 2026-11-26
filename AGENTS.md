# AGENTS.md — NORTHSTAR

开始任何工作前先读 docs/REVIEW_ADDENDUM.md，再读 docs/CODEX_HANDOFF.md，并按交接文档的顺序阅读其余文档。

- 按 docs/IMPLEMENTATION_PLAN.md 的阶段顺序工作，每阶段 `npm run check` 全绿后再继续。
- 不添加付费 API、运行时外部请求或白名单之外的依赖。
- 不虚构数据，不使用「AI 分析」措辞。
- 业务计算只在 src/domain/selectors。页面不直接访问 localStorage。
- 颜色、间距和字体使用 tokens.css 的令牌。UI 变更遵循 docs/DESIGN_BRIEF.md，并用 Impeccable 做设计审查。
- 文档未覆盖的问题记入 docs/OPEN_QUESTIONS.md，并按保守默认方案继续。
