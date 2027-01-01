# Console 应用面板

以下流程在 ALemonJS 2.2.3、Node 22 和本地 Chrome 验证。其他版本以已安装包、宿主界面和浏览器实际请求为准。只需要独立只读 HTTP 响应时用 --panel。需要从 Console 内进入、登录后读写时选 --console。

## 从打包到挂载

在空工作目录执行，SKILL_DIR 是含 SKILL.md 的目录。下面的重定向只用于刚生成的临时宿主。已有宿主请合并 apps 配置并保留其他插件。

```sh
node "$SKILL_DIR/scripts/init-project.mjs" plugin --console --name=alemonjs-example
node "$SKILL_DIR/scripts/init-project.mjs" host --consumer
(cd plugin && npm install && npm run typecheck && npm test && npm pack --ignore-scripts)
cd host
npm install ../plugin/alemonjs-example-0.1.0.tgz
printf 'apps:\n  alemonjs-example:\n    enabled: true\n    order: 10\n' > alemon.config.yaml
npm start -- --port 17117 --serverPort 17118
```

1. 检查安装包中有 lib/index.js、dist/index.html 及其引用的 JS 和 CSS。插件 package.json 中设置 `"alemonjs":{"web":{"root":"dist"}}` 和 `"files":["lib","dist"]`。root 相对包根目录，若构建到 web/dist，两处一起改。模板的 dist 专供前端构建，每次构建会清空。不要放入用户数据。
2. 从 register 返回 koaRouter 和 panelTitle。路由负责接口，web.root 声明前端入口。只有路由或标题时可能显示 web:false，应用面板没有入口。核对宿主实际安装版本、apps 键、启用状态与打包内容，改完重新打包安装并重启验收宿主。
3. 访问 http://127.0.0.1:17118/ 对应的 --serverPort。--port 在本次测试打开欢迎页。点击获取验证码，等待请求成功，用本次宿主终端生成的验证码登录。不要复制会话、硬编码口令或把验证码写入验收日志。
4. 从控制台点击「进入应用面板」，检查实际 iframe 的 src。示例为 /apps/alemonjs-example/。入口、资源和接口应在同一宿主下。开发服务器预览或直接访问自建 Koa 仅能验证其中一部分。

## 请求与权限

- [前端](../assets/starter/frontend/src/main.ts.tpl)使用 Vite 相对基址 `--base ./`。从入口用 `new URL('./api/settings', document.baseURI)` 请求，保留目录尾斜线。示例最终请求 /apps/alemonjs-example/api/settings，[后端](../assets/starter/src/console.ts.tpl)只声明 /api 前缀和 /settings 路由。不要重复拼接宿主前缀。使用前端历史路由时，固定入口基址并测试深层链接刷新。
- 复用同源会话，fetch 设置 credentials 为 same-origin。宿主保护页面和 API。实测登录后 ctx.state 仍可能为空。不能假设存在 ctx.state.user，或把成功登录当作细分权限证明。模板仅适用于宿主已允许访问者都能修改该项设置的场景。涉及更细权限时，在后端接入可信的身份和授权接口，无法确认就拒绝写入。不要信任前端传入的身份或角色。
- 写入仅接受指定方法和 JSON。宿主可能没有填充 ctx.request.body。在对应路由使用限长的 JSON 解析中间件，避免重复消费请求流。校验字段、长度和版本，返回必要字段。先检查请求 Origin 是否与可信服务地址一致，不能用可能回显请求头的 ctx.origin 自证同源。模板使用本地直连协议和主机。反向代理下按部署配置使用可信公开来源，限制 Host 和代理头，保留宿主要求的 CSRF 防护。
- 单进程按文件串行执行读取、版本比较和原子写入。多实例改用共享存储的条件更新。指令和面板共用服务或同一数据源，验证保存后指令确实读到新值。401 清除页面数据并提示重新登录，403 停止操作，409 重新读取，写入超时先查结果。处理乱序响应及页面恢复，避免显示旧身份的数据。

## 验收

宿主可能监听通配地址，请选择网络隔离的本地环境。在有 npm 网络访问和本机 Chrome 的 macOS 或 Linux 上运行 `node "$SKILL_DIR/scripts/check-console.mjs"`。脚本仅生成临时模板和新宿主，通过本次进程的验证码操作浏览器，退出后清理。它验证模板基线。交付目标插件时还要在其实际安装包上复测。

| 阶段 | 验证 |
|---|---|
| 未登录 | 新会话请求页面、读接口、写接口，分别验证拒绝。2.2.3 实测均为 401 |
| 已登录 | 从菜单进入，检查资源响应、首次读取、保存、刷新后读回。再测非法输入、过期版本和无权操作 |
| 退出 | 从管理员菜单退出管理，用同一浏览器会话重试页面与读写，并检查数据没有变化 |
| 交付 | 分开报告 HTTP 测试、真实宿主、各角色、离线事件和真实平台的结果。未接入的角色或平台明确标注 |

排查顺序为端口 → 安装包与 web.root → iframe 实际地址 → 资源相对路径 → 会话与来源 → JSON 解析 → 存储读回。参见[联合验证](integration.md)。
