# EasyTab

类 macOS AltTab 的 Chrome（Chromium MV3）标签页极速切换插件，支持多维实时分组、按域名自动成组与纯键盘原生标签组管理。

> An AltTab-style fast tab switcher for Chrome with multi-view grouping, one-click domain auto-grouping into native Tab Groups, and keyboard-first controls.

## 核心特性

- **AltTab 风格紧凑毛玻璃列表**：高密度单行布局、favicon + 标题、蓝框高亮选中态、右侧紧凑状态角标（窗口编号圆标、分组色点/标签、快捷数字 `1–9`、播放/静音/置顶/休眠指示）。
- **4 种实时分组视图**：
  - **最近（Recent / MRU）**：按最近使用顺序排列（`chrome.storage.session` 持久化，SW 休眠不丢失），默认选中上一个活跃标签页。
  - **标签组（Groups）**：实时同步 Chrome 原生 `tabGroups` 的组名、颜色与折叠状态。
  - **窗口（Windows）**：按浏览器窗口聚合，跨窗口一键切换并聚焦前台。
  - **域名（Domains）**：支持主域名（eTLD+1，如合并 `docs.github.com` 与 `github.com`）或完整主机名聚合，内部特殊协议页单独归类。
- **一键按域名归入 Chrome 原生标签组**：支持当前窗口全量整理或单域名组整理，可配置最小成组阈值（默认 ≥2）、跳过已分组 / 跳过置顶标签页，按窗口边界独立成组并复用同名原生组。
- **面板内原生标签组管理**：快速新建并命名原生标签组、移动标签到已有组、移出分组、折叠/展开或关闭整组，与 Chrome 标签栏双向同步。
- **可配置弹出形态与触发手感**：
  - 弹出形态：页面居中 Shadow DOM 悬浮层（在 `chrome://`、应用商店等受限页自动降级为 Popup / 独立小窗）或仅工具栏 Popup。
  - 触发手感：**唤起后选择过滤（Toggle）** 或 **按住连按、松开跳转（Hold & Release）**。
- **主题、密度与国际化**：浅色毛玻璃 / 深色毛玻璃 / 跟随系统；紧凑 / 舒适密度；内置简体中文（`zh_CN`）与英文（`en`）双语，配置通过 `chrome.storage.sync` 同步。
- **权限最小化、全本地运行**：仅声明 `tabs`、`tabGroups`、`storage`、`scripting`，无任何远端上报或追踪。

## 默认快捷键

> 在 **macOS** 上，`Alt` 对应 **`Option (⌥)`** 键（默认唤起键为 `⌥Q`）。

| Windows / Linux | macOS | 作用 |
| --- | --- | --- |
| `Alt+Q` | `⌥Q` (`Option+Q`) | 唤起切换面板（或连按步进切换） |
| `↑` / `↓` / `Tab` / `Shift+Tab` | `↑` / `↓` / `Tab` / `Shift+Tab` | 上下移动选中项 |
| `←` / `→` | `←` / `→` | 切换分组视图（搜索框未聚焦时） |
| `1`–`9`（或 `Alt+1`–`9`） | `1`–`9`（或 `⌥1`–`9`） | 直达对应编号标签页 |
| `Enter` | `Enter` | 激活目标标签页并聚焦窗口（Hold & Release 模式下松开修饰键即可跳转） |
| `Esc` | `Esc` | 取消并关闭面板 |
| `Alt+G` | `⌥G` | 打开选中标签页的原生标签组管理菜单 |
| `Alt+D` / `Alt+Shift+G` | `⌥D` / `⌥⇧G` | 一键按域名归入 Chrome 原生标签组 |
| `Alt+W`（或 `Delete`） | `⌥W`（或 `Delete`） | 关闭当前选中标签页 |
| `Alt+M` | `⌥M` | 静音 / 取消静音 |
| `Alt+P` | `⌥P` | 置顶 / 取消置顶 |

> 系统保留的 `Cmd+Tab` / `Alt+Tab` 无法被浏览器扩展接管。你可以在设置页点击「前往 Chrome 修改」或打开 `chrome://extensions/shortcuts` 自定义键位。

## 本地开发与构建

```bash
# 安装依赖
npm install

# 开发模式（热更新）
npm run dev

# 运行单元测试
npm test

# 类型检查
npm run typecheck

# 构建生产包（输出至 .output/chrome-mv3/）
npm run build
```

### 在 Chrome 中加载体验

1. 打开 `chrome://extensions`，开启右上角 **开发者模式**。
2. 点击 **加载已解压的扩展程序**，选择 `.output/chrome-mv3` 目录即可。

## 技术栈

- [WXT](https://wxt.dev/)（MV3 构建与 Shadow DOM 样式隔离注入）
- [Preact](https://preactjs.com/)（~3KB 轻量运行时）
- TypeScript（`strict` + `noUncheckedIndexedAccess`）
- Tailwind CSS
- [tldts](https://github.com/remusao/tldts)（eTLD+1 公共后缀解析）
- Vitest

## License

[MIT](./LICENSE)
