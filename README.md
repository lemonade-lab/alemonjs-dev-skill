# alemonjs通用开发和工程规范

面向 ALemonJS 插件和机器人工程的 [Agent Skills](https://agentskills.io/specification) 技能。覆盖从空目录建项目、路由与消息、JSXP、后台任务、Expose 到 Console 前后端和安装验收。

## 安装通用技能

技能标识为 `alemonjs-dev-standards`。从仓库根目录运行以下命令，按提示选择目标工具和安装范围。

```sh
npx skills add . --skill alemonjs-dev-standards
```

也可在目标工程目录将上面命令中的 `.` 换成本仓库的绝对路径。手动安装时，将 [alemonjs-dev-standards](skills/alemonjs-dev-standards/SKILL.md) 所在的整个目录复制到工具支持的技能目录。保留以下结构，生成器需要 assets 中的模板。

```text
alemonjs-dev-standards/
├── SKILL.md
├── references/
├── scripts/
└── assets/
```

重新加载技能后，可以直接提出需求，例如「用 ALemonJS 开发一个带 Console 管理面板的插件，打包安装到独立宿主，验证登录和保存」。运行脚本需要 Node.js，阅读技能无需安装 Codex。

## 可选的 Codex 插件安装

使用 Codex 插件市场时，在仓库根目录执行以下命令。已添加本地市场时跳过第一行，保留市场指向的仓库路径。同一工具选择一种安装方式即可。

```sh
codex plugin marketplace add "$PWD"
codex plugin add alemonjs@lemonade-lab
```

从 2.6.0 升级时，插件名和技能标识均已变更。安装后用 `codex plugin list -m lemonade-lab` 核对新插件，再移除旧注册，避免重复加载。手动安装时同步更新目录名和显式引用。两种安装方式共用同一份技能。

## 从空目录创建工程

在安装有 Node.js 22.15+ 的 22.x 环境中，从本仓库根目录运行。目标目录可自行指定，必须不存在或为空。

```sh
SKILL_DIR="$PWD/skills/alemonjs-dev-standards"
node "$SKILL_DIR/scripts/init-project.mjs" ../example --host --name=example-host
cd ../example
npm install
npm run typecheck
npm test
npm start -- --port 17117
```

去掉 --host 创建独立插件。自建全部指令或迁移时可追加 --no-commands，保留空路由和挂载测试。只想验收安装包时使用 --consumer 生成不带示例命令的宿主。若安装出现 ETARGET，按模板选项中的说明核对仓库版本。按需追加 --jsxp 或只读 HTTP 示例 --panel。独立插件可用 --console 生成[完整管理面板](skills/alemonjs-dev-standards/references/console.md)。详见[模板选项](skills/alemonjs-dev-standards/references/start.md)和[打包与接入](skills/alemonjs-dev-standards/references/delivery.md)。生成器不覆盖已有文件。

## 使用

按任务从技能入口选择章节。先核对目标工程版本、模块和注册方式，再处理路由、事件、生命周期、跨插件调用或构建。LvyJS、JSXP、HTTP 面板和持久化按项目需要使用。历史接口单独收录，默认不加载。

## 验证

在本仓库运行 `node scripts/validate.mjs` 检查通用技能结构、名称、链接和脚本语法。追加 `--codex` 可同时核对插件市场与技能路径。将 SKILL_DIR 设为技能根目录的绝对路径后，在目标包目录运行所需工具。

```sh
node "$SKILL_DIR/scripts/inspect-project.mjs" .
node "$SKILL_DIR/scripts/api.mjs" useMessage send
node "$SKILL_DIR/scripts/check-runtime.mjs"
node "$SKILL_DIR/scripts/check-lifecycle.mjs"
node "$SKILL_DIR/scripts/bench-router.mjs"
```

在隔离的本机环境运行 `node "$SKILL_DIR/scripts/check-console.mjs"` 可用 Chrome 复测临时宿主的登录、面板挂载、读写、刷新和退出。

在本仓库运行 node scripts/verify-starter.mjs 进行联网集成测试。它在独立临时目录生成项目、安装依赖、编译、测试、打包，并在新宿主通过插件包分发消息。测试成功后自动清理，失败时保留临时目录供诊断。

盘点脚本只读包清单与源码，加 --workspace 可扫描直接子项目。运行时脚本、[多轮交互与生命周期联合检查](skills/alemonjs-dev-standards/references/integration.md)和匹配基准使用本地 ALemonJS，均不加载目标插件。
