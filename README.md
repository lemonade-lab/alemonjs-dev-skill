# alemonjs通用开发和工程规范

一个 Codex 插件，一个技能入口 `$alemons-dev-standards`。用于 ALemonJS 插件的设计、实现、验证和升级。

## 安装

在仓库根目录运行

```sh
codex plugin marketplace add "$PWD"
codex plugin add alemons@lemonade-lab
```

已配置本地市场时跳过第一步。保留市场指向的仓库路径。仅支持 SKILL.md 的工具可使用 [技能目录](plugins/alemons/skills/alemons-dev-standards/SKILL.md)，保留 references 与 scripts 的相对位置。

## 从空目录创建工程

在安装有 Node.js 22.15+ 的 22.x 环境中，从本仓库根目录运行。目标目录可自行指定，必须不存在或为空。

```sh
SKILL_DIR="$PWD/plugins/alemons/skills/alemons-dev-standards"
node "$SKILL_DIR/scripts/init-project.mjs" ../example --host --name=example-host
cd ../example
npm install
npm run typecheck
npm test
npm start -- --port 17117
```

去掉 --host 创建独立插件。只想验收安装包时使用 --consumer 生成不带示例命令的宿主。若安装出现 ETARGET，按模板选项中的说明核对仓库版本。按需追加 --jsxp 或只读 HTTP 示例 --panel。独立插件可用 --console 生成[完整管理面板](plugins/alemons/skills/alemons-dev-standards/references/console.md)。详见[模板选项](plugins/alemons/skills/alemons-dev-standards/references/start.md)和[打包与接入](plugins/alemons/skills/alemons-dev-standards/references/delivery.md)。生成器不覆盖已有文件。

## 使用

按任务从技能入口选择章节。先核对目标工程版本、模块和注册方式，再处理路由、事件、生命周期、跨插件调用或构建。LvyJS、JSXP、HTTP 面板和持久化按项目需要使用。历史接口单独收录，默认不加载。

## 验证

在本仓库运行 `node scripts/validate.mjs` 检查结构、名称、链接和脚本语法。将 SKILL_DIR 设为技能根目录的绝对路径后，在目标包目录运行所需工具。

```sh
node "$SKILL_DIR/scripts/inspect-project.mjs" .
node "$SKILL_DIR/scripts/api.mjs" useMessage send
node "$SKILL_DIR/scripts/check-runtime.mjs"
node "$SKILL_DIR/scripts/check-lifecycle.mjs"
node "$SKILL_DIR/scripts/bench-router.mjs"
```

在隔离的本机环境运行 `node "$SKILL_DIR/scripts/check-console.mjs"` 可用 Chrome 复测临时宿主的登录、面板挂载、读写、刷新和退出。

在本仓库运行 node scripts/verify-starter.mjs 进行联网集成测试。它在独立临时目录生成项目、安装依赖、编译、测试、打包，并在新宿主通过插件包分发消息。测试成功后自动清理，失败时保留临时目录供诊断。

盘点脚本只读包清单与源码，加 --workspace 可扫描直接子项目。运行时脚本、[多轮交互与生命周期联合检查](plugins/alemons/skills/alemons-dev-standards/references/integration.md)和匹配基准使用本地 ALemonJS，均不加载目标插件。
