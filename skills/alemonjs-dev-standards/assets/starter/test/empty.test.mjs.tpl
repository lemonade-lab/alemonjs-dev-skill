import test from 'node:test'
import assert from 'node:assert/strict'
import { createTestApp } from 'alemonjs/testing'
import plugin from '../lib/index.js'

test('mounted plugin leaves unrelated events alone', async t => {
  const app = createTestApp({config:{processor:{repeated_user_time:0,repeated_event_time:0}}})
  t.after(() => app.dispose())
  await app.mount(plugin, {}, '@@NAME@@')
  for (const kind of ['privateMessage','groupMessage']) {
    const result = await app.dispatch(app.events[kind]({text:'unrelated-input',messageId:kind}))
    assert.equal(result.messages.length,0)
  }
})
