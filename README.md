# 全屏空间

一个无需构建步骤的静态 PWA，支持添加到 iPhone 主屏幕、独立窗口启动、全屏 API 和离线缓存。

## 本地启动

```bash
mkdir -p .nginx
nginx -p "$PWD/" -c "$PWD/nginx.conf"
```

访问 <http://localhost:8080>。

停止服务：

```bash
nginx -p "$PWD/" -c "$PWD/nginx.conf" -s stop
```

## iPhone 使用方式

让 iPhone 与电脑处于同一局域网，使用 Safari 打开电脑的局域网地址，然后依次轻点“分享”与“添加到主屏幕”。从主屏幕图标启动后，页面会使用独立的沉浸式窗口。

Service Worker 等完整 PWA 能力只在 HTTPS 或 `localhost` 安全上下文中生效。局域网正式使用时建议为 Nginx 配置受信任的 HTTPS 证书。
