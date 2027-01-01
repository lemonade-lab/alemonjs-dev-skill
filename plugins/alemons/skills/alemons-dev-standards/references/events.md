# 事件、消息与交互

## 事件范围

在事件处理器内获取 Hook。useEvent 返回当前上下文和 next，按需传 selects 缩小事件范围。核对 current 的事件名、平台、机器人、发送者、会话和目标字段。各适配器提供的字段可能不同。不要在模块顶层缓存事件、消息对象或下一步回调。

- 群消息与私聊消息分别核对 message.create 和 private.message.create。提及、引用、附件和纯文本应按事件结构处理。不要把空文本一律判为无效事件。
- 交互事件单独核对 interaction.create 和 private.interaction.create。适配器要求确认时，检查 InteractionId 并调用 useInteraction()[0].ack()，按返回结果处理。交互确认、操作完成和回复投递分别判断。
- 多条消息并发时，回复目标、提及对象和引用 ID 只从对应事件读取。后台任务使用明确的目标与可用的运行时接口。

## 消息构建与回执

使用 Format.create() 构建格式，useMessage()[0].send({ format }) 发送。需要引用时按适配器约定提供 replyId。等待发送完成，按类型声明检查各目标回执与 ResultCode。不要将 Promise 成功返回直接等同于全部目标投递成功。

图片使用 addImage。需要按钮时用 Format.createButtonGroup() 建组，按行添加按钮，再用 addButtonGroup 加入消息。核对按钮类型、事件处理入口与适配器的组合能力。必要时通过 useMedia()[0].capabilities() 查询。明确不支持时选择可用格式。只有明确在投递前拒绝时才考虑降级重发。超时或回执未知时避免重复投递。

## 多轮 Context

通过 createContext 定义步骤，用 configureContext({ contexts: { prompt } }) 注册到 responseContent 或需要的 middlewareContent 阶段。事件中调用定义上的步骤方法开启上下文。完整示例见 [运行时检查](../scripts/check-runtime.mjs)。

- events 只列出需要接管的事件。scope 由目标事件实际提供的字段组成。按需隔离平台、机器人、会话和用户，验证字段缺失时不会串用状态。
- 群聊和私聊的字段不一定相同。ALemonJS 2.2.3 的测试私聊缺少 SpaceId，把它列入私聊 scope 会报 Invalid context scope value。可分别声明两个名称唯一的 Context，共用步骤函数。群聊按 Platform、BotId、SpaceId、UserId 隔离；私聊按 Platform、BotId、UserId 隔离。先核对适配器提供的字段，缺少必要身份时停止，不要统一填空串。
- 多轮输入用显式状态记录当前步骤。校验失败时保留原步骤，取消时关闭，明确可放行的命令先 action.pass() 再返回。处理重新开始时验证 replace 是否丢弃旧状态。action.pass() 后测试记录的 context.claimed 可能仍为真，放行应通过实际后续处理器或回复判断。
- initialState 初始化每次会话的状态。明确 expiresIn、conflict 的 replace 或 reject、onError 的 close 或 keep。耗时操作处理 action.signal，异步返回后复查有效性。
- 无关消息调用 action.pass() 保留会话并放行。正常结束或取消时用 action.close()。测试替换、过期、卸载、跨用户输入和后续普通消息。
