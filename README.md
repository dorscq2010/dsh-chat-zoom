# DSH Chat Zoom · 对话缩放

[![GitHub release](https://img.shields.io/github/v/release/dorscq2010/dsh-chat-zoom?color=4b7be5)](https://github.com/dorscq2010/dsh-chat-zoom/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-4b7be5.svg)](LICENSE)
[![DSH plugin](https://img.shields.io/badge/DSH-plugin-4b7be5)](https://github.com/topics/dsh-plugin)

A [DeepSeek Harness](https://github.com/topics/dsh-plugin) (DSH) plugin that zooms **only the conversation transcript** — message bubbles, thinking/tool blocks and Markdown — without touching font sizes in Settings, and without zooming the sidebar, composer or dialogs.

[中文说明](#中文说明)

## Install

- **Plugin marketplace (recommended):** open DSH → **Plugins / 插件**, search for **Chat Zoom** (`dorscq2010/dsh-chat-zoom`), then install and enable it.
- **From this repository:** paste the repository URL into the plugin manager, or run `dsh plugin --profile desktop add https://github.com/dorscq2010/dsh-chat-zoom`.
- No build step, no dependencies. Desktop (macOS / Windows / Linux) and web clients are supported.

## Usage

| Action | Windows / Linux | macOS |
| --- | --- | --- |
| Zoom in | `Ctrl + Alt + =` | `Cmd + Option + =` |
| Zoom out | `Ctrl + Alt + -` | `Cmd + Option + -` |
| Reset to 100% | `Ctrl + Alt + 0` | `Cmd + Option + 0` |
| Gesture | `Ctrl + mouse wheel`, trackpad pinch | `Cmd + mouse wheel`, trackpad pinch |

- Every shortcut is rebindable in **Settings → General → Edit shortcuts**.
- Zoom range is 50%–300% in 5% steps; each keypress moves about 10%, wheel / pinch is continuous.
- The zoom level is stored in `localStorage` under `dsh.chat-zoom.v1` and restored on reload.
- A short toast in the bottom-right corner shows the current level (for example `Chat Zoom 125%`).

## 中文说明

只缩放 DSH 对话正文区域（消息气泡、思考/工具过程、Markdown 正文等）的本地插件；不会改动「设置 → 外观」里的字号，也不会缩放侧栏、输入框和弹窗。

### 安装

- **插件市场（推荐）**：DSH →「插件」，搜索 **对话缩放 / Chat Zoom**（`dorscq2010/dsh-chat-zoom`），安装并启用。
- **从仓库安装**：在插件管理页粘贴仓库地址，或执行 `dsh plugin --profile desktop add https://github.com/dorscq2010/dsh-chat-zoom`。
- 无构建步骤、无第三方依赖，桌面端（macOS / Windows / Linux）与 Web 端均可使用。

### 使用方式

| 操作 | Windows / Linux | macOS |
| --- | --- | --- |
| 放大 | `Ctrl + Alt + =` | `Cmd + Option + =` |
| 缩小 | `Ctrl + Alt + -` | `Cmd + Option + -` |
| 重置为 100% | `Ctrl + Alt + 0` | `Cmd + Option + 0` |
| 手势缩放 | `Ctrl + 鼠标滚轮`、触控板双指捏合 | `Cmd + 鼠标滚轮`、触控板双指捏合 |

- 快捷键可在「设置 → 通用设置 → 编辑快捷键」中查看和改绑（显示在快捷键列表靠后位置）。DSH 自带固定快捷键已占用 `Ctrl/Cmd + =` 与 `Ctrl/Cmd + -`（用于调整设置里的全局字号），因此本插件默认使用带 `Alt/Option` 的组合。
- 缩放范围 50%–300%，步进 5%；键盘每次约 10%，滚轮/捏合连续变化。
- 缩放比例保存在当前设备当前来源的 `localStorage`（键 `dsh.chat-zoom.v1`），刷新或重启后保持；桌面端与 Web 端各自独立。
- 每次缩放右下角会出现短暂提示（如「对话缩放 125%」），1.2 秒后淡出。

### 实现说明

- 客户端插件（`dsh.client.platform = "web"`，桌面端内置 Web 运行时同样生效），宿主端 `index.js` 为空实现。
- 通过 CSS `zoom` 作用于 `[data-chat-flow]:not([data-step-process-content])`（即对话主列；带 `data-step-process-content` 的是步骤过程折叠内容，不能一起缩放），缩放值来自根元素上的 CSS 变量 `--dsh-chat-zoom`。
- 仅在鼠标位于主对话区域且按住 `Ctrl/Cmd` 时拦截 `wheel` 事件；键盘命令通过 `ctx.shortcuts.register` 注册，遵守快捷键服务的输入区/弹窗作用域规则。
- 卸载/停用插件时移除样式、监听器、提示条与 CSS 变量，不改动任何持久化设置。

### 已知边界

- 仅作用于「对话」页签的正文；「轨迹」页签、右侧环境面板、侧栏与输入框保持原尺寸。
- 缩放只影响本机当前运行时来源，不会同步到另一台设备或另一个 profile。
- 若其他插件已占用相同的默认组合键，本插件会在控制台给出警告并跳过该快捷键注册；滚轮/捏合缩放仍可用，也可在「设置 → 通用设置 → 编辑快捷键」里改绑。
- Web 端 Linux 浏览器的快捷键默认留空（浏览器限制可用的组合键），可在快捷键设置里手动绑定；桌面端 Linux 默认仍为 Ctrl+Alt+=/-/0。

## License

[MIT](LICENSE) © dorscq2010
