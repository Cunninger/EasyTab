(function () {
  const I18N = {
    zh: {
      navOverview: '总览',
      navFeatures: '亮点',
      navShortcuts: '快捷键',
      navInstall: '安装',
      navFaq: '常见问题',
      navDownload: '下载 ZIP',
      navGithub: 'GitHub',
      heroSubtitle: '按下 ⌥Q，把几十个拥挤的标签页理成清晰的目录。多维实时分组、拼音秒搜、背后实时窥视，纯本地零常驻注入。',
      metaLicense: 'MIT 开源免费',
      metaMv3: 'Chrome MV3',
      metaZero: '0 KB 常驻注入',
      metaLocal: '本机运行',
      metaI18n: '中英双语',
      metaUpdates: 'v0.12.0 持续更新',
      ctaDownload: '下载最新版 ZIP',
      ctaSource: '查看 GitHub 源码',
      overviewTitle: '一个面板，理清全局',
      overviewLede: '把 AltTab 的极速切换、多维域名整理与实时预览融进同一个克制的悬浮窗里，直接点下面的标签体验手感。',
      featuresTitle: '四境一瞥',
      featuresLede: '每一处细节都安静克制，只在需要的一瞬间浮现。',
      f1Tag: '一境 · 秩序之匣',
      f1Title: '四维实时分组',
      f1Li1: '最近（MRU）按访问顺序持久化，后台休眠也不丢顺序',
      f1Li2: '标签组与窗口视图实时同步 Chrome 原生 tabGroups 与多窗口',
      f1Li3: '域名支持主域名（eTLD+1）、平级二级域名与完整主机名三档',
      f1Li4: '默认仅在面板内无损视觉分组，绝不擅自改动顶部标签栏',
      f2Tag: '二境 · 透光之窗',
      f2Title: '背后实时窥视',
      f2Li1: '无边框透明跟随浮层，悬停即切换背后真实网页，面板稳稳停在原地',
      f2Li2: '三段式停留渐进退雾：刚悬停清晰可读，静驻后雾气散开看清原页',
      f2Li3: '遇 Chrome 后台冻结标签自动先唤醒解冻再挂载，不再无声卡死',
      f2Li4: '顶栏眼睛图标或 ⌥V 随时开启/暂停，受限页自动降级独立浮窗',
      f3Tag: '三境 · 索引之镜',
      f3Title: '拼音秒搜与一键去重',
      f3Li1: '支持空格多关键词联合搜索，跨标题、域名、URL 与组名即时筛选',
      f3Li2: '内置离线中文全拼与首字母索引，输入 ywgl 即可高亮「运维管理」',
      f3Li3: '智能识别重复 URL（保护置顶与当前活跃页），顶栏一键清理',
      f3Li4: '支持 ⌘Z / Ctrl+Z 撤回误关，搜索时还能同步找回最近关闭的页面',
      f4Tag: '四境 · 静谧之衡',
      f4Title: '零常驻与全本地运行',
      f4Li1: '采用纯按需动态注入：平时打开 50 个网页零脚本注入、零常驻内存',
      f4Li2: '基于 Shadow DOM 彻底隔离宿主样式，不污染也不受网页 CSS 干扰',
      f4Li3: '仅申请 tabs、tabGroups、storage、scripting、sessions 必要权限',
      f4Li4: '无统计追踪与远端上报，偏好通过 chrome.storage.sync 自动同步',
      bannerTitle: '连设置页，也按 macOS 标准细细打磨',
      bannerDesc: '基础 / 进阶折叠分层，6 款强调色、3 种毛玻璃材质、4 种分组布局，边调边看实时联动预览窗。',
      bannerCta: '查看快捷键 ›',
      shortcutTitle: '双手不离键盘',
      shortcutLede: '默认唤起键 ⌥Q（Windows / Linux 为 Alt+Q），并针对 macOS Option 组合字符做了物理键位兼容。',
      installTitle: '三步装进浏览器',
      installLede: '完全免费开源，下载安装包或从源码构建均可。',
      installTabZip: '下载安装包（推荐）',
      installTabSrc: '从源码构建',
      installBadge: 'MIT 开源 · 永久免费',
      installHeadline: '零订阅，纯本机',
      installSub: '不采集数据、不弹出广告，更新透明托管在 GitHub Releases',
      zipStep1: '点击下方按钮下载最新的 easytab-chrome.zip 并解压到本地目录',
      zipStep2: '打开 Chrome 访问 chrome://extensions，开启右上角「开发者模式」',
      zipStep3: '点击「加载已解压的扩展程序」，选择刚解压的目录即可按下 ⌥Q 使用',
      srcStep1: '确保本机已安装 Node.js 18+，运行上方命令克隆并构建',
      srcStep2: '打开 chrome://extensions 并开启右上角「开发者模式」',
      srcStep3: '点击「加载已解压的扩展程序」，选择 .output/chrome-mv3 目录',
      chk1: '全本地运行',
      chk2: '0 KB 常驻注入',
      chk3: 'Shadow DOM 隔离',
      chk4: '65 项单测保障',
      chk5: '中英双语界面',
      chk6: 'JSON 配置迁移',
      repoTitle: '开放源代码 · 透明构建',
      repoDesc: '基于 WXT、Preact、TypeScript（strict）、tldts 与 Tailwind CSS 构建，CI 自动运行类型检查、单元测试与扩展打包。',
      issuesTitle: '反馈与建议',
      issuesDesc: '遇到兼容问题或有新的交互想法，欢迎在 GitHub 提 Issue 或 Pull Request 一起打磨。',
      faqTitle: '你会关心的事',
      faq1Q: '为什么快捷键是 ⌥Q 而不是 Cmd+Tab / Alt+Tab？',
      faq1A: '浏览器出于安全限制，不允许扩展接管 Cmd+Tab 或 Alt+Tab 等系统级保留快捷键。⌥Q 在单手操作时同样顺手，你也可以随时在 chrome://extensions/shortcuts 自由修改成自己习惯的组合键。',
      faq2Q: '会改动我 Chrome 顶部的原生标签组吗？',
      faq2A: '默认不会。域名、窗口与标签组视图仅在 EasyTab 悬浮面板内做无损视觉归类，顶部标签栏保持原样。如果你希望一键按域名写入 Chrome 原生标签组，可在设置页进阶选项中主动开启。',
      faq3Q: '平时开着 50 个网页会占额外内存吗？',
      faq3A: '不会。EasyTab 采用 registration: "runtime" 纯按需注入机制，平时不往网页中常驻注入任何脚本，只有当你真正按下 ⌥Q 唤起面板的那个标签页才会即时挂载。',
      faq4Q: '背后实时窥视在 chrome:// 等内部页面怎么工作？',
      faq4A: '由于浏览器禁止在 chrome:// 或应用商店页面叠加网页浮层，EasyTab 会自动降级为一个可停靠的轻量独立小窗，同样支持悬停预览与一键还原原标签。',
      faq5Q: '遇到后台休眠或冻结的标签页（例如 X）会卡住吗？',
      faq5A: '不会。已休眠（Memory Saver）的标签页默认会跳过唤醒以节省流量与时间；被 Chrome 临时冻结主线程的活跃标签页，在预挂载超时时会自动先切过去唤醒解冻再挂载浮层，彻底告别静默卡死。',
      faq6Q: '换电脑或重装扩展时怎么保留我的设置？',
      faq6A: '偏好设置默认通过 chrome.storage.sync 随你的 Chrome 账号自动同步；同时设置页也提供一键导出 / 导入 JSON 备份文件。',
      footTagline: '让每一次标签切换，都轻快有序',
      footUpdates: 'v0.12.0 · 更新日志',
      footCol1: '产品',
      footCol2: '资源',
      footCol3: '开源与协议',
      footNote: 'EasyTab 基于 MIT 协议开源 · 源码与发布包托管于 GitHub (Cunninger/EasyTab)',
      copyBtn: '复制命令',
      copiedBtn: '已复制',
      tabRecent: '最近',
      tabGroups: '标签组',
      tabDomain: '域名',
      tabSidebar: '双栏',
      tabPeek: '窥视',
      tabPinyin: '拼音',
      tabDedup: '去重',
      mockPeekStatus: '正在窥视：chrome.tabGroups API Reference',
      mockPeekRestore: 'Esc 还原',
      mockFootHints: '↑↓ 切换 · ↵ 跳转 · ⌥D 去重 · ⌥V 窥视',
      mockFogLabel: '退雾透视预览（拖动体验渐清）',
    },
    en: {
      navOverview: 'Overview',
      navFeatures: 'Features',
      navShortcuts: 'Shortcuts',
      navInstall: 'Install',
      navFaq: 'FAQ',
      navDownload: 'Download ZIP',
      navGithub: 'GitHub',
      heroSubtitle: 'Press ⌥Q to turn dozens of crowded Chrome tabs into a calm, navigable directory. Real-time grouping, Pinyin search, and live peek—all running locally with zero idle overhead.',
      metaLicense: 'MIT Open Source',
      metaMv3: 'Chrome MV3',
      metaZero: '0 KB idle injection',
      metaLocal: 'Local-first',
      metaI18n: 'EN / 中文',
      metaUpdates: 'v0.12.0 active',
      ctaDownload: 'Download Latest ZIP',
      ctaSource: 'View on GitHub',
      overviewTitle: 'One panel, total clarity',
      overviewLede: 'AltTab-style speed, multi-dimensional domain grouping, and translucent live preview unified in one restrained overlay. Try the interactive tabs below.',
      featuresTitle: 'Four quiet craft pillars',
      featuresLede: 'Everything stays out of your way until the exact moment you summon it.',
      f1Tag: 'I · Structured Calm',
      f1Title: 'Four-way live grouping',
      f1Li1: 'MRU order persisted in session storage so it survives worker sleep',
      f1Li2: 'Groups and Windows views mirror native Chrome tabGroups in real time',
      f1Li3: 'Domains support eTLD+1 root, flat subdomains, and full hostname',
      f1Li4: 'Visual-only by default—never mutates your Chrome tab bar unasked',
      f2Tag: 'II · Translucent Lens',
      f2Title: 'Live peek preview',
      f2Li1: 'Frameless translucent overlay stays anchored while pages switch behind',
      f2Li2: '3-stage progressive clear on dwell: crisp on hover, crystal clear at rest',
      f2Li3: 'Automatically wakes frozen background tabs (like X) before mounting',
      f2Li4: 'Toggle anytime via the toolbar eye icon or ⌥V; falls back cleanly on restricted pages',
      f3Tag: 'III · Instant Index',
      f3Title: 'Multi-keyword, Pinyin & dedup',
      f3Li1: 'Space-separated multi-keyword matching across titles, URLs, and groups',
      f3Li2: 'Offline Chinese Pinyin & initials index—type ywgl to highlight 运维管理',
      f3Li3: 'Smart duplicate detection protects pinned and active tabs with one-click cleanup',
      f3Li4: 'Undo accidental closes with ⌘Z / Ctrl+Z and restore recently closed tabs',
      f4Tag: 'IV · Zero Weight',
      f4Title: 'On-demand & local-first',
      f4Li1: 'Runtime-only injection: 50 open tabs incur zero script or RAM overhead',
      f4Li2: 'Shadow DOM isolation protects styling from every host webpage',
      f4Li3: 'Minimal permissions: tabs, tabGroups, storage, scripting, and sessions',
      f4Li4: 'No analytics or remote servers; settings sync via chrome.storage.sync',
      bannerTitle: 'A macOS-grade settings studio included',
      bannerDesc: 'Progressive Basic / Advanced layout with 6 accent colors, 3 glass styles, 4 layouts, and a live preview canvas.',
      bannerCta: 'See shortcuts ›',
      shortcutTitle: 'Keep hands on the keyboard',
      shortcutLede: 'Default trigger is ⌥Q (Alt+Q on Windows/Linux), with physical key-code mapping for macOS Option combos.',
      installTitle: 'In your browser in three steps',
      installLede: 'Completely free and MIT open source—download the release archive or build from source.',
      installTabZip: 'Release ZIP (Recommended)',
      installTabSrc: 'Build from Source',
      installBadge: 'MIT License · Always free',
      installHeadline: 'Zero subscriptions',
      installSub: 'No tracking, no ads, transparent releases hosted on GitHub',
      zipStep1: 'Download the latest easytab-chrome.zip below and unzip it locally',
      zipStep2: 'Open chrome://extensions and enable Developer mode (top-right)',
      zipStep3: 'Click Load unpacked, choose the extracted folder, and press ⌥Q',
      srcStep1: 'With Node.js 18+ installed, clone and build using the commands above',
      srcStep2: 'Open chrome://extensions and turn on Developer mode',
      srcStep3: 'Click Load unpacked and select the .output/chrome-mv3 directory',
      chk1: 'Local-first',
      chk2: '0 KB idle RAM',
      chk3: 'Shadow DOM',
      chk4: '65 unit tests',
      chk5: 'EN / ZH i18n',
      chk6: 'JSON backup',
      repoTitle: 'Open source · Clean builds',
      repoDesc: 'Built with WXT, Preact, strict TypeScript, tldts, and Tailwind CSS. CI runs typecheck, Vitest, and packaging on every push.',
      issuesTitle: 'Issues & feedback',
      issuesDesc: 'Found an edge case or want to propose a workflow tweak? Open an Issue or PR on GitHub.',
      faqTitle: 'Frequently asked questions',
      faq1Q: 'Why ⌥Q instead of Cmd+Tab or Alt+Tab?',
      faq1A: 'Browsers reserve Cmd+Tab and Alt+Tab at the OS level for security. ⌥Q feels effortless with one hand, and you can rebind it anytime at chrome://extensions/shortcuts.',
      faq2Q: 'Will it modify my Chrome tab groups?',
      faq2A: 'Not by default. All grouping views live purely inside the EasyTab overlay. If you want one-click native tab-group creation by domain, opt in under Advanced settings.',
      faq3Q: 'Does it consume memory across 50 open tabs?',
      faq3A: 'No. Using runtime-only injection, zero scripts are loaded into idle tabs. Code mounts only inside the tab where you press ⌥Q.',
      faq4Q: 'How does Live Peek work on chrome:// pages?',
      faq4A: 'Because Chrome blocks overlays on internal pages, EasyTab seamlessly falls back to a dockable popup window with the same hover preview and one-click restore.',
      faq5Q: 'What happens with sleeping or frozen background tabs like X?',
      faq5A: 'Memory Saver sleeping tabs are skipped safely on hover. Frozen background tabs that time out during pre-mount are automatically activated to unfreeze and then mounted cleanly.',
      faq6Q: 'How do I migrate my preferences to another computer?',
      faq6A: 'Settings sync automatically through chrome.storage.sync, and the options page includes one-click JSON export and import.',
      footTagline: 'Keep every tab switch calm and effortless',
      footUpdates: 'v0.12.0 · Releases',
      footCol1: 'Product',
      footCol2: 'Resources',
      footCol3: 'Open Source',
      footNote: 'EasyTab is MIT-licensed · Source and builds hosted on GitHub (Cunninger/EasyTab)',
      copyBtn: 'Copy',
      copiedBtn: 'Copied',
      tabRecent: 'Recent',
      tabGroups: 'Groups',
      tabDomain: 'Domains',
      tabSidebar: 'Sidebar',
      tabPeek: 'Live Peek',
      tabPinyin: 'Search',
      tabDedup: 'Dedup',
      mockPeekStatus: 'Peeking: chrome.tabGroups API Reference',
      mockPeekRestore: 'Esc Restore',
      mockFootHints: '↑↓ Move · ↵ Switch · ⌥D Dedup · ⌥V Peek',
      mockFogLabel: 'Progressive clear preview (drag slider)',
    }
  };

  const SHOWCASE_CAPTIONS = {
    zh: {
      recent: '来路皆有序，一念返前尘',
      domain: '万站归其宗，长街列分明',
      sidebar: '左目阅千川，右窗照微澜',
      peek: '隔雾观实景，静驻见真章',
      search: '只敲数个键，远页应声来',
      dedup: '冗余一拂净，误删亦可追'
    },
    en: {
      recent: 'Most recent tabs first, one tap back to where you were',
      domain: 'Every site neatly gathered by root or subdomain',
      sidebar: 'Hover the left rail to glide through 40+ open tabs',
      peek: 'Drag the clarity slider to preview progressive de-fogging',
      search: 'Try typing "ywgl" for Pinyin or "gh" for multi-keyword search',
      dedup: 'Clean duplicate URLs safely with instant ⌘Z undo'
    }
  };

  const SHORTCUTS = {
    mac: [
      ['⌥Q', '唤起面板 / 连按步进', 'Open / step switcher'],
      ['↑ / ↓ / Tab', '上下循环选中标签页', 'Move selection'],
      ['← / →', '切换分组视图', 'Cycle view mode'],
      ['1 – 9', '直达对应编号标签页', 'Jump to tab 1–9'],
      ['Enter', '跳转并聚焦所属窗口', 'Activate tab'],
      ['⌥V', '即时开启 / 暂停实时窥视', 'Toggle live peek'],
      ['⌥D', '一键清理重复标签页', 'Clean duplicates'],
      ['⌥W', '关闭当前选中标签页', 'Close selected tab'],
      ['⌘Z', '撤回刚刚误关的标签页', 'Undo closed tabs'],
      ['⌥M / ⌥P', '静音 / 置顶当前选中项', 'Mute / pin tab'],
    ],
    win: [
      ['Alt+Q', '唤起面板 / 连按步进', 'Open / step switcher'],
      ['↑ / ↓ / Tab', '上下循环选中标签页', 'Move selection'],
      ['← / →', '切换分组视图', 'Cycle view mode'],
      ['1 – 9', '直达对应编号标签页', 'Jump to tab 1–9'],
      ['Enter', '跳转并聚焦所属窗口', 'Activate tab'],
      ['Alt+V', '即时开启 / 暂停实时窥视', 'Toggle live peek'],
      ['Alt+D', '一键清理重复标签页', 'Clean duplicates'],
      ['Alt+W', '关闭当前选中标签页', 'Close selected tab'],
      ['Ctrl+Z', '撤回刚刚误关的标签页', 'Undo closed tabs'],
      ['Alt+M / Alt+P', '静音 / 置顶当前选中项', 'Mute / pin tab'],
    ]
  };

  const MOCK_TABS = [
    { id: 1, title: 'Cunninger/EasyTab · Chrome Tab Switcher', path: '/Cunninger/EasyTab', domain: 'github.com', sub: 'github.com', color: '#1f2430', glyph: 'G', group: '研发', accent: '#12b5cb', py: 'easytab github qiehuan', dup: false },
    { id: 2, title: '运维管理平台 · 集群监控', path: '/cluster/nodes', domain: 'internal.dev', sub: 'ops.internal.dev', color: '#144a74', glyph: 'Y', group: '运维', accent: '#2584ff', py: 'yunweiguanli ywgl jiqun jiankong', dup: false },
    { id: 3, title: 'Pull Requests · wxt-dev/wxt', path: '/wxt-dev/wxt/pulls', domain: 'github.com', sub: 'github.com', color: '#1f2430', glyph: 'G', group: '研发', accent: '#12b5cb', py: 'wxt github pr', dup: false },
    { id: 4, title: 'Home / X', path: '/home', domain: 'x.com', sub: 'x.com', color: '#111827', glyph: 'X', group: '阅读', accent: '#64748b', py: 'x twitter home', dup: false },
    { id: 5, title: 'Home / X', path: '/home', domain: 'x.com', sub: 'x.com', color: '#111827', glyph: 'X', group: '阅读', accent: '#64748b', py: 'x twitter home', dup: true },
    { id: 6, title: 'chrome.tabGroups API Reference', path: '/docs/extensions/reference', domain: 'chrome.com', sub: 'developer.chrome.com', color: '#1a73e8', glyph: 'C', group: '研发', accent: '#2584ff', py: 'chrome tabgroups api wendang', dup: false },
    { id: 7, title: '运维管理平台 · 集群监控', path: '/cluster/nodes', domain: 'internal.dev', sub: 'ops.internal.dev', color: '#144a74', glyph: 'Y', group: '运维', accent: '#2584ff', py: 'yunweiguanli ywgl jiqun', dup: true },
  ];

  let lang = 'zh';
  let activeShowcase = 'recent';
  let domainMode = 'root';
  let sidebarFilter = 'all';
  let selectedMockId = 1;
  let searchText = '';
  let removedDupIds = new Set();
  let fogVal = 88;
  let scPlatform = 'mac';
  let autoRotateTimer = null;
  let userInteracted = false;

  const SHOWCASE_ORDER = ['recent', 'domain', 'sidebar', 'peek', 'search', 'dedup'];

  function applyLang() {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    const dict = I18N[lang];
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (dict[key]) el.textContent = dict[key];
    });
    const langBtn = document.getElementById('lang-label');
    if (langBtn) langBtn.textContent = lang === 'zh' ? 'EN' : '中文';
    renderShowcase();
    renderShortcuts();
    refreshCopyButton();
  }

  function renderShortcuts() {
    const grid = document.getElementById('shortcut-grid');
    if (!grid) return;
    const list = SHORTCUTS[scPlatform];
    grid.innerHTML = list.map(([key, zh, en]) => `
      <div class="shortcut-item">
        <span>${lang === 'zh' ? zh : en}</span>
        <kbd class="kbd">${key}</kbd>
      </div>
    `).join('');
    document.querySelectorAll('[data-sc-platform]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-sc-platform') === scPlatform);
    });
  }

  function highlightMatch(text, query) {
    if (!query) return escapeHtml(text);
    const q = query.trim().toLowerCase();
    if (!q) return escapeHtml(text);
    if (q === 'ywgl' && text.includes('运维管理')) {
      return escapeHtml(text).replace('运维管理', '<span class="et-hl">运维管理</span>');
    }
    const idx = text.toLowerCase().indexOf(q);
    if (idx === -1) return escapeHtml(text);
    return escapeHtml(text.slice(0, idx)) +
      '<span class="et-hl">' + escapeHtml(text.slice(idx, idx + q.length)) + '</span>' +
      escapeHtml(text.slice(idx + q.length));
  }

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function getLiveTabs() {
    return MOCK_TABS.filter((t) => !removedDupIds.has(t.id));
  }

  function renderRow(tab, idx, showDup, query) {
    const isSel = tab.id === selectedMockId;
    return `
      <div class="et-row ${isSel ? 'selected' : ''}" data-row-id="${tab.id}">
        <div class="et-row-left">
          <span class="et-fav" style="background:${tab.color}">${tab.glyph}</span>
          <span class="et-row-title">${highlightMatch(tab.title, query)}</span>
          <span class="et-row-path">${escapeHtml(tab.path)}</span>
          ${showDup && tab.dup ? `<span class="et-dup-badge">${lang === 'zh' ? '重复' : 'Dup'}</span>` : ''}
        </div>
        <div class="et-row-right">
          <span class="et-num">${idx + 1}</span>
        </div>
      </div>
    `;
  }

  function renderShowcase() {
    const stage = document.getElementById('showcase-stage');
    const mock = document.getElementById('et-mock');
    const caption = document.getElementById('showcase-caption');
    const body = document.getElementById('et-mock-body');
    const peekBar = document.getElementById('et-mock-peek-bar');
    const fogBar = document.getElementById('et-fog-controls');
    const input = document.getElementById('et-mock-input');
    const subControls = document.getElementById('et-mock-subcontrols');
    const footRight = document.getElementById('et-mock-foot-right');

    if (!stage || !mock || !body) return;

    caption.textContent = SHOWCASE_CAPTIONS[lang][activeShowcase];
    document.querySelectorAll('.showcase-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-showcase') === activeShowcase);
    });

    const isPeek = activeShowcase === 'peek';
    stage.classList.toggle('peek-mode', isPeek);
    mock.classList.toggle('is-wide', activeShowcase === 'sidebar');
    peekBar.style.display = isPeek ? 'flex' : 'none';
    fogBar.style.display = isPeek ? 'flex' : 'none';

    if (isPeek) {
      mock.style.setProperty('--mock-fog', String(fogVal / 100));
      mock.style.setProperty('--mock-chrome', String(Math.max(0.28, fogVal / 100)));
    } else {
      mock.style.setProperty('--mock-fog', '1');
      mock.style.setProperty('--mock-chrome', '1');
    }

    const tabs = getLiveTabs();
    const dupCount = tabs.filter((t) => t.dup).length;

    if (activeShowcase === 'search' && input.value === '' && !userInteracted) {
      searchText = 'ywgl';
      input.value = 'ywgl';
    } else if (activeShowcase !== 'search' && input.value === 'ywgl' && !userInteracted) {
      searchText = '';
      input.value = '';
    }

    input.placeholder = lang === 'zh'
      ? '按标题、拼音（如 ywgl）、URL 筛选...'
      : 'Filter by title, Pinyin (ywgl), URL...';

    // Sub-controls inside toolbar
    let extraHtml = '';
    if (activeShowcase === 'domain') {
      extraHtml = `
        <div class="et-seg">
          <button type="button" data-dmode="root" class="${domainMode === 'root' ? 'active' : ''}">${lang === 'zh' ? '主域名' : 'Root'}</button>
          <button type="button" data-dmode="sub" class="${domainMode === 'sub' ? 'active' : ''}">${lang === 'zh' ? '二级' : 'Sub'}</button>
        </div>`;
    }
    if (dupCount > 0 && (activeShowcase === 'dedup' || activeShowcase === 'recent' || activeShowcase === 'domain')) {
      extraHtml += `<button type="button" class="et-dedup-pill" id="mock-dedup-btn">${lang === 'zh' ? `去重 ${dupCount}` : `Dedup ${dupCount}`}</button>`;
    }
    subControls.innerHTML = extraHtml;

    // Toolbar view seg highlight
    document.querySelectorAll('[data-mock-view]').forEach((b) => {
      const v = b.getAttribute('data-mock-view');
      const mapActive = activeShowcase === 'sidebar' ? 'domain' : activeShowcase;
      b.classList.toggle('active', v === mapActive || (v === 'recent' && ['peek', 'search', 'dedup'].includes(activeShowcase)));
    });

    const q = searchText.trim().toLowerCase();
    const filtered = q
      ? tabs.filter((t) =>
          t.title.toLowerCase().includes(q) ||
          t.domain.toLowerCase().includes(q) ||
          t.path.toLowerCase().includes(q) ||
          t.py.includes(q)
        )
      : tabs;

    if (activeShowcase === 'domain') {
      const groups = new Map();
      filtered.forEach((t) => {
        const key = domainMode === 'root' ? t.domain : t.sub;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(t);
      });
      let i = 0;
      body.innerHTML = [...groups.entries()].map(([key, items]) => `
        <div class="et-card" style="--card-accent:${items[0].accent}">
          <div class="et-card-head">
            <span>${escapeHtml(key)}</span>
            <span style="color:#6b7280">${items.length}</span>
          </div>
          <div class="et-row-list">
            ${items.map((item) => renderRow(item, i++, true, q)).join('')}
          </div>
        </div>
      `).join('') || `<div style="padding:36px;text-align:center;color:#7c8494;font-size:13px">${lang === 'zh' ? '无匹配标签页' : 'No matching tabs'}</div>`;
    } else if (activeShowcase === 'sidebar') {
      const keys = ['all', 'github.com', 'internal.dev', 'x.com', 'chrome.com'];
      const shown = sidebarFilter === 'all' ? filtered : filtered.filter((t) => t.domain === sidebarFilter);
      body.innerHTML = `
        <div class="et-sidebar-layout">
          <div class="et-sidebar">
            ${keys.map((k) => {
              const count = k === 'all' ? filtered.length : filtered.filter((t) => t.domain === k).length;
              const label = k === 'all' ? (lang === 'zh' ? '全部' : 'All') : k;
              return `<button type="button" class="et-sb-item ${sidebarFilter === k ? 'active' : ''}" data-sb="${k}">
                <span>${label}</span>
                <span style="color:#7b8391;font-size:11px">${count}</span>
              </button>`;
            }).join('')}
          </div>
          <div class="et-row-list">
            ${shown.map((item, idx) => renderRow(item, idx, true, q)).join('')}
          </div>
        </div>`;
    } else {
      body.innerHTML = `<div class="et-row-list">${
        filtered.map((item, idx) => renderRow(item, idx, true, q)).join('') ||
        `<div style="padding:36px;text-align:center;color:#7c8494;font-size:13px">${lang === 'zh' ? '无匹配标签页' : 'No matching tabs'}</div>`
      }</div>`;
    }

    if (removedDupIds.size > 0) {
      footRight.innerHTML = `<span class="et-toast">${lang === 'zh' ? `已清理 ${removedDupIds.size} 个重复页` : `Closed ${removedDupIds.size} duplicate(s)`}<button type="button" id="mock-undo-btn">${lang === 'zh' ? '撤回 ⌘Z' : 'Undo ⌘Z'}</button></span>`;
    } else {
      footRight.textContent = lang === 'zh' ? 'Esc 取消' : 'Esc Cancel';
    }

    // Bind dynamic handlers inside mock
    body.querySelectorAll('.et-row').forEach((row) => {
      row.addEventListener('mouseenter', () => {
        selectedMockId = Number(row.getAttribute('data-row-id'));
        body.querySelectorAll('.et-row').forEach((r) => r.classList.toggle('selected', r === row));
      });
    });
    body.querySelectorAll('[data-sb]').forEach((btn) => {
      const pick = () => {
        sidebarFilter = btn.getAttribute('data-sb');
        renderShowcase();
      };
      btn.addEventListener('mouseenter', pick);
      btn.addEventListener('click', pick);
    });
    subControls.querySelectorAll('[data-dmode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        domainMode = btn.getAttribute('data-dmode');
        renderShowcase();
      });
    });
    const dedupBtn = document.getElementById('mock-dedup-btn');
    if (dedupBtn) {
      dedupBtn.addEventListener('click', () => {
        MOCK_TABS.forEach((t) => { if (t.dup) removedDupIds.add(t.id); });
        renderShowcase();
      });
    }
    const undoBtn = document.getElementById('mock-undo-btn');
    if (undoBtn) {
      undoBtn.addEventListener('click', () => {
        removedDupIds.clear();
        renderShowcase();
      });
    }
  }

  function startAutoRotate() {
    stopAutoRotate();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    autoRotateTimer = setInterval(() => {
      if (userInteracted) return;
      const next = SHOWCASE_ORDER[(SHOWCASE_ORDER.indexOf(activeShowcase) + 1) % SHOWCASE_ORDER.length];
      activeShowcase = next;
      renderShowcase();
    }, 5200);
  }

  function stopAutoRotate() {
    if (autoRotateTimer) {
      clearInterval(autoRotateTimer);
      autoRotateTimer = null;
    }
  }

  let copyResetTimer = null;
  function refreshCopyButton() {
    const btn = document.getElementById('copy-cmd-btn');
    if (btn && !copyResetTimer) btn.textContent = I18N[lang].copyBtn;
  }

  document.addEventListener('DOMContentLoaded', () => {
    // Scroll-aware nav pills
    const navWrap = document.getElementById('nav-wrap');
    const heroActions = document.getElementById('hero-actions');
    const onScroll = () => {
      const threshold = heroActions ? heroActions.getBoundingClientRect().bottom : 240;
      navWrap.classList.toggle('scrolled', threshold < 70);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    // Language switch
    document.getElementById('lang-btn').addEventListener('click', () => {
      lang = lang === 'zh' ? 'en' : 'zh';
      applyLang();
    });

    // Showcase tabs
    document.querySelectorAll('.showcase-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        userInteracted = true;
        stopAutoRotate();
        activeShowcase = btn.getAttribute('data-showcase');
        if (activeShowcase !== 'search') {
          searchText = '';
          document.getElementById('et-mock-input').value = '';
        } else if (!searchText) {
          searchText = 'ywgl';
          document.getElementById('et-mock-input').value = 'ywgl';
        }
        renderShowcase();
      });
    });

    // Mock toolbar view switches
    document.querySelectorAll('[data-mock-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        userInteracted = true;
        stopAutoRotate();
        const v = btn.getAttribute('data-mock-view');
        activeShowcase = v === 'groups' ? 'sidebar' : v;
        renderShowcase();
      });
    });

    // Live search input
    document.getElementById('et-mock-input').addEventListener('input', (e) => {
      userInteracted = true;
      stopAutoRotate();
      searchText = e.target.value;
      renderShowcase();
    });

    // Fog slider
    const fogSlider = document.getElementById('fog-slider');
    fogSlider.addEventListener('input', (e) => {
      userInteracted = true;
      stopAutoRotate();
      fogVal = Number(e.target.value);
      document.getElementById('fog-readout').textContent = `${100 - fogVal}%`;
      renderShowcase();
    });

    // Shortcut platform toggle
    document.querySelectorAll('[data-sc-platform]').forEach((btn) => {
      btn.addEventListener('click', () => {
        scPlatform = btn.getAttribute('data-sc-platform');
        renderShortcuts();
      });
    });

    // Install method toggle
    document.querySelectorAll('[data-install-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-install-tab');
        document.querySelectorAll('[data-install-tab]').forEach((b) =>
          b.classList.toggle('active', b.getAttribute('data-install-tab') === mode)
        );
        document.getElementById('install-zip-panel').hidden = mode !== 'zip';
        document.getElementById('install-src-panel').hidden = mode !== 'src';
      });
    });

    // Copy build command
    const copyBtn = document.getElementById('copy-cmd-btn');
    copyBtn.addEventListener('click', () => {
      const cmd = 'git clone https://github.com/Cunninger/EasyTab.git\ncd EasyTab\nnpm install && npm run build';
      const done = () => {
        copyBtn.textContent = I18N[lang].copiedBtn;
        clearTimeout(copyResetTimer);
        copyResetTimer = setTimeout(() => {
          copyResetTimer = null;
          refreshCopyButton();
        }, 1800);
      };
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(cmd).then(done).catch(() => {});
      }
    });

    applyLang();
    startAutoRotate();
  });
})();
