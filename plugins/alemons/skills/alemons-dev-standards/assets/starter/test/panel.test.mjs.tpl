import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import Koa from 'koa'
import { register } from '../lib/index.js'

// Isolated host stub. The test header is never accepted by plugin code.
test('panel over loopback HTTP: host guard, status and fallthrough', async t => {
  const host = new Koa()
  host.use(async (ctx, next) => {
    if (ctx.get('x-test-role') !== 'reader') { ctx.status = 403; return }
    await next()
  })
  const { koaRouter } = register()
  host.use(koaRouter.routes())
  host.use(ctx => { ctx.status = 404; ctx.body = 'unmatched' })
  const server = host.listen(0, '127.0.0.1')
  t.after(() => new Promise((resolve,reject) => server.close(error => error ? reject(error) : resolve())))
  await once(server, 'listening')
  const origin = 'http://127.0.0.1:' + server.address().port
  const headers = { 'x-test-role': 'reader' }
  assert.equal((await fetch(origin+'/api/status')).status,403)
  const response = await fetch(origin+'/api/status', {headers})
  assert.equal(response.status,200)
  assert.match(response.headers.get('content-type'), /text\/html/)
  assert.match(await response.text(), /Ready/)
  for (const [method,path] of [['GET','/other'],['POST','/api/status']]) {
    const result = await fetch(origin+path, {headers,method})
    assert.equal(result.status,404)
    assert.equal(await result.text(),'unmatched')
  }
})
