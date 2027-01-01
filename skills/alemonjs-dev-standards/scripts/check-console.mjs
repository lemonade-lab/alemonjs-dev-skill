// Disposable local template only. Never point this test at an existing Console.
import { spawn, execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { createServer } from 'node:net'
import { once } from 'node:events'
import { setTimeout as sleep } from 'node:timers/promises'
import assert from 'node:assert/strict'

async function freePort() {
  const socket = createServer().listen(0, '127.0.0.1')
  await once(socket, 'listening')
  const port = socket.address().port
  await new Promise(resolve => socket.close(resolve))
  return port
}

const root = mkdtempSync(join(tmpdir(), 'alemonjs-console-'))
const plugin = join(root,'plugin')
const host = join(root,'host')
const init = fileURLToPath(new URL('./init-project.mjs', import.meta.url))
const name = 'alemonjs-console-test'
const npm = (cwd,...args) => execFileSync('npm',args,{cwd,encoding:'utf8',stdio:['ignore','pipe','inherit']})
let child, browser, phase = 'build'
try {
  execFileSync(process.execPath,[init,plugin,'--console','--name='+name])
  npm(plugin,'install')
  npm(plugin,'run','typecheck')
  npm(plugin,'test')
  const [pack] = JSON.parse(npm(plugin,'pack','--ignore-scripts','--json'))
  assert.ok(pack.files.some(f=>f.path==='dist/index.html'))
  execFileSync(process.execPath,[init,host,'--consumer'])
  npm(host,'install',join(plugin,pack.filename),'playwright-core@1.66.1')
  writeFileSync(join(host,'alemon.config.yaml'),'apps:\n  '+name+':\n    enabled: true\n    order: 10\n')
  const { chromium } = createRequire(join(host,'package.json'))('playwright-core')
  phase = 'Chrome and local Console'
  browser = await chromium.launch({channel:'chrome',headless:true})
  const page = await browser.newPage()
  page.setDefaultTimeout(10000)
  const port = await freePort()
  let server = await freePort()
  while (server === port) server = await freePort()
  const origin = 'http://127.0.0.1:'+server
  const entry = origin+'/apps/'+name+'/'
  const api = entry+'api/settings'
  child = spawn(process.execPath,['index.js','--port',String(port),'--serverPort',String(server)],{
    cwd:host, detached:true, stdio:['ignore','pipe','pipe'],
    env:{...process.env,ALEMON_EXAMPLE_DATA:join(root,'data')}
  })
  let logs = ''
  for (const stream of [child.stdout,child.stderr]) stream.on('data',v=>logs=(logs+v).slice(-16000))
  for (let i=0;i<80;i++) {
    if (child.exitCode!==null) throw Error('Host stopped')
    if (await page.goto(origin,{timeout:1500}).catch(()=>null)) break
    await sleep(200)
  }
  async function denied() {
    for (const url of [entry,api]) assert.equal((await page.request.get(url,{maxRedirects:0})).status(),401)
    assert.equal((await page.request.post(api,{headers:{Origin:origin},data:{title:'blocked',revision:0},maxRedirects:0})).status(),401)
  }
  phase = 'anonymous requests'
  await denied()
  console.log('PASS anonymous page, GET, POST denied')
  phase = 'temporary Console login'
  logs = ''
  const issued = page.waitForResponse(r=>r.url()===origin+'/api/console/auth-code')
  await page.getByRole('button',{name:/获取验证码/}).click()
  assert.equal((await issued).status(),200)
  const code = /验证码[^\n]*?\b([0-9]{8})\b/
  for (let i=0;i<50 && !logs.match(code);i++) await sleep(100)
  const token = logs.match(code)?.[1]
  if (!token) throw Error('No local code')
  logs = ''
  await page.locator('input').first().fill(token)
  phase = 'submit login'
  await page.getByRole('button',{name:'登录',exact:true}).click()
  phase = 'dashboard'
  await page.getByText('进入应用面板').click()
  phase = 'iframe and initial read'
  const iframe = page.locator('iframe').first()
  await iframe.waitFor()
  assert.equal(new URL(await iframe.getAttribute('src'),origin).href,entry)
  const frame = page.frameLocator('iframe').first()
  await frame.getByText('已读取 · 版本 0').waitFor()
  phase = 'save and reload'
  await frame.locator('#title').fill('回归验证')
  await frame.locator('#save').click()
  await frame.getByText('已保存 · 版本 1').waitFor()
  await page.frames().find(f=>f.url()===entry).goto(entry)
  await frame.getByText('已读取 · 版本 1').waitFor()
  assert.equal(await frame.locator('#title').inputValue(),'回归验证')
  console.log('PASS login, iframe, read, save, reload')
  phase = 'logout'
  await page.getByText('管理员',{exact:true}).first().click()
  await page.getByText('退出管理',{exact:true}).click()
  await page.getByRole('button',{name:/获取验证码/}).waitFor()
  await denied()
  console.log('PASS logout revokes page, GET, POST')
} catch (error) {
  console.error('FAIL',phase,error.name,error.code || '',typeof error.actual==='number' ? error.actual : '')
  process.exitCode = 1
} finally {
  if (child?.pid && child.exitCode===null && !child.signalCode) {
    const done = once(child,'exit')
    process.kill(-child.pid,'SIGINT')
    await Promise.race([done,sleep(2500,{ref:false})])
    if (child.exitCode===null && !child.signalCode) { process.kill(-child.pid,'SIGKILL'); await done }
  }
  await browser?.close()
  rmSync(root,{recursive:true,force:true})
}
