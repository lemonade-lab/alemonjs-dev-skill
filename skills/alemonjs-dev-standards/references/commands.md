# 指令注册与分发

## 注册固定指令

以下两个文件配合 [插件入口](engineering.md) 使用。示例仅响应指定消息类型，要求前缀，并在未命中时关闭建议。实际采用宿主与目标工程的策略。

```ts
// src/router.ts
import { Router } from 'alemonjs'

const router = Router.create()
const commands = router.group({
  events: ['message.create', 'private.message.create'],
  routeText: { prefixes: ['/'], stripPrefix: true, allowBare: false },
  fallback: { suggest: false }
})

commands.use({
  path: 'echo',
  schema: {
    usage: 'echo <value>',
    args: [{ name: 'value', rules: [{ required: true }, { type: 'string' }] }]
  }
}, () => import('./echo.js'))

export default router.define
```

```ts
// src/echo.ts
import { Format, useEvent, useMessage, useRoute } from 'alemonjs'

export default async () => {
  const [ctx, next] = useEvent({ selects: ['message.create', 'private.message.create'] })
  const [route] = useRoute()
  if (!ctx.match.selects || !route.matched || route.key !== 'echo') {
    await next()
    return
  }
  const value = route.param('value')
  if (typeof value !== 'string') return
  const [message] = useMessage()
  await message.send({ format: Format.create().addText(value) })
}
```

## 选择匹配方式

- 固定路径和别名优先走 group.use。多个等价路径可传路径数组和同一个延迟加载函数。处理器若检查 route.key，要覆盖所有合法别名。
- 非固定文本、其他事件或已有的正则入口可使用 router.res。限定 events，按需加 regular，明确起止和分隔符。避免宽泛规则先消费后续入口。
- 用 schema 表达参数要求。检查当前版本支持的类型与规则。匹配后读取 param、hasParam 或 parsedArgs。只有需要原始分词时使用 rawArgs。避免对已处理的文本重复剥除前缀。
- 未匹配时按当前链路放行。需要后续观察者继续处理时调用一次 next 并结束当前路径。明确拒绝、已完成或已回复时，按预期消费事件，避免重复执行。检查返回值与 next 在目标中间件中的语义。

## 参数保真与边界

在 ALemonJS 2.2.3 的实际分发中，单个 string 规则遇到多段输入会触发参数提示。需要接收余下所有词时，把最后一项设成 { name: 'text', rules: [{ required: true }, { type: 'rest' }] }。route.param('text') 返回合并的文本，连续空白和换行可能折叠为单空格。需要保留格式时对比当前事件文本和路由解析结果，按前缀与别名处理后的真实边界截取，并用双空格、换行和特殊字符回放。

number 允许小数。对页码或整数标识另做 Number.isSafeInteger 与范围校验。对于需要精确保留前导零或超长数字的标识，按字符串校验，不能先转成 Number。

## 验证

用真实注册入口测试合法输入、缺参、额外参数、空格、前缀、别名、冲突路径和禁用事件。增加一个后续处理器记录到达次数，分别断言回复、服务调用和放行次数。交互事件有自己的事件类型和载荷，单独测试。

## 正则路由与多次提及

固定命令优先用 group.use。需要保留可选前缀、空格细节或旧文本语法时，可用 router.res。此例把最后一个非机器人提及当作查询对象，未提及时默认自己。目标选择与操作授权分别处理。不要把被提及者当操作者或使用其私有凭据。

```ts
import { Router, useEvent, useMessage, Format } from 'alemonjs'
const router = Router.create()
router.res({
  events: ['message.create', 'private.message.create'],
  regular: /^(?:#|＃)?查看状态$/
}, async () => async () => {
  const [ctx, next] = useEvent({ selects: ['message.create','private.message.create'] })
  if (!ctx.match.selects) return next()
  const e = ctx.current
  const target = e.MessageMentions?.filter(m => m.UserId && m.UserId !== e.BotId).at(-1)?.UserId ?? e.UserId
  const scope = target === e.UserId ? '本人' : '已指定对象'
  await useMessage()[0].send({format: Format.create().addText(scope)})
})
export default router.define
```

只对确实允许的输入开放裸词。若用正则粗筛后还需解析参数，不属于当前插件的输入要显式放行。测试事件可以在 dispatch 前设置 `event.MessageMentions = [{UserId:'first'}, {UserId:'second'}]`。另测只有机器人提及、最后一个是本人、群与私聊、其他插件同前缀。核实实际适配器是否同时把提及写进 MessageText，再决定如何清理。
