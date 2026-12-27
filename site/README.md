# EasyTab 推广官网（静态站点）

纯静态单页站点，无运行时依赖，支持直接部署到任意服务器（Docker / Nginx / Caddy / Cloudflare Pages / GitHub Pages）。

## 目录结构

```
site/
├── index.html          # 主页面（含中英双语切换与可交互产品演示）
├── styles.css          # 暖纸编辑风设计 Token 与响应式样式
├── app.js              # 交互演示、退雾滑块、拼音搜索、双语与 FAQ 逻辑
├── assets/             # 图标、展示壁纸与四境插画
├── Dockerfile          # Nginx Alpine 一键镜像
├── docker-compose.yml  # 默认映射 8088 端口
└── nginx.conf          # Gzip + 静态缓存配置
```

## 部署方式

### 1. Docker Compose（推荐）

```bash
cd site
docker compose up -d --build
```

访问 `http://你的服务器IP:8088`，外层可用 Nginx / Caddy 反代并配置 HTTPS 域名。

### 2. Nginx 静态托管

将 `site/` 下的 `index.html`、`styles.css`、`app.js`、`assets/` 复制到服务器目录（如 `/var/www/easytab`），参考 `nginx.conf` 配置即可。

### 3. 本地快速预览

```bash
cd site
python3 -m http.server 8088
```
