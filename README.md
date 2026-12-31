# RustDesk Console Site

[官网建设方案与验收清单](https://github.com/databk/rustdesk-console-site/issues/1)

本仓库包含 Astro、React 和 Fumadocs 双语站点。官网与文档在构建时预渲染，根路径语言选择与文档 MCP 接口由 Node 运行。当前产品预览使用控制台截图。

## 本地开发

使用 Node.js 24 和 pnpm 11.25.0，在项目根目录运行以下命令。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

英文文档在 content/docs/*.mdx，中文译本使用 .zh.mdx 后缀。两种语言分别使用 /en/docs/ 和 /zh/docs/。图片与品牌素材来自 rustdesk-console 的 docs/readme-redesign 分支。

## 验证生产构建

```sh
pnpm check
pnpm build
pnpm test
pnpm test:browser
```

浏览器测试默认使用 Microsoft Edge。可用 BROWSER_CHANNEL 指定本机已安装的浏览器通道。测试会启动临时 Node 服务，也可设置 TEST_URL 指向已运行的站点。

## Docker 本地预览

```sh
docker compose up -d --build
docker compose down
```

第一条命令启动 [本地站点](http://127.0.0.1:4492/)，第二条命令停止。容器只绑定本机回环地址，上线前需配置域名、HTTPS 和反向代理。

## 文档接口

- /llms.txt 和 /llms-full.txt 提供索引及全文。
- /zh/docs.md 和 /en/docs/deploy.md 是独立 Markdown 路径示例。HTML 地址尚未按 Accept 请求头切换格式。
- /api/mcp 提供 list_pages、get_page、search 三个只读工具。查询时可指定 zh 或 en。
- /api/search 是浏览器搜索的静态索引。

当前测试覆盖路由、文档检索、MCP、主题、截图切换、导航及窄屏布局。产品安装教程尚需在独立环境进行端到端部署验证。
