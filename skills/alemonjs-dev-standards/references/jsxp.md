# JSXP 可选集成

仅在目标工程使用 JSXP 或明确要求接入时采用。先确认 jsxp 的版本、组件类型、渲染函数签名和资源加载方式。项目已有渲染与发送封装时沿用其接口。

## 从组件到图片

以下 TSX 示例使用 ESM 与 React，适用于导出 renderComponentIsHtmlToBuffer 的 JSXP 版本。若包仅声明 import 条件，使用 ESM 导入，检查编译结果是否被转成 require。组件只接收展示数据，调用者负责准备输入和处理失败。

```tsx
import React from 'react'
import { renderComponentIsHtmlToBuffer } from 'jsxp'

type Props = { text: string }
export function Preview({ text }: Props) {
  return (
    <html>
      <head><meta charSet="utf-8" /></head>
      <body style={{ margin: 0, width: 640 }}>
        <main style={{ padding: 24, overflowWrap: 'anywhere' }}>{text}</main>
      </body>
    </html>
  )
}

export async function renderPreview(text: string) {
  const result = await renderComponentIsHtmlToBuffer(Preview, { text })
  if (!Buffer.isBuffer(result) || !result.length) throw new Error('Empty render result')
  return result
}
```

预览配置若使用 defineConfig 的 routes，在 component 中传 JSX 元素，例如 <Preview text="Example" />。运行时渲染传组件类型和 props。不要依赖预览服务地址。通过目标构建器支持的静态导入或资源路径加载样式、字体与图片，避免开发机绝对路径。动态文本使用 JSX 转义。

## 资源和并发

- 测试空值、长文本、特殊字符、缺图和字体回退。验证生产构建的资源 URL、实际图片格式、尺寸及底部裁切。非空 Buffer 仅证明有输出。
- 将截图并发、等待队列和超时交给项目统一管理。避免在队列外提前分配大批资源。单个输入失败时记录失败阶段。共享渲染器由所有者在卸载或测试结束时关闭，按版本检查 closeRenderers 的作用范围。
- 将渲染、上传、发送分别处理。渲染失败时按项目约定返回替代格式。验证发送的图片与本次结果一致，图片与按钮组合见 [消息与回执](events.md)。

## 验证按钮可以执行

对于 ALemonJS 2.2.3 的离线测试回执，命令位于按钮节点的 options.data，value 是展示标题。读取本次返回的数据进行分发，避免在测试中重新拼出另一条命令。以下示例使用生成模板中的 app、result 与 assert。

```js
const group = result.messages[0].nodes.find(node => node.type === 'BT.group')
assert.ok(group)
const commands = group.value.flatMap(row => row.value.map(button => button.options.data))
assert.deepEqual(commands, ['/ping'])
const followup = await app.dispatch(app.events.groupMessage({
  text: commands[0], messageId: 'followup-1'
}))
assert.deepEqual(followup.messages.map(message => message.text), ['pong'])
```

连续输入应处理测试环境的用户间隔，参照模板的 test/card.test.mjs。多行按钮要检查每行，分页时验证首尾页的动作和回退。交互型回调应构造对应事件，不能以文本回放替代。适配器真实投递另验。

## 核对最终图片的清晰度

量取参考图的像素宽高、模板的 CSS 宽度和实际发送图片尺寸。若布局宽 430 CSS 像素，目标宽 860 像素，应在截图时按 2 倍渲染。调整 CSS 宽度可能改变换行，放大已有位图也无法补回细节。按实际引擎选择选项，例如 JSXP 1.5.1 的 Playwright 路径可查 `node "$SKILL_DIR/scripts/api.mjs" --from=jsxp RenderOptions playwright context deviceScaleFactor`。本次对照中，第三个参数使用 `{ preferredEngine: 'playwright', playwright: { context: { deviceScaleFactor: 2 } }, screenshot: { type: 'png' } }` 得到 860 像素宽的 PNG。不同引擎的参数不能混用。引擎回退可能改变输出格式和比例，最后要量取回执。

在 ALemonJS 2.2.3 的 createTestApp 中，本地 Buffer 经 addImage 发送后可从对应 Image 节点读取。以下片段用于期望一条内嵌图片消息的测试。不得将完整节点或 Base64 打印到日志。

```js
const [message] = result.messages
assert.equal(result.messages.length, 1)
const images = message.nodes.filter(n => n.type === 'Image')
assert.equal(images.length, 1)
const value = images[0].value
assert.ok(typeof value === 'string' && value.startsWith('base64://'))
const bytes = Buffer.from(value.slice('base64://'.length), 'base64')
assert.ok(bytes.length > 0)
```

按魔数识别实际格式，用图片解码器检查宽高、底部裁切和文字。保留原始字节，不二次转码。只保存脱敏样例，保留已有验收文件。默认模板实测可能输出 WebP。模板测试检查 JPEG、PNG 或 WebP 签名，不能只按扩展名判断。针对固定输出的项目，另断言实际格式与解码尺寸。实际平台也可能返回媒体资源或链接，按适配器契约处理，离线回执不能代替真实投递。
