// Run from an ALemonJS project. Exercise the local framework without loading the user's bot.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const req = createRequire(resolve('package.json'))
const load = name => import(pathToFileURL(req.resolve(name)))
const { Router, Format, useMessage, useRoute, createContext, configureContext, defineChildren } = await load('alemonjs')
const { createTestApp } = await load('alemonjs/testing')
const app = createTestApp({ config: { processor: { repeated_user_time: 0, repeated_event_time: 0 } } })
const send = text => useMessage()[0].send({ format: Format.create().addText(text) })
const prompt = createContext({
  name: 'pick', scope: ['SpaceId', 'UserId'], events: ['message.create'],
  expiresIn: '1m', initialState: {},
  handlers: {
    async choose(event, state, action) {
      if (event.MessageText !== '确定') return action.pass()
      action.close()
      await send('已选择')
    }
  }
})
const router = Router.create()
const group = router.group({
  events: ['message.create'],
  routeText: { prefixes: ['/'], stripPrefix: true, allowBare: false },
  fallback: { suggest: false }
})
let imports = 0
group.use({
  path: '查看',
  schema: { usage: '查看 <页>', args: [{ name: 'page', rules: [{ required: true }, { type: 'number', min: 1, max: 20 }] }] }
}, () => {
  imports++
  return async () => {
    const [route] = useRoute()
    assert.equal(route.param('page'), 2)
    await send('第2页')
  }
})
group.use('选择', () => async () => {
  prompt.choose()
  await send('请确定')
})
const plugin = defineChildren({
  register: () => ({ response: router.define, responseContent: configureContext({ contexts: { prompt } }) })
})
let sequence = 0
const dispatch = async (text, groupId = 'a', userId = 'u') => {
  const result = await app.dispatch(app.events.groupMessage({ text, groupId, userId, messageId: String(++sequence) }))
  return result.messages.map(m => m.text)
}
try {
  await app.mount(plugin, {}, 'alemonjs-check')
  assert.deepEqual(await dispatch('普通聊天'), [])
  assert.deepEqual(await dispatch('/其他'), [])
  assert.equal(imports, 0)
  await dispatch('/查看 0')
  assert.equal(imports, 0)
  assert.deepEqual(await dispatch('/查看 2'), ['第2页'])
  assert.equal(imports, 1)
  assert.deepEqual(await dispatch('/选择'), ['请确定'])
  assert.deepEqual(await dispatch('确定', 'b'), [])
  assert.deepEqual(await dispatch('确定', 'a', 'v'), [])
  assert.deepEqual(await dispatch('/查看 2'), ['第2页'])
  assert.deepEqual(await dispatch('确定'), ['已选择'])
  assert.deepEqual(await dispatch('确定'), [])
  console.log('PASS: routing, schema, lazy import, context isolation, pass and close')
} finally {
  await app.dispose()
}
