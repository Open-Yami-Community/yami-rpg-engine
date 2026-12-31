# Yami rpg editor 社区分支

<hr>

Yami rpg editor 是一款以用户友好性著称的 2D RPG 编辑器

官方QQ群：`3992050`

##

![Yami_RPG_Editor](https://shared.cdn.queniuqe.com/store_item_assets/steam/apps/1964480/header.jpg?t=1742510557)

如果你觉得此软件不错的话，欢迎前往Steam**支持正版**：[Yami RPG Editor](https://store.steampowered.com/app/1964480/Yami_RPG_Editor/)

## 开始

```shell
pnpm install

pnpm dev # 调试 editor
```

构建产物

```shell
# windows
pnpm run build:win

# macos
pnpm run build:mac

pnpm run build:macArm

pnpm run build:universal

# linux
pnpm run build:linux

# exe
# 后面加exe 则是打包setup版本


# 构建游戏模板
pnpm -F @open-yami/template-arpg run build # 构建模板（默认中文）
pnpm -F @open-yami/template-arpg run build:zh-cn
pnpm -F @open-yami/template-arpg run build:en-us # 构建模板（英文）
pnpm -F @open-yami/template-arpg run build:all # 构建所有模板

# 导出模板
pnpm -F @open-yami/export-electron run build:template # 构建模板（win）
pnpm -F @open-yami/export-electron run build:template:mac # 构建模板（macos）

# 导出模板打包为 zip，zip 会内嵌 resource.json 版本元数据，供编辑器本地拖拽安装识别版本。
# win
pnpm -F @open-yami/export-electron run pack:templates # 构建产物打包为zip
pnpm -F @open-yami/export-electron run pack:templates -- --platform=win-x64 # 构建模板（win-x64）

# mac
pnpm -F @open-yami/export-electron run build:template:mac
pnpm -F @open-yami/export-electron run pack:templates -- --platform=mac-universal
```

## 调试游戏模板与导出模板

```shell
# 直接启动导出模板开发（自动组装/编译 template-arpg，并开启热更）
pnpm -F @open-yami/export-electron dev
pnpm -F @open-yami/export-electron dev -- --lang=en-US

# 现有调试入口：委托 export-electron dev，自动组装/编译 template-arpg 并开启热更
# 支持 --lang=zh-CN|en-US、--inspect、--player-only（跳过重建）
pnpm debug:template --lang=zh-CN

# 监听模式为默认行为（保留 --watch 兼容参数）；模板变化自动重组装/重编译/刷新
pnpm debug:template:watch --lang=en-US

# 组装并编译模板（不打 zip，用于单独迭代模板内容）
pnpm -F @open-yami/template-arpg dev:assemble:zh-cn

# 主进程调试（V8 inspector）
pnpm debug:template --inspect
```

`--lang` 支持 `zh-CN` / `en-US`；`--player-only` 可跳过组装直接复用已有 `out/` 产物。

## 扩展（Extension）

编辑器内置可插拔扩展宿主（`@open-yami/plugin-sdk` + `@open-yami/plugin-host` + `@open-yami/plugin-cli`）。所有扩展统一使用 `manifestVersion: 3`，打包为单个 `.ymext` 文件，可同时提供编辑器与模板运行时能力：

- **编辑器扩展**：通过 `entries.editor`（可选 `entries.style`）提供入口与样式，在 `definePlugin` 中注册视图、命令、菜单、状态栏、检查器字段、设置、主题等；声明式贡献写在 `contributes` 中，未激活时也可被扩展窗口索引
- **模板运行时扩展**：声明 `template` 并提供单一 ESM 入口 `entries.runtime`，通过 `runtime.plugins`、`runtime.commands`、`runtime.commandGroups`、`runtime.scripts`、`runtime.systems` 向模板运行时贡献全局插件、指令组、场景/界面脚本与运行时系统

### 扩展的加载方式

- **内置扩展**：随编辑器发布，例如 AI 助手 `open-yami.builtin.ai`
- **已安装扩展**：在编辑器「窗口 → 扩展 → 安装插件包…」安装 `.ymext`，可在扩展窗口启用、停用、重载或卸载
- **工程扩展**：工程 `extensions/` 目录下的 `.ymext`，启用状态、插件参数与指令状态记录在 `Data/extensions.json`，在扩展窗口「运行时」页管理；编辑器与模板运行时读取同一个 `.ymext` 包，部署时仅导出启用的包
- **开发态扩展**：`pnpm dev:plugin --dir <插件目录>`（等价于 `ymext dev --dir`）启动编辑器并挂载本地插件，支持热更新；`pnpm dev` 会自动挂载仓库根 `plugins/` 下的模板扩展

### 创建与开发

`ymext create` 提供 `vue` / `minimal`（编辑器扩展）与 `runtime` / `command` / `script`（联动模板的插件，默认模板 `template-arpg`）模板；CLI 源码位于 `packages/plugin-cli/src`，首次使用或修改后执行 `pnpm run build:cli`：

```shell
# 编辑器扩展
pnpm ymext create --id acme.hello --name "Acme Hello" --dir examples/acme-hello --yes

# 模板运行时插件
pnpm ymext create --id template-arpg.damage-number --kind runtime --template-id template-arpg --dir plugins/damage-number --yes
```

插件工程内常用脚本：

```shell
pnpm dev     # 启动编辑器并加载当前插件，修改源码支持热更新
pnpm build   # 构建到 dist/（vue、pinia、vue-i18n、plugin-sdk、plugin-host、ui-kit 等共享依赖外置）
pnpm verify  # 校验 manifest、入口、裸模块、体积与宿主访问门禁
pnpm pack    # 打包为 .ymext（含 integrity.json，可用 --key 做 Ed25519 签名）
```

仓库根目录的常用命令：

```shell
pnpm dev:plugin --dir plugins/damage-number       # 挂载指定插件调试
pnpm ymext build --dir plugins/damage-number       # 构建指定插件
pnpm ymext verify --dir plugins/damage-number      # 校验指定插件
pnpm ymext pack --dir plugins/damage-number        # 打包指定插件
pnpm ymext index --dir packages --out packages/index.json  # 生成插件仓库索引
pnpm ymext docs                                    # 生成扩展作者指南与扩展点参考
```

`plugins/` 下维护了 `template-arpg` 的全部模板扩展，可直接参考其中的 `ymext.config.ts`、`src/` 与 `runtime/`；根目录可用 `pnpm plugins:typecheck`、`pnpm plugins:build`、`pnpm plugins:verify` 批量检查。manifest 支持放在 `ymext.config.{ts,mts,cts,js,mjs,cjs,json}` 或 `package.json` 的 `yami.plugin`（同时存在时以配置文件为准），完整扩展点与 API 见 `packages/plugin-sdk` 与 `pnpm ymext docs` 生成的作者指南。

### Electron 浏览器插件

与 Yami 扩展体系无关：将 Chromium 扩展放入应用目录下的 `extension/` 目录，主进程启动时会通过 `session.defaultSession.loadExtension` 自动加载（该目录已被 `.gitignore` 忽略）。

## 自行更新资源

1. 在 https://github.com/Open-Yami-Community/yami-rpg-engine/releases 中将需要更新的资源包下载下来
2. 拖拽进资源窗口即可，编辑器会自动识别解压

## 贡献者

![GitHub contributors](https://img.shields.io/github/contributors/Open-Yami-Community/yami-rpg-engine)

<a href="https://github.com/Open-Yami-Community/yami-rpg-engine/graphs/contributors">
  <img src="https://stg.contrib.rocks/image?repo=Open-Yami-Community/yami-rpg-engine">
</a>

贡献请参照[CONTRIBUTING](./CONTRIBUTING.md)

## 关于

欢迎提出您宝贵的 **issue**，我们将会处理。

## 捐赠

社区版项目都是徐然一个人在维护，不管您捐赠一角还是一分，都是**徐然维护项目**的**动力**，加油，干就完了！！！

| 捐赠人   | QQ        | 金额 |
| :------- | --------- | ---: |
| 刀里个刀 | 420488038 |  200 |
| ya       | 332685057 |  100 |

<p align="center">
<img width="250" src="https://github.com/user-attachments/assets/4733d260-991a-4edb-aaa1-483dd3ef5d91" alt="1abcd7e53e8c72cf7b3b7770b48c001d_720">
</p>

## LICENSE

[you can see this](./LICENSE)
