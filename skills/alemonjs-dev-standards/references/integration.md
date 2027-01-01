# 多入口与生命周期联合验证

适用于同一插件同时包含聊天交互、后台任务、Expose 或 HTTP 的场景。按项目选择需要的部分。先确认运行版本。以下行为用 ALemonJS 2.2.3 验证。

## 先定义跨入口的不变量

- 一个插件实例只持有一份服务状态，路由、调度、Expose、面板访问同一个实例。启动时先创建服务再启动任务，不依赖 register 已经执行。卸载时先阻止领取新工作，再等待在途操作结算，最后关闭存储。
- 事件身份、插件调用身份和面板登录身份分别核对。把权限判断与操作目标绑定，不能只靠按钮可见性。对允许的状态变化在服务层再次检查，防止旧页面覆盖新状态。
- 同一个动作通过不同入口触发时，必须有明确的并发和幂等策略。测试从一个入口创建、另一个入口修改、第三个入口读取，用相同标识核对变化。

## 多轮会话与调度

在目标包目录运行 node "$SKILL_DIR/scripts/check-lifecycle.mjs"。可查看[完整可执行示例](../scripts/check-lifecycle.mjs)。它挂载独立样例，不启动实际平台，也不为项目提供持久化。

1. 分别创建群聊和私聊 Context，复用处理逻辑。每次 initialState 返回独立对象。通过会话中的步骤字段决定下一条输入的含义。取消、替换、超时、无关命令和再次确认分别测试。
2. 用不同用户、群和私聊交错输入；检查同一用户跨平台、跨机器人的行为。确认或执行慢操作时防止重复提交，处理 signal 中止。已经提交的写入应按实际结果核对。
3. 从 alemonjs 显式导入 setInterval 和 clearInterval 并取别名，保留任务 ID。在 onDispose 中停止新调度。异步回调要返回实际 Promise，避免测试时钟提前结束。重入、异常与超时的行为由任务本身控制。
4. 在测试中创建 createTestApp({ clock: { now: 1700000000000 } })，将 app.clock.now 函数注入服务，使用 await app.clock.advance(ms) 推进。使用该次返回值的 actions 和 messages 断言发送目标与次数。不要混用系统时间和测试时间。卸载后继续推进，确认旧任务没有执行。重挂后每个周期应只有一次执行。
5. 单独测试在途卸载。通过可控 Promise 让外部发送停在完成之前，再触发服务结束，释放外部结果并核对落盘状态。若框架测试实例禁止并发操作，直接对生命周期或服务函数制造竞态，再另测正常 unmount 和 mount。停止接单的标志不能阻断已领取任务的最终写回。

### 无当前聊天事件时发送

从已校验的事件保留最小目标信息。下例处理具有 Target 的事件，其他适配器先核对公开类型和实际目标。不要长期保存整个事件、回调或过期的回复 ID。

```ts
import { Format, ResultCode, useMessage, type ActionContext } from 'alemonjs'

export async function deliver(destination: ActionContext, text: string) {
  const { Platform, BotId, Target } = destination
  if (!Platform || !BotId || !Target?.targetId || (Target.BotId && Target.BotId !== BotId)) {
    throw new Error('Invalid delivery target')
  }
  const [message] = useMessage({ Platform, BotId, Target })
  const results = await message.send({ target: Target, format: Format.create().addText(text) })
  return results.length > 0 && results.every(result => result.code === ResultCode.Ok)
}
```

注意上下文是大写 Target，发送参数是小写 target。测试中校验 scope、targetId、BotId 与动作名称 message.send。没有显式目标时，测试传输层仍可能返回成功。返回 false 只代表未确认全部成功，不应据此重复发送。对于未知投递结果，保留核对依据。进程内互斥和文件写入本身无法保证外部投递恰好一次。

## Expose 真实调用路径

先挂载提供方，再用不同名称挂载独立调用插件。测试时用 app.invoke(event, callback, callerName) 建立对应上下文。不要在输入中自行填 callerApp 作为授权证据。对照[运行时契约](runtime.md)和联合示例。

- 服务端按 context.callerApp 判断允许范围，输入和输出都声明 schema，分别声明 read 或 write。只读调用者尝试写入后，重新查询确认状态没有变化。
- 对 client.call 的结果先判断 ok。成功再读取 data，并按协议验证实际结构。失败检查 error.code 与 error.outcome，区分 not_started 和 unknown。未知结果先查询再决定是否重试。
- 至少覆盖未授权、只读、可写、非法参数、已卸载的提供者和重载之后的调用。检查实际服务调用次数，避免只断言返回文案。

## 管理面板的三层检查

1. **插件 HTTP 路由**。createTestApp.mount 在实测中没有把 koaRouter 加入宿主 HTTP 路由表。使用注册逻辑实际返回的路由，通过本地 Koa 监听 127.0.0.1 临时端口。测试浏览器或 fetch 请求，结束后关闭监听。需要共享状态时在装配点传出同一实例的路由，避免为测试重复执行有副作用的注册。模板的 [HTTP 测试](../assets/starter/test/panel.test.mjs.tpl) 提供只读基础示例。
2. **页面交互**。验证未登录、只读、可管理、无效输入和状态冲突。修改操作使用明确写方法，服务端验证身份与权限。页面按挂载路径构建请求地址，动态文本使用 textContent。切换身份、清空凭据、重复刷新时清空旧数据。请求前递增序号，网络返回、解析结束及异常处理均核对序号。用延迟响应验证旧页面数据不会重新出现。
3. **真实宿主**。按 [Console 验收](console.md) 用新会话验证登录前、登录中和退出后的页面与 API。检查实际分配的前缀、登录会话、权限边界、同源请求保护与卸载后路由撤销。独立 Koa 的模拟身份不得进入生产代码。HTTP 独立挂载通过仅证明插件路由，不能推断宿主集成已通过。

## 卸载与在途事件分别测

在 ALemonJS 2.2.3 的 createTestApp 中，事件尚未结束时 app.unmount 会拒绝并提示 Wait for event executions。用可控 Promise 让处理器停在等待点，确认已进入后断言卸载被拒绝且未触发 onDispose。用 finally 释放等待点，等待 dispatch 结束，再卸载并重装，检查旧定时器停止、旧会话失效、新命令只回复一次。参见 [可执行回归](../scripts/check-lifecycle.mjs)。这项断言针对测试运行时，生产宿主另验。

服务层另测停止：挂起一个请求后调用服务的 dispose，中止可取消的操作，随后释放请求。即使依赖忽略取消信号，旧结果也不能提交写入、填充缓存或触发下一次重试。测试必须检查最终副作用，不能只检查卸载调用已经返回。
