# 运行时与跨插件集成

## 选择边界

同一个工程内复用服务函数。已安装插件间的结构化能力调用优先使用 Expose。浏览器面板或外部服务经 HTTP 接口访问。聊天入口使用 Router。三种入口分别验证调用者身份，复用同一套业务权限、校验与幂等逻辑。

## Expose

先查目标版本的 Expose.create、provide、action、schema 和 call。下面示例由提供方在 register 返回 { expose }。loadCount 是注入的只读函数。

```ts
import { Expose } from 'alemonjs'
export const makeExpose = (loadCount: () => Promise<number>) =>
  Expose.create().provide({
    name: 'example.counter',
    version: '1',
    description: '计数器',
    actions: {
      count: Expose.action<null, { count: number }>({
        description: '读取计数',
        effect: 'read',
        inputSchema: { type: 'null' },
        outputSchema: {
          type: 'object', required: ['count'], additionalProperties: false,
          properties: { count: { type: 'integer', minimum: 0 } }
        },
        authorize: (_input, ctx) => ctx.callerApp === 'example-client',
        handler: async () => ({ count: await loadCount() })
      })
    }
  })
```

消费方先通过 client = Expose.create() 和 client.schema() 核对插件、协议、动作、版本和输入输出，再调用 await client.call('example.counter', 'example-provider', 'count', null, { timeoutMs: 5000 })。将示例中的双方插件名换成真实注册名。版本由提供方声明，调用方核对兼容性。对照结果类型处理拒绝、不可用、取消、超时及输出校验失败。开始执行后的超时可能结果未知，写入需核对实际执行结果。调用方插件身份不能替代目标用户授权。

## HTTP 与面板

需要应用菜单入口时，先读 [Console 挂载与登录](console.md)。同时核对 web.root、打包文件和路由注册。

对照 [联合验证](integration.md) 区分测试挂载、真实 HTTP 与宿主控制台。沿插件注册返回值中的 koaRouter 确认挂载路径、前缀、请求方法和中间件顺序，按需设置 panelTitle。先复用宿主会话，再核对当前操作所需的权限。校验参数、请求体与响应结构。区分未登录、权限不足、输入错误和内部失败。无关路径按约定放行。

有静态页面时检查 package.json 的 alemonjs.web.root、files 与实际构建输出。若由 HTTP 路由提供页面，核对静态文件复制步骤和运行时读取路径。在真实挂载前缀下验证 HTML、资源 URL、接口调用和刷新行为。分别验证读写权限以及卸载后接口是否撤销。

## 生命周期

ALemonJS 2.2.3 的 createTestApp.mount 和本地启动实测均先调用 onCreated 再调用 register。在 register 中首次赋值服务、在 onCreated 中捕获该变量会导致定时回调访问未初始化对象。不同版本不要依靠隐含顺序。推荐用工厂为每个实例创建服务，通过同一个惰性访问器供两个入口使用。首次使用时初始化，注销后清空。异步初始化要复用同一 Promise。


- register 返回路由与能力。onCreated 在插件生命周期内启动。对自建连接和订阅可用 trackResource(resource, dispose, kind)，例如 const release = trackResource(client, c => c.close(), 'client')。提前释放可 await release()。清理职责只归一处，避免同一资源被两条路径重复关闭。
- 调度优先使用框架导出的 setTimeout、setInterval、setCron。显式别名区分原生函数。需要暂停和恢复时检查 pauseSchedule、resumeSchedule、listSchedule。任务执行时间可能超过调度间隔，按资源加互斥并在 finally 清理，记录跳过和失败。
- onDispose 停止接单、解除监听、中止在途工作、等待必要的持久化。防止重载后旧请求写回新实例。对每种资源做启动失败、重复加载、卸载重装测试。
