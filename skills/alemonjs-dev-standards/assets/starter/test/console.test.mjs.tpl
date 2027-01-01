import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, rm, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Koa from 'koa'
import { register } from '../lib/index.js'

test('built UI and API contract without Console login', async t => {
  const html = await readFile(new URL('../dist/index.html',import.meta.url),'utf8')
  assert.match(html,/src="\.\/assets\//)
  const root = await mkdtemp(join(tmpdir(),'alemonjs-console-test-'))
  const previous = process.env.ALEMON_EXAMPLE_DATA
  process.env.ALEMON_EXAMPLE_DATA = root
  t.after(async () => {
    if (previous === undefined) delete process.env.ALEMON_EXAMPLE_DATA
    else process.env.ALEMON_EXAMPLE_DATA = previous
    await rm(root,{recursive:true,force:true})
  })
  const app = new Koa()
  app.use(register().koaRouter.routes())
  const server = app.listen(0,'127.0.0.1')
  t.after(() => new Promise(resolve=>server.close(resolve)))
  await once(server,'listening')
  const origin = 'http://127.0.0.1:'+server.address().port
  const url = origin+'/api/settings'
  const write = (title,source=origin) => fetch(url,{method:'POST',
    headers:{Origin:source,'Content-Type':'application/json'},body:JSON.stringify({title,revision:0})})
  assert.equal((await fetch(url).then(r=>r.json())).revision,0)
  assert.equal((await write('no','https://invalid.example')).status,403)
  assert.equal((await write(' ')).status,400)
  assert.equal((await write('updated')).status,200)
  assert.equal((await write('stale')).status,409)
  assert.deepEqual(await fetch(url).then(r=>r.json()),{title:'updated',revision:1})
})
