import Router from 'koa-router'
import { bodyParser } from '@koa/bodyparser'
import { withFileQueue, writeAtomicFile } from 'alemonjs/file-storage'
import { mkdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const api = new Router({ prefix: '/api' })
const directory = () => resolve(process.env.ALEMON_EXAMPLE_DATA || 'data', '@@NAME@@')
type Settings = { title: string; revision: number }

function valid(value: unknown): value is Settings {
  if (!value || typeof value !== 'object') return false
  const data = value as Settings
  return typeof data.title === 'string' && data.title.trim().length > 0 &&
    data.title.length <= 64 && Number.isSafeInteger(data.revision) && data.revision >= 0
}

async function settings(change?: Settings) {
  const root = directory()
  const file = resolve(root, 'settings.json')
  return withFileQueue(file, async () => {
    let previous: Settings = { title: 'Example', revision: 0 }
    try {
      const value: unknown = JSON.parse(await readFile(file,'utf8'))
      if (!valid(value)) throw Error('Invalid stored settings')
      previous = value
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }
    if (!change) return previous
    if (change.revision !== previous.revision) return null
    const next = { title: change.title.trim(), revision: previous.revision + 1 }
    if (!valid(next)) throw Error('Invalid revision')
    await mkdir(root,{recursive:true,mode:0o700})
    await writeAtomicFile(file,JSON.stringify(next))
    return next
  })
}

// This example uses the host's protected route. Add operation-level policy for restricted writes.
api.get('/settings', async ctx => {
  ctx.set('Cache-Control', 'no-store')
  try { ctx.body = await settings() }
  catch { ctx.status = 503 }
})

api.post('/settings', async (ctx, next) => {
  ctx.set('Cache-Control', 'no-store')
  if (!ctx.is('application/json')) { ctx.status = 415; return }
  if (ctx.get('Origin') !== ctx.protocol + '://' + ctx.host) { ctx.status = 403; return }
  await next()
}, bodyParser({ enableTypes: ['json'], jsonLimit: '8kb' }), async ctx => {
  const input: unknown = ctx.request.body
  if (!valid(input)) { ctx.status = 400; return }
  try {
    const updated = await settings(input)
    if (!updated) { ctx.status = 409; return }
    ctx.body = updated
  } catch { ctx.status = 503 }
})

export default api
