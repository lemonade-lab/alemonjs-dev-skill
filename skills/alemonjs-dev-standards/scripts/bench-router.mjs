// Run from the target plugin. Resolve its installed ALemonJS, never install packages.
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
const require = createRequire(resolve('package.json'))
const { Router } = await import(pathToFileURL(require.resolve('alemonjs')))
const options = { events: ['message.create'], routeText: { prefixes: ['/'], stripPrefix: true, allowBare: false }, fallback: { suggest: false } }
const iterations = 3000
let imports = 0
const importer = async () => { imports++; return { default: async () => {} } }
const cases = []
for (const groups of [1, 20]) {
  const app = Router.create()
  for (let i = 0; i < groups; i++) {
    const root = app.group(options)
    for (let j = i; j < 400; j += groups) root.group({}).use('查询' + j, importer)
  }
  for (const text of ['/查询399', '/未知', '聊天']) {
    const event = { name: 'message.create', MessageText: text }
    function run() {
      let hits = 0
      const start = performance.now()
      for (let i = 0; i < iterations; i++) if (app.match(event).matched) hits++
      const us = (performance.now() - start) * 1000 / iterations
      assert.equal(hits, text === '/查询399' ? iterations : 0)
      return us
    }
    run()
    cases.push({ groups, text, run, samples: [] })
  }
}
for (let i = 0; i < 7; i++) for (const c of cases) c.samples.push(c.run())
assert.equal(imports, 0)
for (const c of cases) console.log(c.groups, c.text, c.samples.sort((a,b)=>a-b)[3].toFixed(2), 'us/match')
