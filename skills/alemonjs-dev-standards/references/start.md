# 空目录到首个可运行工程

从本技能 SKILL.md 所在目录确定 SKILL_DIR 的绝对路径。不要假设固定安装路径。先检查用户指定目录；已有 package.json、源码或配置时进入[项目识别](projects.md)。新建项目优先用下方生成器，避免依赖任何现成业务插件。

## 选择形态

| 需求 | 生成器选项 | 结果 |
|---|---|---|
| 独立开发并安装到宿主 | 默认 | 框架为 peer 依赖并在本地安装开发版本 |
| 自己运行机器人 | --host | 框架为运行依赖，含开发和构建启动入口 |
| 只加载外部安装包的验收宿主 | --consumer | 只有启动入口和配置，无示例指令，无构建步骤。不能与其他形态组合。 |
| 自建命令或迁移已有功能 | 追加 --no-commands | 空路由与挂载测试，无 ping、echo、count、card 注册。可叠加 --jsxp 生成空预览配置 |
| 需要图片和按钮 | 追加 --jsxp | TSX 组件、渲染处理器、预览配置和测试 |
| 需要 Console 前后端 | 独立插件追加 --console | [应用面板](console.md)、相对资源、JSON 读写与版本冲突测试 |
| 只需只读 HTTP 页面 | 追加 --panel | Koa 路由、HTML 响应、挂载和放行测试 |

--panel 和 --console 二选一，均可搭配 --jsxp。--console 请按[独立宿主流程](console.md)打包安装。未明确要求平台或可选功能时，先完成基础离线工程。使用 --name=alemonjs-example 指定包名，替换为目标的唯一名称。生成器仅接受小写字母开头、由小写字母数字及连字符组成的非作用域包名。脚本拒绝非空目录，逐文件排他写入，不自动联网。

在联网安装前，先运行 npm view alemonjs@2.2.3 version。遇到 ETARGET 或 404 时检查报错中的包名和确切版本。若当前镜像缺少该版本，可用下面的命令核对官方源。在项目允许使用官方源时，用第二行替换下方的 npm install。宿主安装本地 tgz 时也要检查其传递依赖。不要为一次安装修改全局源或随意降级依赖。

```sh
npm view alemonjs@2.2.3 version --registry=https://registry.npmjs.org
npm install --registry=https://registry.npmjs.org
```

## 接入自己的路由

用 `node "$SKILL_DIR/scripts/init-project.mjs" ./plugin --no-commands --jsxp --name=alemonjs-example` 从空路由开始。入口仍用 register 返回 responseRouter。按需添加处理器、JSXP 页面和有实际断言的分发测试。初始测试只验证挂载与无关输入不产生回复，不能作为功能验收。--consumer 只用于安装外部包，不能同时指定 --no-commands。

已经使用普通模板时，在同一次修改中同步处理入口动态导入、示例源码、JSXP 配置和示例测试。删除文件后检查构建目录有无残留模块，再用 npm pack --dry-run --ignore-scripts 核对最终文件。

## 最短可运行路径

使用 Node.js 22.15 以上的 22.x 环境和 npm。先检查 node -v、npm -v、npm config get registry。示例固定 ALemonJS 2.2.3、LvyJS 0.4.0 和 TypeScript 5.9.3。已有工程继续使用原包管理器和锁文件。

```sh
node "$SKILL_DIR/scripts/init-project.mjs" ./example --host --name=example-host
cd example
npm install
npm run typecheck
npm test
npm start -- --port 17117
```

npm test 先执行 lvy build，再对 lib 运行测试。预期至少一个通过，覆盖未命中、前缀、/ping、私聊 /echo hello、/count 权限和并发写入。启动后查找包名对应的 ready 日志，再用 Ctrl+C 停止。CBP 监听端口不等于平台登录成功。端口冲突时选另一个可用端口。

开发时改用 npm run dev -- --port 17117，app.ts 经 LvyJS 执行 start('src/index.ts')。生产入口 index.js 调用 start()，按 package.json 的 main 加载 lib/index.js。源码更新后重新执行 npm run build。不要对同一端口同时运行两个入口。

## 从示例扩展

- src/index.ts 装配路由和按需导入。修改指令时同时修改 test/plugin.test.mjs 的输入和预期。src/echo.ts 展示 route.param 读取已校验参数。
- src/state.ts 在写入前检查框架事件的 IsMaster。alemon.config.yaml 中 master_id 是平台用户 ID 字符串列表，不配置时默认拒绝。只为确认的主体配置权限。示例按包名保存单进程计数，使用 withFileQueue 串行读改写，writeAtomicFile 落盘。可用 ALEMON_EXAMPLE_DATA 指定数据根目录。测试使用独立临时目录，不依赖真实账号。
- --jsxp 提供 /card 和 /preview 预览路由。执行 npm run view 查看本地预览服务的实际地址。测试要求渲染器可用，校验图片与按钮节点同发，并把按钮实际载荷作为新消息分发。渲染失败会返回文本，测试仍应失败以暴露缺失的图片能力。
- --panel 注册相对路径 /api/status，返回只读 HTML。按宿主分配的挂载前缀访问。测试在 127.0.0.1 的临时端口挂载 register 返回的路由，覆盖拒绝、读取、非 GET 请求和无关路径。鉴权桩只在测试中有效，宿主的鉴权和页面入口仍需单独验证。面板示例沿用该框架版本所声明的 koa-router 类型。
- 交付前按需求移除示例命令、示例权限与计数文件写入，替换相应测试。保留生成的锁文件。alemon.config.yaml 默认忽略提交，分发时提供脱敏配置样例。

## 官方脚手架路径

用户指定官方模板时，在不存在同名目标的父目录运行 npm create alemonjs@latest --yes。检查生成的 alemonjs/package.json 后进入目录，按实际模板使用 Yarn Classic 安装并执行已有脚本。仅需运行宿主时可用 npm create alemonjs@latest --yes -- --bot，检查 alemonb 目录的脚本。不要把本技能生成器的 npm 脚本套到其他模板。
