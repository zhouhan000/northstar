## 阶段 0 — 完成（2026-11-26）

- 完成：在本地 Git 中导入 `PRODUCT.md` 与八份原始规格。建立 Vite / React / TypeScript 脚手架、阶段 0 npm scripts、目录骨架和 ESLint / Prettier / Vitest 工具链。首页仅渲染 NORTHSTAR 标题。HTML 包含中文语言声明、带安全区的 viewport、纸色 theme-color 与森林绿北刻度 favicon。
- 遗留：数据层、路由、设计令牌、应用外壳与业务模块按阶段计划交付。Playwright、axe 和业务 E2E 在阶段 7 接入。
- 与文档的偏差（及理由）：React、React DOM 和 Node 的类型声明作为开发依赖补齐，版本选择与阶段边界见 [OPEN_QUESTIONS.md](OPEN_QUESTIONS.md)。根目录 DESIGN.md 采用 A-12 指针。
- 验证：
  - `npm ci --offline` 使用已下载的 npm 缓存成功复装。`npm run check` 通过类型检查、Lint、1 个 Vitest / RTL 冒烟测试与生产构建，满足 **AT-QG-02**。初始 JS gzip 体积为 68.63 kB。
  - 对临时用例运行 `eslint --format json`，确认存储适配器目录外的裸 `localStorage`、`window.localStorage`、`globalThis.sessionStorage` 和 `self.sessionStorage` 均触发错误，目录内同样的用法通过。跨 feature 的内部导入触发错误，公开入口与本 feature 的内部导入通过。临时文件已删除。
  - `npm run dev -- --host 127.0.0.1 --port 5173 --strictPort` 的首页和转换后的 TSX 入口均成功响应。通过 `npm run preview -- --host 0.0.0.0 --port 3000 --strictPort` 启动生产预览。Chromium 在 1280×800 和 375×812 下均呈现标题，无横向溢出、控制台警告或错误，页面请求均为同源。favicon 返回 HTTP 200。此项只覆盖脚手架首页。
  - 将解压文件与 ZIP 条目逐字节比较，九份原始文档一致。
- Impeccable：使用 `npx --yes impeccable@4.11.0 install --providers=codex --scope=project` 安装。由于用户目录只读，将已通过官方 SHA-256 清单校验的引擎 0.1.30 放到项目启动器的本地 bin 目录。读取已安装的 SKILL.md 后，执行 `engine-probe` 和 `context`，确认项目根目录、PRODUCT.md 与 DESIGN.md 被识别。使用本地 Chromium 执行两种视口的 `detect --json` 和 `shot`，两次检测均返回空数组并生成两张截图。扫描只覆盖阶段 0 首页。
- Impeccable 后续项：本地技能、引擎和钩子配置由安装器管理。Codex 钩子文件已生成，`hooks status` 显示已接线，自动触发尚待 Codex 会话内通过 `/hooks` 授权并验证。`context` 提示原始 PRODUCT.md 采用旧格式，本次保留原文。
