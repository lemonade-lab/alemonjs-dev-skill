# 从离线工程到宿主和适配器

## 安装独立插件

在插件根目录验证，再打包。以下命令针对本技能的默认插件模板。使用实际生成的文件名。

```sh
npm run typecheck
npm test
npm pack --dry-run --ignore-scripts
npm pack --ignore-scripts
```

带 [Console 面板](console.md) 时检查 web.root 下的 index.html 及引用资源确实进入安装包。清单应包含 package.json、lib/index.js 和所有按需加载的文件。检查没有本地配置、凭据和运行数据。将生成的 tgz 安装到另一个兼容宿主的根目录，例如 npm install /absolute/path/alemonjs-example-0.1.0.tgz。检查 npm ls alemonjs，确认宿主与插件共用兼容实例。将以下条目合并到宿主 alemon.config.yaml 的 apps，保留其他条目。

```yaml
apps:
  alemonjs-example:
    enabled: true
    order: 10
```

还没有独立宿主时，在插件的同级目录生成纯宿主。以下命令从插件根目录执行，替换 tgz 实际文件名。

```sh
node "$SKILL_DIR/scripts/init-project.mjs" ../test-host --consumer --name=test-host
TARBALL="$PWD/alemonjs-example-0.1.0.tgz"
cd ../test-host
npm install "$TARBALL"
npm ls alemonjs
```

把上面的 apps 条目写入此宿主的 alemon.config.yaml。使用 npm start -- --port 17117，核对插件自己的 ready 日志后停止。纯宿主没有 main 和自带指令，避免把宿主响应误当作已安装插件。要验证实际功能，在宿主目录内通过包名导入插件并调用 createTestApp 的 mount 和 dispatch。不要从原项目相对路径导入 lib。更新同版本 tgz 时检查实际安装文件，必要时改用新的空宿主，避免复用旧产物。

按实际 package.json 的 name 注册。按宿主方式重新加载，核对插件就绪日志和唯一命令。模板宿主和模板插件都带 /ping 等同名示例，安装前应移除重复路由或分配不同命令。用插件独有的命令证明目标包已经加载。重载后重复验证，不应出现重复响应。

## 接入平台

先查用户实际平台、接入模式和已装适配器的公开文档与配置类型。按需安装匹配的适配器。平台未指定时保留离线可运行版本，避免自行绑定账号。配置存放在宿主，勿把应用密钥写入插件、测试、日志或可提交文件。

以框架的 @alemonjs/qq-bot WebSocket 模式为可选示例。在生成的宿主目录执行 npm install @alemonjs/qq-bot，确认版本兼容。在本地 alemon.config.yaml 中合并以下字段，使用实际凭据并保持字符串类型。

```yaml
qq-bot:
  app_id: 'YOUR_APP_ID'
  secret: 'YOUR_APP_SECRET'
```

使用宿主启动脚本 npm start -- --login qq-bot。未配置有效凭据时不要启动真实连接。适配器中的 port、route 或 ws 会改变连接模式，与宿主开发端口分开检查。其他平台按各自适配器的配置和启动参数执行。

按顺序确认进程启动、插件就绪、适配器连接、事件到达、路由命中、发送回执。只有在获得相应授权时才执行真实登录或外部投递。无法使用真实平台时，报告已通过的离线检查和缺失的验证条件。

## 发布与升级

生成模板默认 private，适合本地打包和安装。需要正式发布时先确认包名、版本、许可证、目标仓库或 registry、访问级别及发布权限。沿用目标项目的发布流程，先在隔离宿主验收最终包。只有明确要求发布时才调整 private 和执行发布命令，保持原标签策略。不要把本地 npm pack 当作发布成功。

升级前保存可回退的包和配置，检查 peer 依赖、路由、数据格式和资源清理。先在独立目录安装候选包并回放既有用例，再切换目标实例。若变更涉及持久化，先验证数据回退方案。
