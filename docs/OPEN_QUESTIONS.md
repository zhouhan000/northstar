| 日期 | 问题 | 采用的默认方案 | 影响范围 |
| --- | --- | --- | --- |
| 2026-11-26 | 白名单未列出 React、React DOM 和 Node 的类型声明。 | 添加 `@types/react`、`@types/react-dom`、`@types/node` 为开发依赖，分别用于 JSX、React DOM 入口和 Vite 的 Node 配置。TypeScript 需要这些上游类型才能执行严格检查。 | 阶段 0 类型检查 |
| 2026-11-26 | 技术设计将 Playwright 配置和 `e2e` 脚本列入最终目录与脚本清单。 | 按阶段计划在阶段 7 一并配置 Playwright、axe 和 `e2e` 脚本。阶段 0 只预留测试目录并运行组件冒烟测试。 | 阶段 0、7 测试工具链 |
| 2026-11-26 | 当前 `eslint-plugin-jsx-a11y` 的 peer 声明最高支持 ESLint 9，而 npm 已将 ESLint 9 标为不再维护。 | 保留兼容的 ESLint 9 并锁定安装结果。等插件声明支持后再升级。 | 开发期 Lint |
