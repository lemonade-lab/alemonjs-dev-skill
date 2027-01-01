# 按目标版本查询 API

JSXP 项目还可以运行 `node "$SKILL_DIR/scripts/api.mjs" --from=jsxp RenderOptions` 查看当前版本可用选项。用 `--from=jsxp renderComponentIsHtmlToBuffer` 核对渲染调用。

优先从项目安装包根导出定位能力。下表按 ALemonJS 2.2.3 的用途分类；平台支持范围、重载和参数以当前项目为准。

| 任务 | 优先查询 |
|---|---|
| 应用、挂载与生命周期 | start、defineChildren、trackResource、loadAppPackage、unloadAppPackage、reloadAppPackage |
| 路由、事件、开关 | Router、useEvent、useRoute、useState |
| 回复、引用、主动发送、媒体 | Format、useMessage、useSend、useSends、useMedia、useMention、useReaction |
| 交互和命令入口 | useInteraction、useMenu、usePanel |
| 会话、订阅与观察 | createContext、configureContext、useConversation、useSubscribe、useObserver、useHistory |
| 身份与成员 | useMe、useUser、useUserHashKey、useMember、useRole、usePermission、useRequest |
| 群与频道 | useGuild、useGuildDirectory、useChannel、useChannelSettings、useAnnounce |
| 平台内容 | useSchedule、useForum、useAudio、useSocial |
| 连接与运行状态 | useClient、useConnection、useRuntimeStatus、useHeartbeat |
| 运行时任务和插件通信 | setCron、setInterval、setTimeout、Expose |

## 查询步骤

目标包需已安装 TypeScript 和 ALemonJS。将 SKILL_DIR 指向技能目录，在目标包根目录执行

```sh
node "$SKILL_DIR/scripts/api.mjs"
node "$SKILL_DIR/scripts/api.mjs" --all
node "$SKILL_DIR/scripts/api.mjs" --types
node "$SKILL_DIR/scripts/api.mjs" ContextAction
node "$SKILL_DIR/scripts/api.mjs" ActionContext Target
node "$SKILL_DIR/scripts/api.mjs" MediaSendResult code
node "$SKILL_DIR/scripts/api.mjs" Expose call
node "$SKILL_DIR/scripts/api.mjs" ExposeCallResult
node "$SKILL_DIR/scripts/api.mjs" --from=alemonjs/testing TestAppOptions
node "$SKILL_DIR/scripts/api.mjs" useMessage
node "$SKILL_DIR/scripts/api.mjs" useMessage send
node "$SKILL_DIR/scripts/api.mjs" Router group
node "$SKILL_DIR/scripts/api.mjs" Format createButtonGroup addButton
node "$SKILL_DIR/scripts/api.mjs" --from=alemonjs/testing createTestApp events privateMessage
node "$SKILL_DIR/scripts/api.mjs" --from=alemonjs/testing createTestApp dispatch
node "$SKILL_DIR/scripts/api.mjs" --from=alemonjs/file-storage withFileQueue
```

工具读取 TypeScript 声明，默认列出 use 开头的值导出。--all 列出全部值导出，--types 列出类型导出。对纯类型可直接查结构或指定字段。--full 展开被截断的长签名。查类方法时区分类静态成员与实例方法，Expose call 与 Expose create call 均应指向协议调用，不能误读为 Function.call。传一个符号查看签名和成员，后续名称依次查询成员或方法的返回值。例如 Format 的 createButtonGroup 返回按钮组，addButton 属于该返回值。多个重载时沿第一条签名继续查询。泛型没有具体事件类型时可能显示 any，仍需在处理器中缩小事件范围并类型检查。对于返回元组的 Hook 主要展示首个元素；重载、大型类型和泛型继续查输出所示的声明入口。类成员列表按声明可见性筛选，内部实现仍以文档明确支持的 API 为准。工具采用 ESM bundler 解析，特殊工程需用本项目的类型检查复核。

- 先确认 Hook 接收的是事件、动作上下文或其他参数。检查返回的是元组、对象、函数还是异步结果。只有在对应的运行阶段调用。
- 例如 useMessage()[0].send 接受含 format 的消息参数，结果可能包含多个目标回执。useInteraction()[0].ack 用于交互确认。useSchedule 属于平台日程能力，后台任务调度使用 setCron 等框架导出。
- 通过 --from 指定公开子路径，缺省只查主包。文件写入看 alemonjs/file-storage，离线环境看 alemonjs/testing。遇到缺失符号先核对包版本、入口和导出条件，再选择目标工程可用的实现。
