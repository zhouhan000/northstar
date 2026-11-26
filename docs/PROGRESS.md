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

## 阶段 1 — 完成（2026-11-26）

- 完成：实现 Zod 和推导类型、日期与 ID 工具、主数据/备份/损坏原文三键适配器、版本检查和迁移框架、三种种子、导入预览和导出。实现 headless BootGate、Store、React hooks、CRUD、八秒撤销和备份后替换。普通保存按 250ms 防抖，页面隐藏和离开时由本地适配器同步刷写。
- 遗留：仅支持数据 v1。迁移框架与确认流程通过夹具测试，暂无真实旧版本数据可迁移。阶段 2 接入真实路由与界面，包括文件选择和下载、导入与重置确认、容量提示、保存失败和内存模式横幅、恢复页。阶段 2 执行 AT-A11Y-02。BR-01 和依赖选择器的 AT-EDGE-08 按对应业务阶段验证。本阶段未执行这些界面、选择器和 E2E 用例。
- 与文档的偏差（及理由）：按 R-01 移交依赖真实界面的验收。以 Node 内置覆盖率工具分别度量两层，无新增依赖。快照、技能历史、引用修复和其他默认方案见 [OPEN_QUESTIONS.md](OPEN_QUESTIONS.md)。
- 验证：
  - `npm run check` 通过（类型检查、Lint、21 个 Vitest 测试、18 个 Node 测试、生产构建）。其中 1 个是阶段 0 App 冒烟。AT-QG-02 通过。
  - `npm run test:coverage` 通过两层独立门槛。domain 行覆盖率 99.28%，data 行覆盖率 96.59%。两个覆盖率报告复用同一批 18 个 Node 测试。
  - AT-DATA-01–06 数据层通过。验证了导出信封和文件名、数据字段往返、非法导入和高版本拒绝、三种重置及取消、容量估算和导出提示数据。真实下载、预览、确认和容量界面留待阶段 2。
  - AT-ERR-01/02/05 数据层通过。已验证容量错误保留内存和最后成功时间、损坏原文隔离及恢复、读存储被拒时切换到内存模式。R-02 增补测试确认备份失败不写主键、主键写失败保留旧数据、损坏原文无法另存时禁止覆盖旧主键和有效备份，以及待保存编辑在替换前进入备份。并发测试覆盖已启动的异步保存和重复确认。
  - AT-EDGE-02 的数据往返、AT-EDGE-03 日期计算、AT-EDGE-04 导入拒绝非法日期、AT-EDGE-07 引用处理通过。补验重复 ID、非有限数值、反向区间、缺失必填引用和过深 JSON。使用模拟页面生命周期事件验证了快速修改后的同步刷写。
