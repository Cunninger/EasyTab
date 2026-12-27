<div align="center">

<img src="./public/icon/128.png" width="84" height="84" alt="EasyTab Logo" />

# EasyTab

**A macOS AltTab-style fast tab switcher for Chrome**<br/>
**Multi-view grouping · One-click domain auto-grouping · Keyboard-first controls**

[![Release](https://img.shields.io/github/v/release/Cunninger/EasyTab?style=flat-square&color=2584FF)](https://github.com/Cunninger/EasyTab/releases/latest)
[![CI](https://img.shields.io/github/actions/workflow/status/Cunninger/EasyTab/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/Cunninger/EasyTab/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](./LICENSE)
[![Manifest V3](https://img.shields.io/badge/Chrome-MV3-1E8E3E?style=flat-square)](https://developer.chrome.com/docs/extensions/mv3/)
[![WXT + Preact](https://img.shields.io/badge/Built%20with-WXT%20%2B%20Preact-673AB8?style=flat-square)](https://wxt.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat-square)](https://www.typescriptlang.org/)

[简体中文](./README.md) · **English**

[Website](https://easytab.codeme.asia) · [Install](#quick-install) · [Highlights](#highlights) · [Layouts](#four-configurable-group-layouts) · [Shortcuts](#default-shortcuts) · [Development](#local-development)

<br/>

<img src="./docs/hero-preview.svg" width="860" alt="EasyTab Frosted Glass Tab Switcher Preview" />

</div>

---

## Why EasyTab?

With 30+ tabs open across multiple Chrome windows, tab titles collapse into tiny favicons and Chrome's built-in search lacks clear grouping hierarchy and keyboard-driven Tab Groups management.

**EasyTab** brings the fast, focused feel of macOS **AltTab** into Chrome and pairs it with native `tabGroups` management. Press `⌥Q` on macOS (`Alt+Q` on Windows/Linux) to summon a frosted-glass overlay right in the center of your screen—filter, jump, close, or **auto-group tabs by domain** without touching your mouse.

---

## Highlights

- **AltTab-inspired frosted-glass list**
  Compact single-row layout, crisp blue selection ring, and right-aligned status badges (window index circles, group pills, `1–9` quick-jump numbers, audio / muted / pinned / discarded indicators). Isolated inside a Shadow DOM so host site CSS never leaks in.
- **4 real-time views + one-click domain auto-grouping**
  - **Recent (MRU)**: Ordered by most recently used tabs (persisted in `chrome.storage.session` across Service Worker sleep) with the previous tab pre-selected.
  - **Groups**: Mirrors Chrome native `tabGroups` (title, color, collapsed state) in real time.
  - **Windows**: Quickly locate and focus tabs across multiple windows.
  - **Domains**: Supports root domain (`eTLD+1`), **second-level subdomain** (strips `www.`, splits `docs.github.com` and `api.github.com` into separate groups, quick **`Root | Sub`** toggle in the toolbar), and full hostname granularities. **Non-destructive by default** — tabs stay untouched in Chrome's tab bar unless you opt in to **Modify Chrome native Tab Groups** in Settings (also includes a one-click **Ungroup all** button).
- **Multi-keyword + Chinese Pinyin search, one-click Dedup & Undo Close**
  - Supports **space-separated multi-keyword AND queries** across title, domain, URL, and group (e.g. `github easytab`), **offline Chinese full-pinyin & initials matching** (`ywgl` / `yunwei` highlights exact Hanzi matches), and live match highlighting.
  - **Smart duplicate tab cleanup**: when duplicate URLs exist (preserving SPA `#/route` views), a **`Dedup N`** pill appears in the toolbar (or press `⌥D`) to close redundant copies while keeping pinned/active/newest tabs—fully backed by **`⌘Z` / `Ctrl+Z` Undo** and **Recently Closed** tab search.
- **Dual trigger modes & zero-resident runtime injection**
  - Uses **`registration: 'runtime'` on-demand script injection** — **0 KB** injected into background tabs on page load, mounting only when you invoke `⌥Q` (automatically falls back to a popup on `chrome://` and Web Store pages), while syncing tab updates live while open.
  - Choose between **Toggle & Filter** or **Hold & Release (AltTab feel)**.
- **Live Peek preview (frameless translucent follow-tab overlay with instant toolbar toggle)**
  - Enabled by default and **instantly toggleable right from the switcher toolbar (`⌥V` or eye button)**: pressing `⌥Q` on normal webpages opens a **frameless, truly translucent follow-tab overlay** that pre-mounts onto the hovered tab right before switching—your panel stays anchored while the real webpage swaps behind it (automatically falls back to the docked popup window on `chrome://` pages).
  - Features **3 transparency presets (Clear / Sheer / Ultra)** and **3-Stage Progressive Clear on Dwell** (enabled by default): holds crisp for `300ms`, continuously melts blur down to `0px` over `1800ms` so the webpage behind gets progressively sharper the longer you look (configurable dwell delay, duration, and Gentle / Deep HD / Invisible depth), and snaps back in `120ms` on movement.
  - Also includes **Center / Left / Right / Remember bounds** positioning, **3 hover speeds (60 / 120 / 220ms)**, dynamic status bar with one-click **Restore**, and **Skip sleeping tabs**.
- **Full-tab Settings Workbench (Basic / Advanced progressive disclosure + Live Preview)**
  macOS-inspired settings UI structured with **Basic / Advanced collapsible sections**—clean and approachable on day one, with one-click access to power-user curves and native group rules—plus a **live interactive preview**, **6 accent colors**, **3 surface materials**, and JSON settings backup/restore.
- **Minimal permissions · 100% local · Bilingual**
  Uses only `tabs`, `tabGroups`, `storage`, and `scripting` with zero telemetry or remote calls. Full English & Simplified Chinese (`_locales`) support with `chrome.storage.sync` settings sync.

---

## Four Configurable Group Layouts

Click the **layout toggle icon** in the top-right bar of any grouped view (or choose one in Settings) to switch live:

| Layout | Style | Overlay Width | Best For |
| --- | --- | --- | --- |
| **Color Cards** *(default)* | Translucent cards with `3px` left accent bars & real site favicons | `580px` | Keeping classic vertical AltTab speed with sharp visual separation |
| **Sidebar** | Adjustable left group rail (`180–320px`, **hover-to-switch**) + right tab list | `840px` *(standard)* | 40+ tabs with long subdomains or many groups |
| **Grid** | 2-column Bento card wall with `3px` top accent bars | `840px` | Wide screens & seeing every group at once |
| **Top Pills** | Scrollable colored pill strip + cards below | `580px` | Fast one-click filtering by group |

> **Small touches:** Redundant domain pills are automatically hidden inside the matching domain group, and adjacent domain cards de-collide colors automatically.

---

## Quick Install

### Option 1: Download Release Archive (Recommended)

1. Download the latest `easytab-*-chrome.zip` from [GitHub Releases](https://github.com/Cunninger/EasyTab/releases/latest) and unzip it.
2. Open `chrome://extensions` and enable **Developer mode**.
3. Click **Load unpacked** and select the extracted folder.

### Option 2: Build from Source

```bash
git clone https://github.com/Cunninger/EasyTab.git
cd EasyTab
npm install
npm run build
```

Then load `.output/chrome-mv3` via **Load unpacked** in `chrome://extensions`.

---

## Default Shortcuts

> On **macOS**, `Alt` maps to **`Option (⌥)`** (`⌥Q` by default). Action shortcuts match physical key codes (`e.code`) so macOS Option glyphs (`∑/©/¡`) never break navigation.

| macOS | Windows / Linux | Action |
| --- | --- | --- |
| `⌥Q` | `Alt+Q` | Open switcher (or step through tabs) |
| `↑` / `↓` / `Tab` / `⇧Tab` | `↑` / `↓` / `Tab` / `Shift+Tab` | Move selection up / down |
| `←` / `→` | `←` / `→` | Switch view mode (when search isn't focused) |
| `1`–`9` (or `⌥1`–`9`) | `1`–`9` (or `Alt+1`–`9`) | Quick-jump to numbered tab |
| `Enter` | `Enter` | Activate tab and focus window |
| `Esc` | `Esc` | Cancel and close |
| `⌥D` | `Alt+D` | Close duplicate tabs (or auto-group domains when no duplicates) |
| `⌥V` | `Alt+V` | Toggle Live Peek on / off live inside the open panel |
| `⌥G` / `⌥⇧G` | `Alt+G` / `Alt+Shift+G` | Open native Tab Group menu / auto-group tabs by domain |
| `⌥W` (or `Delete`) | `Alt+W` (or `Delete`) | Close selected tab |
| `⌘Z` | `Ctrl+Z` | Undo recently closed tab(s) / group |
| `⌥M` | `Alt+M` | Mute / unmute tab |
| `⌥P` | `Alt+P` | Pin / unpin tab |

> OS-reserved shortcuts like `Cmd+Tab` / `Alt+Tab` cannot be captured by extensions. Rebind freely at `chrome://extensions/shortcuts`.

---

## Local Development

```bash
npm install        # Install dependencies
npm run dev        # Start dev server with HMR
npm test           # Run Vitest unit tests
npm run typecheck  # Run strict TypeScript check
npm run build      # Build production MV3 bundle (.output/chrome-mv3/)
npm run zip        # Package release ZIP (.output/)
```

### Tech Stack

- [WXT](https://wxt.dev/) (MV3 bundling & `createShadowRootUi` isolation)
- [Preact](https://preactjs.com/) (~3KB lightweight runtime)
- TypeScript (`strict` + `noUncheckedIndexedAccess`) & Tailwind CSS v3
- [tldts](https://github.com/remusao/tldts) (public suffix / eTLD+1 parsing)
- [Vitest](https://vitest.dev/)

---

## License

Released under the [MIT License](./LICENSE). Issues and PRs are welcome!
