// Opt-in integration test. Installs dependencies in a new isolated project.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
const script = fileURLToPath(new URL('../skills/alemonjs-dev-standards/scripts/init-project.mjs', import.meta.url))
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
const root = mkdtempSync(join(tmpdir(), 'alemonjs-starter-'))
const plugin = join(root, 'plugin')
const host = join(root, 'host')
const run = (cwd,command,...args) => execFileSync(command,args,{cwd,stdio:'inherit'})
console.log('Workspace',root)
for (const [name, ...flags] of [['empty','--no-commands','--jsxp'],['minimal'],['app','--host'],['image','--jsxp'],['panel','--panel'],['console','--console'],['plugin','--panel','--jsxp']]) {
  const dir = join(root,name)
  run(root,process.execPath,script,dir,...flags)
  const pkg = JSON.parse(readFileSync(join(dir,'package.json')))
  assert.equal(Boolean(pkg.dependencies.jsxp),flags.includes('--jsxp'))
  assert.equal(Boolean(pkg.dependencies['koa-router']),flags.includes('--panel') || flags.includes('--console'))
  assert.equal(Boolean(pkg.peerDependencies?.alemonjs),!flags.includes('--host'))
  run(dir,npm,'install','--no-audit','--no-fund')
  if (name==='empty') {
    const md = readFileSync(join(script,'..','..','references/commands.md'),'utf8')
    const code = md.split('## 正则路由与多次提及')[1].split('```ts\n')[1].split('```')[0]
    writeFileSync(join(dir,'src/mentions.ts'),code,{flag:'wx'})
    writeFileSync(join(dir,'test/mentions.test.mjs'),`
import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestApp } from 'alemonjs/testing'
import { defineChildren } from 'alemonjs'
import responseRouter from '../lib/mentions.js'
test('documented mentions and exact match', async t => {
  const app=createTestApp({config:{processor:{repeated_user_time:0,repeated_event_time:0}}})
  t.after(()=>app.dispose())
  await app.mount(defineChildren({register:()=>({responseRouter})}),{},'mentions-fixture')
  let n=0
  for (const [text,mention,expected] of [['查看状态',[],['本人']],['#查看状态',['two','one'],['本人']],['＃查看状态',['two','bot'],['已指定对象']],['查看状态详情',[],[]]]) {
    const e=app.events.groupMessage({text,userId:'one',messageId:String(++n)})
    e.BotId='bot'
    e.MessageMentions=mention.map(UserId=>({UserId}))
    const result=await app.dispatch(e)
    assert.deepEqual(result.messages.map(m=>m.text),expected)
  }
})`,{flag:'wx'})
  }
  run(dir,npm,'run','typecheck')
  run(dir,npm,'test')
}
const [pack] = JSON.parse(execFileSync(npm,['pack','--json'],{cwd:plugin,encoding:'utf8'}))
assert.ok(pack.files.every(f=>f.path==='package.json'||f.path.startsWith('lib/')))
run(root,process.execPath,script,host,'--consumer')
assert.ok(!JSON.parse(readFileSync(join(host,'package.json'))).main)
run(host,npm,'install','--no-audit','--no-fund',join(plugin,pack.filename))
const api = join(script,'..','api.mjs')
for (const [args,match] of [
  [['--from=jsxp','RenderOptions','playwright','context','deviceScaleFactor'], /deviceScaleFactor number/],
  [['--from=alemonjs/testing','createTestApp','dispatch'], /TestRunResult/],
  [['--from=alemonjs/file-storage','withFileQueue'], /Promise/],
  [['Format','createButtonGroup','addButton'], /FormatButtonGroup/],
  [['ContextAction'], /pass:.*close:/],
  [['ActionContext'], /Target.*ActionTarget/],
  [['Expose','call'], /protocol: string, provider: string/],
  [['ExposeCallResult'], /outcome:.*not_started/],
  [['MediaSendResult','code'], /ResultCode/]
]) assert.match(execFileSync(process.execPath,[api,...args],{cwd:plugin,encoding:'utf8'}),match)
run(host,process.execPath,join(script,'..','check-lifecycle.mjs'))
writeFileSync(join(host,'installed.mjs'),`
import assert from 'node:assert/strict'
import { createTestApp } from 'alemonjs/testing'
import plugin from 'alemonjs-example'
const app = createTestApp()
try {
  await app.mount(plugin, {}, 'alemonjs-example')
  const result = await app.dispatch(app.events.privateMessage({text:'/echo installed'}))
  assert.deepEqual(result.messages.map(m=>m.text),['installed'])
} finally { await app.dispose() }
`)
run(host,process.execPath,'installed.mjs')
console.log('PASS: generated, built, packed, installed, dispatched')
if (!process.argv.includes('--keep')) rmSync(root,{recursive:true,force:true})
