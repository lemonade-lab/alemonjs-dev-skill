import test from 'node:test'
import assert from 'node:assert/strict'
import panel from '../lib/panel.js'
test('status page and unrelated path', async () => {
  const middleware = panel.routes()
  const ctx = { method:'GET', path:'/api/status', state:{}, request:{} }
  await middleware(ctx, async () => assert.fail('unexpected fallthrough'))
  assert.match(ctx.body, /Ready/)
  let passed = false
  await middleware({method:'GET',path:'/other',state:{}, request:{}},async () => { passed=true })
  assert.equal(passed,true)
})
