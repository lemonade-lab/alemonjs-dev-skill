// Run from a project with ALemonJS installed. All messages use the isolated test transport.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const req = createRequire(resolve('package.json'))
const load = name => import(pathToFileURL(req.resolve(name)))
const {
  defineChildren, Router, useEvent, useMessage, Format, createContext, configureContext,
  Expose, setInterval: repeat, clearInterval: cancel, ResultCode
} = await load('alemonjs')
const { createTestApp } = await load('alemonjs/testing')
const app = createTestApp({clock:{now:1700000000000},config:{processor:{repeated_user_time:0}}})
const reply = text => useMessage()[0].send({format:Format.create().addText(text)})
const names = ['message.create','private.message.create']
const provider = 'example-provider'
let sequence = 0
let ticks = 0
let enabled = true
const queue = []
const router = Router.create()
const group = router.group({
  events:names, routeText:{prefixes:['/'],stripPrefix:true,allowBare:false}, fallback:{suggest:false}
})
function scope(name) {
  const fields = ['Platform','BotId','UserId']
  if (name === 'message.create') fields.push('SpaceId')
  return createContext({
    name: name === 'message.create' ? 'groupInput' : 'privateInput',
    events:[name], scope:fields, expiresIn:'2s', conflict:'replace',
    initialState:() => ({value:null}),
    handlers:{
      async step(event,state,action) {
        const text = event.MessageText
        if (text === '/cancel') { action.close(); return reply('cancelled') }
        if (text.startsWith('/')) return action.pass()
        if (state.value === null) { state.value = text; return reply('confirm') }
        if (text !== 'yes') return reply('confirm')
        action.close()
        const { Platform, BotId, Target } = event
        assert.ok(Target?.targetId)
        queue.push({Platform,BotId,Target:{...Target},text:state.value})
        await reply('accepted')
      }
    }
  })
}
const contexts = {room:scope(names[0]), direct:scope(names[1])}
group.use('begin',async()=>async()=>{
  const [ctx] = useEvent()
  const input = ctx.current.name === names[0] ? contexts.room : contexts.direct
  input.step()
  await reply('input')
})
group.use('ping',async()=>async()=>reply('pong'))

// Hold one dispatch open at a known point without relying on timer sleeps.
const entered = Promise.withResolvers()
const release = Promise.withResolvers()
group.use('hold',async()=>async()=>{
  entered.resolve()
  await release.promise
  await reply('released')
})

const allow = (_,ctx) => ctx.callerApp === 'example-client'
const expose = Expose.create().provide({
  name:'example.switch',version:'1',description:'Test switch',
  actions:{
    read:Expose.action({
      description:'Read',effect:'read',inputSchema:{type:'null'},outputSchema:{type:'boolean'},
      authorize:allow, handler:()=>enabled
    }),
    set:Expose.action({
      description:'Set',effect:'write',inputSchema:{type:'boolean'},outputSchema:{type:'boolean'},
      authorize:allow, handler:value=>{ enabled=value; return enabled }
    })
  }
})
const lifecycle = []
let timer
const plugin = defineChildren({
  register(){
    lifecycle.push('register')
    return {responseRouter:router.define,responseContent:configureContext({contexts}),expose}
  },
  onCreated(){
    lifecycle.push('created')
    timer = repeat(async()=>{
      ticks++
      if (!enabled || !queue.length) return
      const {Platform,BotId,Target,text} = queue.shift()
      const [message] = useMessage({Platform,BotId,Target})
      const results = await message.send({target:Target,format:Format.create().addText(text)})
      assert.equal(results[0]?.code,ResultCode.Ok)
    },1000)
  },
  onDispose(){
    lifecycle.push('disposed')
    if (timer !== undefined) cancel(timer)
    timer=undefined
  }
})
const client = Expose.create()
async function call(name,action,input) {
  const r = await app.invoke(app.events.groupMessage(),()=>client.call('example.switch',provider,action,input),name)
  return r.value
}
async function fire(text,expected,groupId='g',userId='u') {
  const options = {text,groupId,userId,messageId:String(++sequence)}
  const event = groupId ? app.events.groupMessage(options) : app.events.privateMessage(options)
  const result = await app.dispatch(event)
  assert.deepEqual(result.messages.map(m=>m.text),expected === null ? [] : [expected],text)
}
try {
  await app.mount(plugin,{},provider)
  for (const name of ['example-client','other-client']) await app.mount(defineChildren({register:()=>({})}),{},name)
  assert.equal((await call('other-client','set',false)).error.code,'FORBIDDEN')
  assert.equal((await call('example-client','read',null)).data,true)
  assert.equal((await call('example-client','set',false)).data,false)
  await fire('/begin','input')
  await fire('room','confirm')
  await fire('yes',null,'other')
  await fire('yes',null,'g','someone')
  await fire('/begin','input','')
  await fire('direct','confirm','')
  await fire('/ping','pong')
  await fire('yes','accepted')
  await fire('yes','accepted','')
  await fire('yes',null)
  assert.equal((await app.clock.advance(1000)).messages.length,0)
  assert.equal((await call('example-client','set',true)).data,true)
  for (const [text,scope,targetId] of [['room','group','g'],['direct','c2c','u']]) {
    const r=await app.clock.advance(1000)
    assert.deepEqual(r.messages.map(m=>[m.text,m.target?.scope,m.target?.targetId]),[[text,scope,targetId]])
    assert.equal(r.actions.filter(a=>a.name==='message.send').length,1)
  }
  await fire('/begin','input')
  await fire('/cancel','cancelled')
  await fire('after cancel',null)
  await fire('/begin','input','')
  assert.equal((await app.clock.advance(2100)).messages.length,0)
  await fire('after expiry',null,'')
  await fire('/begin','input')
  await fire('first','confirm')
  await fire('/begin','input')
  await fire('yes','confirm')
  await fire('/cancel','cancelled')
  const pending = fire('/hold','released')
  try {
    await Promise.race([entered.promise,pending.then(()=>assert.fail('hold handler did not start'))])
    await assert.rejects(async()=>app.unmount(provider),/Wait for event executions/)
    assert.deepEqual(lifecycle,['created','register'])
  } finally {
    release.resolve()
    await pending
  }
  await fire('/begin','input')
  await app.unmount(provider)
  assert.deepEqual(lifecycle,['created','register','disposed'])
  const before=ticks
  await app.clock.advance(2000)
  assert.equal(ticks,before)
  await app.mount(plugin,{},provider)
  await fire('after reload',null)
  await fire('/ping','pong')
  await app.clock.advance(1000)
  assert.equal(ticks,before+1)
  console.log('PASS: lifecycle order, scope isolation, pass, cancel, expiry, Expose authorization, clock, delivery targets, busy unmount and remount')
} finally {
  await app.dispose()
}
