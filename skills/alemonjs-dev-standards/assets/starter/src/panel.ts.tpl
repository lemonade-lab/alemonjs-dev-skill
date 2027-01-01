import Router from 'koa-router'
const panel = new Router({ prefix: '/api' })
panel.get('/status', ctx => {
  ctx.type = 'text/html'
  ctx.body = '<!doctype html><meta charset="utf-8"><title>ALemonJS</title><h1>Ready</h1>'
})
export default panel
