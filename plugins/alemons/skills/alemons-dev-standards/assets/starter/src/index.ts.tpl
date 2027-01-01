import { defineChildren, logger, Router, Format, useMessage } from 'alemonjs'
@@PANEL_IMPORT@@
const router = Router.create()
const commands = router.group({
  events: ['message.create', 'private.message.create'],
  routeText: { prefixes: ['/'], stripPrefix: true, allowBare: false },
  fallback: { suggest: false }
})
commands.use('ping', async () => async () => {
  await useMessage()[0].send({ format: Format.create().addText('pong') })
})
commands.use({
  path: 'echo',
  schema: { usage: 'echo <value>', args: [{ name: 'value', rules: [{ required: true }, { type: 'string' }] }] }
}, () => import('./echo'))
commands.use('count', () => import('./state'))
@@CARD_ROUTE@@
export default defineChildren({
  onCreated() {
    logger.info('[@@NAME@@] ready')
  },
  register() {
    return { responseRouter: router.define@@PANEL_REGISTER@@ }
  }
})
