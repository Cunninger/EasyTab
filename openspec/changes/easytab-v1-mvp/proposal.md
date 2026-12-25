# Proposal

## Why

在 Chrome 中同时打开大量标签页与多个窗口时，用户很难快速定位并切回目标页面：浏览器原生标签栏在多标签下标题被严重压缩，自带的标签页搜索（`Cmd+Shift+A`）交互割裂且缺乏清晰的分组与键盘管理能力。本项目从零构建面向公开发布与推广的 Chrome MV3 扩展 **EasyTab**，提供类 macOS AltTab 的紧凑毛玻璃极速切换体验，并结合多维实时分组、按域名分组及 Chrome 原生标签组管理能力。

## What Changes

- 基于 `WXT + Preact + TypeScript + Tailwind CSS` 构建 EasyTab V1 MVP Chrome（Chromium MV3）浏览器扩展。
- 新增 AltTab 风格核心标签页快速切换面板：MRU 最近使用轨迹追踪与 Service Worker 休眠持久化、高密度单行毛玻璃列表与蓝框选中高亮、右侧紧凑状态与编号角标、纯键盘导航、数字直达、实时模糊过滤以及单标签快捷操作（切换、关闭、静音、置顶）。
- 新增多维实时分组与管理能力：支持 **Chrome 原生标签组**、**按窗口**、**按域名**、**平铺 MRU** 四种实时视图切换；重点支持**按域名分组聚合视图**以及**一键按域名自动归入 Chrome 原生标签组**（支持按主域名 eTLD+1 或完整主机名粒度与最小成组阈值配置）；支持在面板内快捷新建、加入、移出、折叠/展开与关闭原生标签组。
- 新增可配置的快捷键唤起与弹出容器体系：支持「页面居中 Shadow DOM 悬浮层（受限页自动降级）」与「仅工具栏 Popup」两种形态；支持 **Toggle 唤起筛选** 与 **Hold-and-Release 按住松开切换** 两种触发手感；在 `chrome://`、Chrome Web Store 等受限页面自动降级保证快捷键始终可用。
- 新增偏好配置同步、外观主题与国际化：基于 `chrome.storage.sync` 保存偏好设置；支持浅色毛玻璃、深色毛玻璃与跟随系统主题及列表密度；内置 Chrome 标准 `_locales` 中文（`zh_CN`）与英文（`en`）双语支持。

## Capabilities

### New Capabilities

- `tab-switcher-core`: 核心 AltTab 风格标签页快速切换面板，涵盖 MRU 轨迹追踪与持久化、紧凑列表与状态角标展示、键盘导航与模糊过滤、以及单标签快捷动作。
- `tab-grouping`: 多维实时分组视图（Chrome 原生标签组、按窗口、按域名、平铺 MRU）、按域名分组聚合视图、一键按域名批量归入 Chrome 原生标签组，以及面板内原生标签组快捷管理。
- `trigger-and-presentation`: 快捷键唤起、可配置弹出容器形态（页面居中 Shadow DOM 悬浮层 / 工具栏 Popup）、受限页面自动降级，以及 Toggle 与 Hold-and-Release 双触发手感。
- `settings-and-i18n`: 基于 `chrome.storage.sync` 的偏好设置持久化与同步、主题与密度外观定制及 Shadow DOM 样式隔离、以及基于 Chrome `_locales` 的中英双语国际化。

### Modified Capabilities

## Impact

- 全新项目初始化：创建 WXT 扩展工程目录、Preact 共享切换器核心组件、Background Service Worker、Content Script Shadow DOM 入口、Popup 兜底入口与 Options 设置页。
- 涉及 Chrome MV3 API 与权限：`tabs`、`tabGroups`、`storage`（含 `session` 与 `sync`）、`scripting`/必要的主机注入权限说明（面向 Chrome Web Store 审核保持权限最小化与全本地运行，无远程追踪）。
- 涉及快捷键声明与引导：`manifest` `commands` 默认绑定（避开系统占用的 `Alt+Tab`）及 `chrome://extensions/shortcuts` 自定义引导。
- 涉及国际化资源：`_locales/zh_CN/messages.json` 与 `_locales/en/messages.json`。
