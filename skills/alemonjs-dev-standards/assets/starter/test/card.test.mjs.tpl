import test from 'node:test'
import assert from 'node:assert/strict'
import { createResult, ResultCode } from 'alemonjs'
import { createTestApp } from 'alemonjs/testing'
import { closeRenderers } from 'jsxp'
import plugin from '../lib/index.js'
test('render and submit image plus button', async t => {
  const app = createTestApp({ config: { processor: { repeated_user_time: 0 } } })
  t.after(async () => { try { await app.dispose() } finally { await closeRenderers() } })
  await app.mount(plugin, {}, '@@NAME@@')
  app.actions.on('media.resource.capabilities', () => [createResult(ResultCode.Ok, 'OK', { usages: {} })])
  const result = await app.dispatch(app.events.groupMessage({ text: '/card', messageId: 'card-1' }))
  assert.equal(result.messages.length,1)
  assert.deepEqual(result.messages[0].nodes.map(n => n.type), ['Image','BT.group'])
  const source = result.messages[0].nodes[0].value
  assert.equal(typeof source,'string')
  assert.ok(source.startsWith('base64://'), 'Expected inline image from test adapter')
  const bytes = Buffer.from(source.slice('base64://'.length),'base64')
  assert.ok(bytes.length > 0)
  const magic = bytes.subarray(0,8).toString('hex')
  const webp = bytes.toString('ascii',0,4)==='RIFF' && bytes.toString('ascii',8,12)==='WEBP'
  assert.ok(webp || magic.startsWith('ffd8ff') || magic === '89504e470d0a1a0a', 'Expected JPEG, PNG or WebP')
  const buttons = result.messages[0].nodes[1].value.flatMap(row => row.value)
  assert.equal(buttons.length, 1)
  const command = buttons[0].options.data
  assert.equal(command, '/ping')
  const reply = await app.dispatch(app.events.groupMessage({ text: command, messageId: 'card-2' }))
  assert.deepEqual(reply.messages.map(m => m.text), ['pong'])
})
