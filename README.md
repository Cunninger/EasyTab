<div align="center">

<img src="./public/icon/128.png" width="84" height="84" alt="EasyTab Logo" />

# EasyTab

**类 macOS AltTab 的 Chrome 标签页极速切换器**<br/>
**多维实时分组 · 一键按域名归入原生标签组 · 纯键盘操作**

[![Release](https://img.shields.io/github/v/release/Cunninger/EasyTab?style=flat-square&color=2584FF)](https://github.com/Cunninger/EasyTab/releases/latest)
[![CI](https://img.shields.io/github/actions/workflow/status/Cunninger/EasyTab/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/Cunninger/EasyTab/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](./LICENSE)
[![Manifest V3](https://img.shields.io/badge/Chrome-MV3-1E8E3E?style=flat-square)](https://developer.chrome.com/docs/extensions/mv3/)
[![WXT + Preact](https://img.shields.io/badge/Built%20with-WXT%20%2B%20Preact-673AB8?style=flat-square)](https://wxt.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat-square)](https://www.typescriptlang.org/)

**简体中文** · [English](./README_EN.md)

[官方网站](https://easytab.codeme.asia) · [快速安装](#快速安装) · [核心亮点](#核心亮点) · [四种布局](#四种可配置分组布局) · [快捷键](#默认快捷键) · [本地开发](#本地开发)

<br/>

<img src="./docs/hero-preview.svg" width="860" alt="EasyTab Frosted Glass Tab Switcher Preview" />

</div>

---

## 为什么做 EasyTab？

当你同时打开 30+ 个标签页和多个 Chrome 窗口时，顶部标签栏的标题已经被压得只剩图标，而浏览器自带搜索又缺少清晰的分组层级与原生标签组管理能力。

**EasyTab** 把 macOS 上经典的 **AltTab** 极速切换体验搬进浏览器，同时与 Chrome 原生 `tabGroups` 无缝融合——按下 `⌥Q`（Windows/Linux 为 `Alt+Q`），毛玻璃面板瞬间居中弹出，纯键盘完成筛选、跳转、关闭与**一键按域名成组**。

---

## 核心亮点

- **AltTab 级紧凑毛玻璃体验**
  单行高密度竖排列表、蓝框高亮选中态、右侧状态与编号角标（窗口圆标、分组徽章、快捷数字 `1–9`、播放 / 静音 / 置顶 / 休眠状态）。基于 Shadow DOM 彻底隔离宿主网页样式。
- **四种实时分组视图 + 一键按域名成组**
  - **最近（Recent / MRU）**：按最近访问顺序排列（`chrome.storage.session` 持久化，后台休眠不丢），默认选中上一活跃标签页。
  - **标签组（Groups）**：实时同步 Chrome 原生 `tabGroups` 的组名、颜色与折叠状态。
  - **窗口（Windows）**：跨窗口快速定位并聚焦目标窗口前台。
  - **域名（Domains）**：支持 `eTLD+1` 主域名（合并 `docs.github.com` 与 `github.com`）、**平级二级域名**（自动忽略 `www.`，将 `docs.github.com` 与 `api.github.com` 独立成组，顶栏一键切换 **`主域名 | 二级`**）及完整主机名三档粒度。**默认仅在面板内无损视觉分组，绝不改动 Chrome 顶部标签栏**；如需把域名写入原生标签组，可在设置页开启「允许修改 Chrome 原生标签组」（亦提供「一键解散原生标签组」）。
- **多关键词 + 中文拼音/首字母搜索 & 一键去重 / 误关撤回**
  - 支持**空格多关键词联合搜索**（跨标题 + 域名 + URL + 标签组，如 `github easytab` 秒出）、**离线中文全拼与首字母搜索**（如 `ywgl` / `yunwei` 直接命中并**高亮「运维管理」**）以及搜索词精确高亮。
  - **智能检测与一键清理重复标签页**：存在重复 URL（自动识别 SPA `#/route` 避免误合）时，顶栏自动浮现 **`去重 N`** 按钮（或按 `⌥D`），自动保护固定标签与当前活跃页、保留最新访问副本，并支持 **`⌘Z` / `Ctrl+Z` 一键撤回**；搜索时还会同步匹配 **最近关闭的标签页**，点按即可原地复活跳转。
- **双触发手感 & 零常驻内存注入**
  - 采用 **`registration: 'runtime'` 纯按需动态注入**——平时打开 50+ 个网页 **0 KB 零脚本注入、零常驻内存开销**，仅在按下 `⌥Q` 的标签页即时挂载（`chrome://`、应用商店等受限页自动降级为 Toolbar Popup 或独立小窗）。
  - 支持 **唤起筛选（Toggle）** 与 **按住连按、松开跳转（Hold & Release）** 两种触发手感，并在面板打开期间**实时同步**后台标签标题与开关变化。
- **背后实时窥视（无边框透明跟随浮层，顶栏可即时开关）**
  - 默认开启，且可在面板顶栏点击**眼睛图标（或按 `⌥V`）即时开启/暂停**：在普通网页按 `⌥Q` 弹出**无标题栏、真正透明的跨标签页跟随浮层**；悬停任意标签页时后台**先预挂载再切页**，背后真实网页瞬间切换而面板稳稳停在原地（`chrome://` 等受限页自动无缝降级为独立浮窗）。
  - 支持 **浮层透明度（清晰 / 轻透 / 极透）** 与默认开启的 **三段式停留渐进退雾（越久越清晰）**：刚悬停 `0.3s` 保持 100% 清晰，持续注视时在 `1.8s` 内连续退去毛玻璃模糊与面板底色（直至 `0px` 高清无遮挡并保留当前行锚点；起步停留、渐清时长、轻透保留 / 深度高清 / 完全隐形三档深度均可调），动一下鼠标 `0.12s` 瞬间回弹恢复。
  - 同时配备 **居中 / 左侧 / 右侧 / 记住位置**、**三档悬停响应速度（60 / 120 / 220ms）**、**动态状态条 + 一键 `还原` 按钮** 以及 **跳过 Chrome 休眠标签页**。
- **macOS 原生设置工作台（基础 / 进阶分层 + 实时预览）**
  独立全屏标签页设置界面，采用**渐进式「基础 / 进阶」折叠分层**——首次上手清爽不压迫，深度玩家一键展开毫秒级退雾曲线与原生标签组控制；顶部提供**实时联动预览窗**，支持 **6 款主题强调色**、**3 种面板材质（经典毛玻璃 / 通透晶格 / 纯净实色）**、**面板尺寸与侧栏宽度调节**、**二级域名前缀高亮**、**URL 路径提示**以及 JSON 配置导入导出。
- **权限最小化 · 全本地运行 · 中英双语**
  仅申请 `tabs`、`tabGroups`、`storage`、`scripting` 等必要权限，无任何远端上报或追踪；内置简体中文（`zh_CN`）与英文（`en`）`_locales` 资源，偏好设置通过 `chrome.storage.sync` 自动同步。

---

## 四种可配置分组布局

在「域名 / 标签组 / 窗口」视图下，可直接点击面板右上角的 **布局切换图标** 秒切对比，或在设置页固定默认布局：

| 布局 | 样式特点 | 默认宽度 | 适合场景 |
| --- | --- | --- | --- |
| **色条分组块**（默认） | 独立半透明分组块 + 左侧 `3px` 彩色竖条 + 组头真实网站图标 | `580px` | 保留经典竖排 AltTab 极速手感，层级一眼分清 |
| **左右双栏** | 左侧分组目录 rail（宽度可调 `180–320px`，支持**悬停自动切换**）+ 右侧选中组标签列表 | `840px`（标准） | 40+ 重度多标签、长二级域名场景 |
| **多列卡片墙** | 2 列 Bento 宽屏卡片墙，顶部 `3px` 彩色条 | `840px` | 宽屏显示器全局总览、少滚动快速定位 |
| **顶部胶囊** | 横向彩色目录胶囊栏 + 下方色条分组块 | `580px` | 喜欢快速点选过滤单组的场景 |

> **细节打磨**：域名视图下自动隐藏与当前组同名的冗余右侧药丸；相邻域名组色自动避重，避免视觉撞色。

---

## 快速安装

### 方式一：下载 Release 安装包（推荐）

1. 前往 [GitHub Releases](https://github.com/Cunninger/EasyTab/releases/latest) 下载最新的 `easytab-*-chrome.zip` 并解压。
2. 打开 Chrome 访问 `chrome://extensions`，开启右上角 **开发者模式**。
3. 点击 **加载已解压的扩展程序**，选择解压后的目录即可。

### 方式二：从源码构建

```bash
git clone https://github.com/Cunninger/EasyTab.git
cd EasyTab
npm install
npm run build
```

然后在 `chrome://extensions` 中加载 `.output/chrome-mv3` 目录。

---

## 默认快捷键

> 在 **macOS** 上，`Alt` 对应 **`Option (⌥)`** 键，默认唤起键为 **`⌥Q`**。已针对 macOS `Option` 组合键产生的特殊字符（如 `∑/©/¡`）做物理键位（`e.code`）兼容处理。

| macOS | Windows / Linux | 功能 |
| --- | --- | --- |
| `⌥Q` | `Alt+Q` | 唤起切换面板（或连按步进切换） |
| `↑` / `↓` / `Tab` / `⇧Tab` | `↑` / `↓` / `Tab` / `Shift+Tab` | 上下循环移动选中项 |
| `←` / `→` | `←` / `→` | 切换分组视图（搜索框未聚焦时） |
| `1`–`9`（或 `⌥1`–`9`） | `1`–`9`（或 `Alt+1`–`9`） | 直达对应编号标签页 |
| `Enter` | `Enter` | 激活标签页并聚焦所属窗口 |
| `Esc` | `Esc` | 取消并关闭面板 |
| `⌥D` | `Alt+D` | 一键清理重复标签页（无重复且开启原生组时为按域名成组） |
| `⌥V` | `Alt+V` | 在当前面板即时开启 / 暂停背后实时窥视 |
| `⌥G` / `⌥⇧G` | `Alt+G` / `Alt+Shift+G` | 打开原生标签组菜单 / 一键按域名归入原生标签组 |
| `⌥W`（或 `Delete`） | `Alt+W`（或 `Delete`） | 关闭当前选中标签页 |
| `⌘Z` | `Ctrl+Z` | 一键撤回刚刚误关的标签页 / 整组 |
| `⌥M` | `Alt+M` | 静音 / 取消静音 |
| `⌥P` | `Alt+P` | 置顶 / 取消置顶 |

> 系统保留的 `Cmd+Tab` / `Alt+Tab` 无法被浏览器扩展接管。你可以在设置页点击 **前往 Chrome 修改** 或访问 `chrome://extensions/shortcuts` 自由更换键位。

---

## 本地开发

```bash
npm install        # 安装依赖
npm run dev        # 开发模式（热更新）
npm test           # 运行 Vitest 单元测试
npm run typecheck  # TypeScript 严格类型检查
npm run build      # 生产构建（输出至 .output/chrome-mv3/）
npm run zip        # 打包发布 ZIP（输出至 .output/）
```

### 技术栈

- **框架**：[WXT](https://wxt.dev/)（MV3 构建与 `createShadowRootUi` 样式隔离注入）
- **视图层**：[Preact](https://preactjs.com/)（~3KB 轻量运行时，零延迟弹出）
- **语言与样式**：TypeScript（`strict` + `noUncheckedIndexedAccess`）· Tailwind CSS v3
- **域名解析**：[tldts](https://github.com/remusao/tldts)（精准识别 `.com.cn` / `.co.uk` 等公共后缀）
- **测试**：[Vitest](https://vitest.dev/)

---

## 开源协议

本项目基于 [MIT License](./LICENSE) 开源。欢迎提 Issue / PR 一起把 EasyTab 打磨得更顺手！
