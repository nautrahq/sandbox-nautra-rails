# Rails on Nautra

[English](README.md) | [日本語](README.ja.md) | 中文

**在线体验：https://o6lvl4.github.io/sandbox-nautra-rails/**（请在电脑上用新版 Chrome 或 Edge 打开）

在 `ruby:3.4-alpine` 上运行 Rails 8.1、Puma 和 SQLite 的演讲列表应用。无需为 WebAssembly 重新构建，直接以 Linux 镜像的形式在浏览器标签页中运行，也没有服务器。

可以：添加、编辑和删除演讲。数据只保存在标签页中，刷新后恢复初始状态。

## 工作原理

1. 页面以静态文件的形式下载 arm64 Linux 镜像
2. Web Worker 中的 [Nautra](https://github.com/nautrahq/nautra) 启动镜像，并在运行时把 arm64 指令转换为 WebAssembly
3. Service Worker 接收 `/sandbox-nautra-rails/app/` 下的所有请求，通过 HTTP 转交给镜像内的服务器

需要 WebAssembly 的 JSPI 功能。

## 在本地运行

需要 Node.js 24.19 或更高版本，以及 Docker。

```sh
npm install
npm run image   # 构建 Linux 镜像并放入 public/image/
npm run build
npm run preview -- --port 4173
npm test        # 在另一个终端中：在浏览器里操作一遍
```

## 目录结构

- `image/app/`、`image/template.rb`：在 `rails new` 生成的应用上添加的内容
- `image/Dockerfile`：要运行的镜像
- `engine/`：浏览器版 Nautra 0.9.1（Apache-2.0），改动见 `engine/README.md`
- `web/`、`public/sw.js`：应用外围的页面，以及请求的转交
- `site.config.js`、`page.json`：该页面显示的内容

各标志归各自项目所有，仅用于说明所使用的软件。Nautra 标志是 Aid-On 的商标。这不是 Rails 的官方项目。
