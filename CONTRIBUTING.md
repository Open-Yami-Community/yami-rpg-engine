# 贡献指南

感谢为 [yami-rpg-editor 社区版](https://github.com/Open-Yami-Community/yami-rpg-engine) 贡献代码。

本仓库是 **pnpm workspace monorepo**：根目录只负责脚本转发与工程配置，代码位于 `packages/`，`template-arpg` 的模板扩展位于 `plugins/`。

## 快速开始

环境：Node 24+（CI 使用 Node 24）与 pnpm 12（版本由 `packageManager` 锁定）。

```shell
pnpm install          # 安装依赖，并通过 husky 安装 pre-commit / commit-msg 钩子
pnpm dev              # 编辑器开发（Vite dev server + Electron）
pnpm dev:ui           # ui-kit 组件 playground
pnpm dev:plugin --dir plugins/damage-number   # 挂载本地扩展调试
pnpm build:vite       # 生产构建（不打包）
pnpm start:prod       # 构建后以生产模式启动
```

> 提交时若提示钩子无法执行，请改用系统 Git（Git for Windows），不要使用工具链自带的 git。

其余构建、模板与扩展命令见 [README](./README.md)。

## 提交流程

1. Fork 仓库，从 `main` 拉出特性分支，例如 `feature/AmazingFeature`。
2. 本地运行与改动相关的检查（见[检查与测试](#检查与测试)）。
3. 向 `main` 发起 Pull Request，写清「改了什么 / 为什么 / 怎么验证」。

提交信息使用 `type(scope): subject`，正文换行列出改动要点，默认英文，正文每行不超过 100 字符：

```
fix(resources): gate installs on the resource's minEditorVersion

- read minEditorVersion from the zip manifest on both install paths
- warn and continue by default; a setting can reject instead
```

允许的 `type`：`feat` `fix` `docs` `style` `refactor` `perf` `test` `chore` `revert` `ci` `build` `update`。`commit-msg` 钩子会校验格式。

## 代码放哪里

| 内容 | 位置 |
| --- | --- |
| 编辑器界面与业务逻辑（Vue 3 + Pinia + TS） | `packages/editor/src` |
| Electron 主进程 / preload / IPC | `packages/editor/main` |
| 编辑器运行期资源与语言包 | `packages/editor/Project` |
| 通用组件与样式 | `packages/ui-kit/src`（`components/basic`、`components/business`、`styles`） |
| 游戏模板与运行时 | `packages/template-arpg` |
| 播放器壳（部署依赖） | `packages/export-electron` |
| 游戏侧脚本模板 | `packages/script` |
| 扩展 SDK / 宿主 / CLI | `packages/plugin-sdk`、`packages/plugin-host`、`packages/plugin-cli` |
| 模板扩展插件 | `plugins/*` |
| 门禁与工具脚本 | `scripts/` |
| CI 与发布工作流 | `.github/workflows/` |

边界规则：

- **依赖单向**：编辑器依赖 `@open-yami/ui-kit`，不要把编辑器专属逻辑放进组件库。
- **公共导出谨慎改动**：重命名或删除导出前先全局搜索调用方。
- **不要统一构建工具版本**：`export-electron` 固定 Vite 7，其余包使用 Vite 8；不要把 Vite 收进 catalog。

## 编码约定

### 注释

- 只在必要时写注释，描述「代码做什么」，不写实现历史、阶段代号或踩坑记录。
- `pnpm text:check` 会拦截控制字符、代码被吞入注释等文本污染。

### 样式

- 使用 Dart Sass 的 SCSS 语法，跨文件复用只用 `@use` / `@forward`，禁止 `@import`。
- 共享样式在 `packages/ui-kit/src/styles/`；编辑器全局样式在 `packages/editor/Project/scss/`，新增模块需在手动维护的 `Project/index.scss` 补 `@use`。
- 组件样式写在各自的 `<style module lang="scss">`（ui-kit）或 `<style lang="scss">`（editor）中。
- 配色同时支持亮色与暗色，优先使用 design token（`--ym-*` 或已有变量），不要写死颜色。
- 外部工程使用 `@open-yami/ui-kit` 组件时，需单独 `import '@open-yami/ui-kit/style.css'`。

### 多语言

- 同时维护中文与英文内容；改动文案时同步检查编辑器语言包与 `packages/template-arpg/languages/{zh-CN,en-US}`。
- 编辑器语言包分为入口 `Project/Locales/<lang>.<alias>.json` 与分片 `Project/Locales/<lang>/components.<ns>.json`，`ns` 取组件 id 第一个 `-` 前的部分（如 `setList-operand` → `setList`）。
- 新增文案后运行 `pnpm i18n:guard`；`packages/editor/src/localize/template-localized.ts` 是生成物，修改 SFC 静态文案用法后用 `node scripts/i18n-skip-list.mjs` 重新生成。

### 元素 API

- 元素上不挂方法：控件使用 `{ root, api }`（`ControlPair`，见 `packages/ui-kit/src/utils/control-pair.ts`），列表使用句柄（`TreeListHost` 等）。
- 迁移顺序固定：attach 返回 api → 工厂返回 pair → 组件 / spec；不要用类型别名或 `as unknown as` 绕过契约。
- 宿主现状可用 `node scripts/element-host-inventory.mjs [--json]` 查看。

## 检查与测试

`pre-commit` 会对暂存文件依次执行 `oxfmt --write` 与 `oxlint --fix`，`commit-msg` 执行 commitlint。

按改动类型在本地至少运行：

| 改动 | 命令 |
| --- | --- |
| 任意代码 | `pnpm lint && pnpm format:check && pnpm typecheck` |
| 编辑器逻辑 | `pnpm -F @open-yami/editor test`、`pnpm -F @open-yami/editor run typecheck:vue` |
| 组件库 | `pnpm -F @open-yami/ui-kit test && pnpm -F @open-yami/ui-kit run typecheck` |
| 文案 / 语言包 | `pnpm i18n:guard`（改过 SFC 静态用法再执行 `node scripts/i18n-skip-list.mjs`） |
| 样式 | `pnpm style:scope` |
| 依赖 / 构建配置 | `pnpm install --frozen-lockfile && pnpm deps:guard` |
| CI / workflow | `pnpm workflows:check` |

CI 门禁以 `.github/workflows/ci.yml` 为准，包含 `window:guard`、`inspector:root:guard`、`i18n:guard`、`style:scope`、`text:check`、`workflows:check`、`deps:guard`、`e2e:fixture-check`、lint/format/typecheck 与各包构建测试；另有 `e2e.yml` 与每日覆盖率任务。覆盖率基线只许下调，确需调整时使用 `pnpm coverage:baseline`。

本地辅助命令：`pnpm e2e` / `pnpm e2e:fast`（真机 E2E）、`pnpm coverage` / `pnpm coverage:gate`（覆盖率）、`pnpm debug:template --lang=zh-CN`（模板与播放器调试）。

## 发布

发布由 tag 触发对应 `release*.yml` 工作流：

| Tag | 产物 |
| --- | --- |
| `vX.Y.Z` | 编辑器安装包（Windows / Linux） |
| `plugin-vX.Y.Z` | 扩展插件包（npm 与 Release 草稿） |
| `export-vX.Y.Z` | 播放器壳资源包 |
| `template-vX.Y.Z` / `script-vX.Y.Z` | 模板资源包 |
| `ui-kit-vX.Y.Z` | `@open-yami/ui-kit` 发布到 npm |

首次发布或较大改动后，建议先用预发布版本 tag 跑通流水线，再发正式版。
