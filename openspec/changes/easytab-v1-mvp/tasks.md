# Tasks

## 1. 项目初始化与工程基础

- [x] 1.1 初始化 `WXT + Preact + TypeScript + Tailwind CSS` 扩展工程与测试框架（如 Vitest），配置 `package.json`、`tsconfig.json`、`wxt.config.ts` 与基础扩展图标，验证依赖安装成功且 `wxt build` 可生成空壳 MV3 产物。
- [x] 1.2 配置 Chrome MV3 Manifest 最小必要权限（`tabs`、`tabGroups`、`storage`、`scripting`）、默认唤起快捷键（`Alt+Q`）及 `_locales` 入口字段，验证构建输出的 `manifest.json` 符合 MV3 规范且不含多余权限。
- [x] 1.3 创建 `public/_locales/zh_CN/messages.json`、`public/_locales/en/messages.json` 及 `src/core/i18n.ts` 封装（含非扩展单测环境回退），验证中英文 key 完整对称且单测通过。

## 2. 分组引擎、域名解析与核心纯函数层

- [x] 2.1 定义 `src/core/types.ts`、`src/core/defaults.ts`（含偏好配置默认值、消息协议类型、快照数据结构）与配置合并/校验工具，并编写默认值补齐与校验单元测试且全部通过。
- [x] 2.2 实现 `src/core/mru.ts` MRU 轨迹更新、清理已关闭标签与兜底初始化纯函数，并编写单测覆盖常规切换、关闭收敛、单标签页与空状态回填场景。
- [x] 2.3 实现 `src/core/domain.ts` 域名解析工具（支持主域名 eTLD+1 与完整主机名两种粒度、处理 `.com.cn`/`.co.uk` 等多级后缀、区分 `http`/`https` 与内部特殊协议页）与确定性原生组配色哈希函数，并编写单测验证全部边界用例。
- [x] 2.4 实现 `src/core/grouping.ts` 四种实时视图分组纯函数（Chrome 原生标签组、按窗口、按域名、平铺 MRU）及 `planDomainAutoGroup` 一键按域名归入原生标签组规划器（支持全量/单域名、最小阈值、跳过已分组/置顶、多窗口边界隔离与复用同名组），并编写单测全部通过。
- [x] 2.5 实现 `src/core/search.ts` 大小写不敏感模糊过滤与排序评分纯函数（匹配标题、URL 与原生标签组名），并编写单测验证高亮顺序、无匹配空状态与空查询默认顺序。

## 3. Background Service Worker 与状态协调层

- [x] 3.1 实现 Background `src/entrypoints/background.ts` 的 MRU 追踪与 `chrome.storage.session` 异步持久化，监听 `tabs.onActivated`/`onRemoved`/`onCreated`/`windows.onFocusChanged`，验证 Service Worker 重启后可从 `storage.session` 恢复 MRU 顺序。
- [x] 3.2 实现实时快照构建器与 `chrome.storage.sync` 配置读写逻辑（读取全部窗口、标签页、原生 `tabGroups` 元数据并生成窗口序号映射），验证类型检查通过且快照包含全部状态角标所需字段。
- [x] 3.3 实现强类型消息处理器与动作执行器（`GET_SNAPSHOT`、`ACTIVATE_TAB`、`CLOSE_TABS`、`GROUP_BY_DOMAIN`、`MOVE_TAB_TO_GROUP`、`CREATE_TAB_GROUP`、`TOGGLE_GROUP_COLLAPSE`、`CLOSE_GROUP`、`TOGGLE_MUTE`、`TOGGLE_PIN`），验证按域名成组会按窗口独立调用 `chrome.tabs.group` 与 `chrome.tabGroups.update`。
- [x] 3.4 实现快捷键路由与受限页检测自动降级逻辑（识别 `chrome://`、`edge://`、`about:`、Chrome Web Store 等受限 URL 与通信失败，按配置调用居中悬浮层消息、`chrome.action.openPopup()` 或居中独立 Popup 窗口），并编写 URL 受限检测单元测试验证全部协议。

## 4. 共享 AltTab 风格核心切换器 UI

- [x] 4.1 构建 `src/ui/styles.css` 与主题/密度 CSS 变量（浅色毛玻璃、深色毛玻璃、跟随系统；紧凑/舒适密度；采用显式 `px` 基准防止宿主页面 `rem` 污染）并验证编译产物无未解析样式。
- [x] 4.2 实现 `src/ui/components/TabRow.tsx` 与 `GroupHeader.tsx`：高密度单行布局、favicon 占位回退、标题单行截断、蓝色高亮选中边框、右侧紧凑状态与编号角标（窗口圆标、分组色点/标签、快捷数字 `1`–`9`、播放/静音/置顶/休眠指示）及折叠/关闭整组/单域名归入原生组按钮，验证 TypeScript 编译通过。
- [x] 4.3 实现 `src/ui/components/SwitcherApp.tsx` 与键盘状态机 Hook（`useKeyboardNav`）：捕获阶段监听方向键、`Tab`/`Shift+Tab`、连续触发键、数字 `1`–`9` 直达、`Enter` 跳转、`Esc` 取消、Toggle 与 Hold-and-Release 双手感模式（含 `keyup` 提交与失焦安全取消）、实时模糊搜索（可隐藏搜索框）以及 4 种视图切换栏。
- [x] 4.4 实现面板内分组与标签快捷动作栏/菜单（关闭选中标签、静音/置顶、将选中标签加入已有原生标签组/移出分组/新建并命名原生标签组、全量一键按域名归入 Chrome 原生标签组与结果反馈提示），验证各动作调用正确消息协议并实时刷新快照。

## 5. 弹出宿主与 Shadow DOM 隔离

- [x] 5.1 实现 Content Script `src/entrypoints/content.ts`，使用 WXT `createShadowRootUi` 将 `SwitcherApp` 以居中毛玻璃悬浮层挂载在隔离的 ShadowRoot（最大安全 `z-index`、点击遮罩关闭、支持 Toggle 与 Hold-and-Release 状态同步），验证 `wxt build` 正常产出内容脚本且样式注入隔离。
- [x] 5.2 实现 Popup 入口 `src/entrypoints/popup/`（兼作工具栏点击与受限页自动降级容器，降级场景固定启用 Toggle 模式），与 Content Script 复用同一 `SwitcherApp`，验证 Popup 与独立小窗模式均可正常渲染并在跳转后自动关闭。

## 6. 设置页与主题/国际化配置

- [x] 6.1 实现 Options 设置页 `src/entrypoints/options/`，完整覆盖弹出形态、触发手感模式、默认分组视图、标签范围（全部窗口 / 仅当前窗口）、域名分组粒度（主域名 / 完整主机名）、一键按域名成组最小阈值与跳过已分组/置顶开关、主题、密度、搜索框与角标显隐以及恢复默认设置，验证所有文案通过 `i18n` 读取且修改后实时写入 `chrome.storage.sync`。
- [x] 6.2 在设置页展示当前生效快捷键（读取 `chrome.commands.getAll` 并检测空绑定/冲突提示）并提供一键打开/指引前往 `chrome://extensions/shortcuts` 的入口，验证 TypeScript 编译与构建通过。

## 7. 集成测试与发布前验证

- [x] 7.1 运行完整单元测试套件（`npm test`）、TypeScript 类型检查（`npm run typecheck` 或 `tsc --noEmit`）与生产构建（`npm run build`），验证全部命令零错误通过。
- [ ] 7.2 在 Chrome 中加载 `.output/chrome-mv3` 产物并完成端到端手测清单：普通网页居中毛玻璃悬浮层与复杂 CSS 页面隔离、Toggle 与 Hold-and-Release 双手感、`chrome://` 等受限页自动降级 Popup/小窗、4 种分组视图切换、按域名视图与一键按域名批量/单组归入 Chrome 原生标签组、面板内增删改原生标签组双向同步、多窗口跳转与角标、中英文切换以及打包体积检查（记录结果与待优化项）。

## Workflow follow-up

- 实现与手测验证全部通过后，在评审确认无误时使用 `/openspec-archive-change` 将 `easytab-v1-mvp` 归档并同步至主规范 `openspec/specs/`。
