# RustDesk Console Site

[官网建设方案与验收清单](https://github.com/databk/rustdesk-console-site/issues/1)

默认发布中文和英文的首页、功能页。根路径按语言偏好跳转。文档、下载、部署向导和 MCP 等路由保留在 src/extended，默认不注册。

构建时可将 PUBLIC_DEMO_URL 设置为 Web 项目 dist-demo 的独立 HTTPS 根地址（不含查询参数或片段）。官网按当前语言在新标签页打开模拟环境。留空时展示产品截图导览。Docker Compose 支持同名构建参数，更改后需重新构建。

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

## 扩展构建（未发布）

设置环境变量 FULL_SITE=1 后运行 pnpm build 注册额外路由。首页与功能页保持首发导航。此模式使用 node tests/extended-smoke.mjs 和 node tests/extended-browser.mjs 单独验证。

### 文档接口

- /llms.txt 和 /llms-full.txt 提供索引及全文。
- /zh/docs.md 和 /en/docs/deploy.md 是独立 Markdown 路径示例。HTML 地址尚未按 Accept 请求头切换格式。
- /api/mcp 提供 list_pages、get_page、search 三个只读工具。查询时可指定 zh 或 en。
- /api/search 是浏览器搜索的静态索引。

当前测试覆盖路由、文档检索、MCP、主题、截图切换、导航及窄屏布局。产品安装教程尚需在独立环境进行端到端部署验证。

## 发布数据与部署验证

运行 `pnpm sync:releases` 通过已登录的 GitHub CLI 读取两个项目的稳定发行版、标签提交及清单。只在全部读取成功后写入 src/data/releases.json。核对差异后提交快照。普通离线构建使用已提交的快照。若协议或版本范围不兼容，向导禁用配置生成。

设置 TEST_COMPOSE=1 后运行 `node tests/extended-browser.mjs` 会检查实际下载的两套配置。需要 Docker Compose，测试只解析配置。

构建时设置 SITE_URL 为正式站点 HTTPS 根地址，生成 canonical、hreflang 和站点地图。未设置时 robots.txt 禁止抓取预览站。

src/data/console-compose.yml 来自 rustdesk-console 的 docs/readme-redesign。同步模板后需重新验证端口映射、镜像标签与可选服务。不要将生成的 console.env 提交到仓库。

使用 `pnpm build:release` 在构建前自动刷新版本，联网失败时保留并检查上次快照。设定 TEST_DEPLOY=1 可在运行浏览器测试时启动隔离的 SQLite 容器，需预先拉取快照中对应的两个 Docker Hub 镜像。测试使用临时数据卷和随机回环端口，退出时清理。
