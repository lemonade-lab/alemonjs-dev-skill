---
name: alemonjs-dev-standards
description: 从空目录初始化、开发、构建、安装、维护、升级和审查 ALemonJS 插件及机器人工程。涵盖 defineChildren、Router DSL、事件与消息、Context、Expose、Console 管理面板挂载与登录鉴权、资源生命周期、TypeScript 构建、可选的 LvyJS 和 JSXP 集成、性能与离线测试。
---

# alemonjs通用开发和工程规范

只提供框架 API 与工程实现指导。需求、权限规则、数据含义和交互文案以用户要求及目标工程为准。示例中的路径、事件、参数与数值仅用于演示。

## 从零开始

空目录或没有项目上下文时先读 [从零创建](references/start.md)。确定用户要的是独立插件还是宿主，用 [生成器](scripts/init-project.mjs) 写入完整工程。已有项目直接进入下面的工作流程。不要依赖外部示例仓库。

1. 检查 Node.js、包管理器和目标目录。生成最小工程，按需追加 JSXP、只读 HTTP 路由或 Console 前后端。自行注册全部指令时追加 --no-commands。使用示例时将其替换为目标功能，保留对应的可执行测试。
2. 安装依赖，做类型检查、构建和离线分发。验证开发与构建入口能启动到就绪状态，结束本次临时进程。
3. 独立插件要在另一个宿主中安装最终包并调用。平台、发布及升级看 [宿主与交付](references/delivery.md)。缺少真实账号时完成离线部分并说明边界。

## 工作流程

1. 从实际启动入口确认宿主、插件、框架版本和适配器。核对包导出、安装版本和挂载路径。源码、构建目录和宿主加载的文件可能不同。
2. 沿目标功能追踪注册、分发、处理、外部调用和清理。先找已有封装。区分框架公开接口、目标工程自有代码和可选依赖。
3. 只读取本次任务涉及的章节。保持现有接口与工程约定，按需求选择目录、构建工具、存储和测试方式。不要为复用示例引入额外依赖。
4. 涉及跨入口状态时，先核对实例创建顺序、共享服务、身份来源、时间来源与卸载边界。
5. 在匹配的环境验证修改，说明运行版本、执行范围、失败与未验证项。将离线模拟、实际构建和线上投递分开报告。

| 当前任务 | 按需读取 |
|---|---|
| 查看 Hook、方法参数、返回值和公开导出 | [API 查询](references/api.md) |
| 安装、启动、消息和构建故障 | [故障定位](references/troubleshooting.md) |
| Console 管理面板、登录鉴权、前后端读写 | [真实宿主挂载与浏览器验收](references/console.md) |
| 多轮交互、后台任务、跨插件权限与面板协同 | [联合验证](references/integration.md) |
| 识别工程、依赖、注册入口 | [项目识别](references/projects.md) |
| 新建插件、模块边界、构建与打包 | [工程设计](references/engineering.md) |
| 注册指令、参数校验、事件放行 | [指令开发](references/commands.md) |
| 路由分组、延迟加载、测量开销 | [路由性能](references/router-performance.md) |
| Hook、Format、交互事件、多轮 Context | [事件与消息](references/events.md) |
| 项目使用 JSXP 或明确要求接入 | [JSXP 集成](references/jsxp.md) |
| 生命周期、Expose、HTTP 和面板 | [运行时](references/runtime.md) |
| 配置、状态隔离、并发和定时任务 | [状态与任务](references/state.md) |
| 测试、排障、版本升级 | [验证方法](references/testing.md) |

只有用户明确要求解释非主流写法、迁移旧接口，或已确认目标工程必须兼容历史实现时才打开 references/legacy.md。默认跳过。
