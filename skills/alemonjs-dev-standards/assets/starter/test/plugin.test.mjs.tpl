import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createTestApp } from 'alemonjs/testing'
import plugin from '../lib/index.js'

test('dispatch, permissions and serialized persistence', async t => {
  const root = await mkdtemp(join(tmpdir(), 'alemonjs-example-'))
  const old = process.env.ALEMON_EXAMPLE_DATA
  process.env.ALEMON_EXAMPLE_DATA = root
  t.after(async () => {
    if (old === undefined) delete process.env.ALEMON_EXAMPLE_DATA
    else process.env.ALEMON_EXAMPLE_DATA = old
    await rm(root, { recursive: true, force: true })
  })
  const app = createTestApp({ config: { master_id: ['owner'], processor: { repeated_user_time: 0 } } })
  t.after(() => app.dispose())
  await app.mount(plugin, {}, '@@NAME@@')
  let id = 0
  async function send(text, userId = 'guest', kind = 'groupMessage') {
    const result = await app.dispatch(app.events[kind]({text, userId, messageId: String(++id)}))
    return result.messages.map(m => m.text)
  }
  assert.deepEqual(await send('/other'), [])
  assert.deepEqual(await send('ping'), [])
  assert.deepEqual(await send('/ping'), ['pong'])
  assert.deepEqual(await send('/echo hello', 'guest', 'privateMessage'), ['hello'])
  assert.deepEqual(await send('/count'), ['Forbidden'])
  assert.deepEqual(await send('/count', 'owner'), ['1'])
  const { increment } = await import('../lib/state.js')
  assert.deepEqual(await Promise.all([increment(),increment()]), [2,3])
  assert.equal(JSON.parse(await readFile(join(root,'@@NAME@@','counter.json'),'utf8')).count,3)
})
