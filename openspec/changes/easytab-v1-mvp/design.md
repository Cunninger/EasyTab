# Design

## Context

本项目为面向公开发布/推广的 Chrome（Chromium MV3）全新扩展 **EasyTab**。动机与产品范围详见 `proposal.md`，外部可验证行为契约详见各能力 `specs/`。

关键环境与约束：
- Chrome MV3 Background Service Worker 存在空闲休眠机制（约 30s 无事件会被终止），内存变量不可作为唯一事实来源。
- Chrome 禁止扩展接管系统/浏览器保留快捷键（如 `Alt+Tab`、`Ctrl+Tab`），也禁止向 `chrome://`、`edge://`、Chrome Web Store、空白页与内置 PDF 查看器注入 Content Script。
- 目标面向公开上架 Chrome Web Store，需严格遵循权限最小化、全本地无追踪以及样式零污染原则。

## Goals / Non-Goals

**Goals:**
- 毫秒级唤起与渲染响应，核心列表 UI 在 Content Script Shadow DOM 与 Popup/Fallback 窗口之间 100% 复用。
- 完整的实时多维分组与按域名分组体验：支持按域名视图聚合，并能一键按域名批量整理成 Chrome 原生 `tabGroups`。
- 零死角可用性：任何页面按下快捷键都不会静默无响应（普通页居中悬浮，受限页自动降级）。
- 清晰可维护的工程边界：`WXT + Preact + TypeScript + Tailwind CSS` + 原生 `_locales` 双语 + 可单测的纯函数分组与 MRU 核心。

**Non-Goals:**
- V1 不做跨会话持久化工作区/标签云端备份（类似 Workona / OneTab）。
- V1 不做网页缩略图截图预览（`captureVisibleTab` 会带来高权限审核阻力与内存开销）。
- V1 不接入账号系统或远程分析上报。
- V1 暂不首发 Firefox / Safari（但通过 WXT 保留后续跨浏览器构建路径）。

## Decisions

### 1. 技术栈选型：`WXT + Preact + TypeScript + Tailwind CSS`
- **选择理由**：WXT 原生面向 MV3 扩展提供 Vite 开发体验、自动 manifest 生成、类型安全消息与内置 `createShadowRootUi` Shadow DOM 封装；Preact 运行时极小（~3KB），注入网页后的首屏渲染和内存占用显著优于完整 React，契合 AltTab 的“瞬间弹出”体感；Tailwind CSS 结合 CSS 变量能高效构建浅色/深色毛玻璃主题与紧凑/舒适密度。
- **备选方案与取舍**：
  - *纯 React*：生态略大，但注入到每个标签页或高频挂载时包体积与初始化成本更高。
  - *原生 Vanilla TS*：体积最小，但状态驱动的分组折叠、搜索高亮与快捷菜单交互维护成本过高。

### 2. 共享 UI 核心 + 双宿主通信架构
- 将项目划分为三层：
  1. `src/core/`：纯函数与强类型协议层（MRU 算法、4 视图分组器、域名解析与按域名成组 planner、模糊匹配评分、消息类型与默认配置）。
  2. `src/ui/`：基于 Preact 的共享 `SwitcherApp` 组件、键盘状态机、主题/密度 Token、分组快捷菜单。
  3. `src/entrypoints/`：
     - `background.ts`：MV3 Service Worker（状态/MRU 管理、快捷键路由、受限页检测降级、Chrome API 动作执行器）。
     - `content.ts`：通过 WXT `createShadowRootUi` 挂载居中毛玻璃悬浮层，监听 Toggle / Hold-and-Release 事件。
     - `popup/`：工具栏 Popup 与受限页降级入口，直接挂载同一个 `SwitcherApp`。
     - `options/`：偏好设置页，读写 `chrome.storage.sync` 并展示快捷键自定义引导。
- **消息协议**：强类型 request/response（如 `GET_SNAPSHOT`、`ACTIVATE_TAB`、`CLOSE_TABS`、`GROUP_BY_DOMAIN`、`MOVE_TAB_TO_GROUP`、`CREATE_TAB_GROUP`、`TOGGLE_GROUP_COLLAPSE`、`CLOSE_GROUP`、`TOGGLE_MUTE`、`TOGGLE_PIN`），由 Background 作为唯一读写 `chrome.tabs` / `chrome.tabGroups` 的权威协调者。

### 3. MV3 Service Worker MRU 持久化策略
- 在 Background 中维护 `mruTabIds: number[]` 内存缓存，同时防抖/异步持久化到 `chrome.storage.session`（浏览器重启自动清空，单次会话内跨 SW 休眠可靠保留）。
- 监听 `tabs.onActivated`、`tabs.onRemoved`、`tabs.onCreated`、`windows.onFocusChanged` 实时更新 MRU；SW 唤醒且 `storage.session` 为空时，基于 `chrome.tabs.query({})` 按 `lastAccessed`（降级回退活跃态 + tabId 顺序）初始化兜底轨迹。

### 4. 受限页检测与自动降级机制
- 收到 `chrome.commands.onCommand` 时，Background 检查当前活跃标签页 URL：
  - 若弹出形态配置为 `popup`，直接调用 `chrome.action.openPopup()`（若抛错则打开紧凑居中的 `chrome.windows.create({ type: 'popup' })`）。
  - 若弹出形态配置为 `overlay`，先对非明显受限 URL（排除 `chrome://`、`edge://`、`about:`、`chrome-extension://`、`view-source:`、Chrome Web Store 等）尝试发送 `TOGGLE_OVERLAY` 消息；若超时、报 `Receiving end does not exist` 或属于受限页，自动回退 `chrome.action.openPopup()`，若当前 Chrome 版本或窗口状态不允许 `openPopup()`，则再回退创建无地址栏居中独立扩展窗口（并在切换完成后自动关闭该窗口）。
- 降级容器固定以 `toggle` 手感运行，避免 Popup/独立窗口中无法可靠捕获全局修饰键 `keyup` 的问题。

### 5. 键盘状态机与 Hold-and-Release 手感
- 面板挂载后立即将焦点置于容器或搜索框，并在 `keydown`/`keyup` 上使用捕获阶段监听，避免按键冒泡被宿主网页快捷键（如 GitHub 的 `j/k`/`/`、YouTube 的 `Space`）截获。
- **Toggle 模式**：方向键 / `Tab` / `Shift+Tab` 移动高亮，搜索框实时模糊过滤，数字 `1`–`9` 直达，`Enter` 激活并关闭，`Esc` 关闭。
- **Hold-and-Release 模式**：通过命令唤起时记录触发修饰键（例如默认 `Alt+Q` 中的 `Alt`），再次按触发键（或 `Tab`/方向键）向下循环高亮；监听 `keyup` 检测到修饰键释放立即提交激活当前选中项；按 `Esc`、失焦或点击遮罩时取消并关闭。

### 6. 域名解析与一键按域名归入 Chrome 原生标签组
- **域名解析**：提供两种可配置粒度：
  - `etld1`（默认，主域名）：优先使用轻量无重依赖的 eTLD+1 解析方案（例如引入体积极小的 `tldts` 仅取 `getDomain` 或内置常见多级后缀如 `.co.uk`、`.com.cn`、`.org.cn`、`.co.jp` 等解析规则，兼顾包体积与准确度，具体依赖将在实现阶段按体积评估确认）。
  - `hostname`（完整主机名）：直接使用 `new URL(url).hostname`（去除可选前导 `www.` 可按规则统一）。
  - 非 `http:` / `https:` 页面（如 `chrome://`、`file://`、`about:`）统一归入内部/其他页面分组，不参与自动创建原生域名分组。
- **一键按域名成组算法（`planDomainAutoGroup`）**：
  - 按窗口 ID 分别聚合同窗口标签页，避免跨窗口搬迁破坏用户窗口布局。
  - 过滤掉内部页；若开启 `skipPinned` 则跳过 `pinned` 标签；若开启 `skipGrouped` 则跳过 `groupId !== -1` 的标签。
  - 对全量模式，筛选标签数 `>= minTabsToGroup`（默认 `2`）的域名；对单域名模式，按该域名下符合条件的标签直接执行。
  - 若同窗口已存在同名（忽略大小写）Chrome 原生标签组，优先复用并调用 `chrome.tabs.group({ groupId, tabIds })`；否则新建组并调用 `chrome.tabGroups.update(groupId, { title: domainKey, color: pickStableColor(domainKey) })`，使用确定性哈希从 Chrome 允许的 9 种组色中选择颜色（避开刺眼/随机闪烁）。

### 7. Shadow DOM 样式隔离与宿主防污染
- WXT `createShadowRootUi` 将样式注入 ShadowRoot 内，隔离宿主页面 CSS 选择器污染。
- 避免依赖宿主 `html` 的 `font-size` 计算 Tailwind `rem`：在 CSS 构建配置或根节点样式中统一使用显式 `px` 基准 / 将常用字号与间距收敛到稳定 `px` 值，确保在 `html { font-size: 10px }` 等网页上依然尺寸精准。
- 悬浮层容器使用最大安全 `z-index`（`2147483647`）并采用 `pointer-events` 与半透明背景遮罩管理点击外部关闭。

### 8. 权限最小化与国际化
- **Manifest 权限**：`tabs`、`tabGroups`、`storage`、`activeTab` / `scripting`（以及在居中悬浮模式下必要的 `<all_urls>` Content Script 注入说明；面向 Chrome Web Store 隐私声明明确仅在本地处理标签页元数据，不上传任何数据）。
- **国际化**：使用 Chrome 标准 `_locales/zh_CN/messages.json` 与 `_locales/en/messages.json`，在 `src/core/i18n.ts` 封装轻量 `t(key, substitutions)` helper（在无 `chrome.i18n` 的单元测试环境中支持回退，便于测试）。

## Risks / Trade-offs

- **系统保留键位冲突（`Alt+Tab` / `Ctrl+Tab` 无法被扩展接管）** → 默认使用 `Alt+Q`，在设置页与首次使用提示中提供 `chrome://extensions/shortcuts` 快捷引导，让用户自行改成习惯键位。
- **受限页面无法呈现页面居中悬浮层** → 自动降级到 Toolbar Popup / 独立扩展小窗，保证 100% 页面可唤起；同时在受限页说明这是 Chrome 安全策略限制。
- **Hold-and-Release 模式在高频短按或焦点切换时可能错过 `keyup`** → 以 Toggle + MRU（默认高亮上一活跃页）作为开箱推荐默认值；Hold-and-Release 模式提供 `blur` 与 `Esc` 安全取消机制，并在降级窗口自动回退到 Toggle。
- **Content Script 注入权限与 `<all_urls>` 的商店审核关注** → 保持代码极简透明、无混淆、无远端脚本与无遥测，并在商店权限说明中明确解释其仅用于渲染用户主动触发的标签页切换悬浮面板。
- **大量标签页（200+）打开与过滤时的渲染卡顿** → 保持 Preact 轻量虚拟结构与纯函数快照缓存；必要时对可见列表加简易窗口化或限制单次DOM重排，确保过滤输入延迟低。
- **域名多级后缀（如 `.com.cn`、`.co.uk`）简单按最后两段切分会出错** → 使用可靠的多级公共后缀匹配（如轻量 eTLD+1 解析库或内置常见后缀表）并配齐单元测试。
