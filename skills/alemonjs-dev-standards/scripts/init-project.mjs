import { mkdir, readdir, writeFile, readFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
const [target, ...flags] = process.argv.slice(2)
const usage = 'node init-project.mjs <empty-directory> [--host | --consumer] [--no-commands] [--jsxp] [--panel | --console] [--name=alemonjs-example]'
if (target === '--help') { console.log(usage); process.exit(0) }
if (!target || target.startsWith('-') || flags.some(x => !['--host','--consumer','--no-commands','--jsxp','--panel','--console'].includes(x) && !x.startsWith('--name='))) throw Error(usage)
const consumer = flags.includes('--consumer')
if (consumer && flags.some(f=>['--host','--no-commands','--jsxp','--panel','--console'].includes(f))) throw Error('--consumer is a host without application routes or optional features')
const host = flags.includes('--host') || consumer
const empty = flags.includes('--no-commands')
const card = flags.includes('--jsxp')
const web = flags.includes('--console')
if (web && (host || flags.includes('--panel'))) throw Error('--console is a standalone plugin. Use a separate --consumer host.')
const panel = web || flags.includes('--panel')
const name = flags.find(s => s.startsWith('--name='))?.slice(7) ?? (host ? 'example-host' : 'alemonjs-example')
if (!/^[a-z][a-z0-9-]{0,99}$/.test(name)) throw Error('Use a lowercase package name with letters, digits and hyphens')
const root = resolve(target)
const assets = fileURLToPath(new URL('../assets/starter/', import.meta.url))
const framework = '2.2.3'
if (['alemonjs','lvyjs','jsxp','react','react-dom','koa-router','typescript'].includes(name)) throw Error('Package name conflicts with a dependency')
const pkg = consumer ? {
  name, version:'0.1.0', private:true, type:'module',
  engines:{node:'>=22.15.0'}, scripts:{start:'node index.js'}, dependencies:{alemonjs:framework}
} : {
  name, version: '0.1.0', private: true, type: 'module', main: './lib/index.js',
  exports: { '.': './lib/index.js', './package': './package.json' },
  files: web ? ['lib','dist'] : ['lib'],
  ...(web ? {alemonjs:{web:{root:'dist'}}} : {}),
  engines: { node: '>=22.15.0' },
  scripts: {
    dev: 'lvy app.ts', typecheck: 'tsc --noEmit',
    build: web ? 'lvy build && npm run build:web' : 'lvy build',
    ...(web ? { 'build:web':'vite build frontend --base ./ --outDir ../dist --emptyOutDir' } : {}),
    test: 'npm run build && node --test test/*.test.mjs',
    start: 'node index.js', ...(card ? {view:'lvy app.ts --jsxp'} : {})
  },
  ...(!host ? { peerDependencies: { alemonjs: '^'+framework } } : {}),
  dependencies: {
    ...(host ? {alemonjs:framework} : {}),
    ...(card ? { jsxp:'1.5.1', react:'^19.2.5', 'react-dom':'^19.2.5' } : {}),
    ...(panel ? {'koa-router':'14.0.0'} : {}),
    ...(web ? {'@koa/bodyparser':'6.1.0'} : {})
  },
  devDependencies: {
    ...(!host ? {alemonjs:framework} : {}),
    lvyjs:'0.4.0', typescript:'5.9.3', '@types/node':'^22.15.0',
    ...(card ? {'@types/react':'^19.0.0'} : {}),
    ...(web ? {vite:'7.3.8'} : {}),
    ...(panel ? {'@types/koa-router':'7.4.9', koa:'3.3.1'} : {})
  }
}
const files = new Map([['package.json', JSON.stringify(pkg,null,2)+'\n']])
const vars = {
  NAME:name,
  PANEL_IMPORT:panel ? "import panel from './panel'" : '',
  PANEL_REGISTER:panel ? ", koaRouter: panel, panelTitle: 'Example'" : '',
  CARD_ROUTE:card ? "commands.use('card', () => import('./card'))" : '',
}
const templates = ['index.js','alemon.config.yaml','gitignore']
if (!consumer) {
  templates.push('app.ts','tsconfig.json','lvy.config.ts')
  if (empty) templates.push('src/empty.ts','test/empty.test.mjs')
  else templates.push('src/index.ts','src/echo.ts','src/state.ts','test/plugin.test.mjs')
  if (card && empty) templates.push('empty.config.tsx')
  else if (card) templates.push('src/card.tsx','src/preview.tsx','jsxp.config.tsx','test/card.test.mjs')
  if (web) templates.push('frontend/index.html','frontend/src/main.ts','frontend/src/style.css','src/console.ts','test/console.test.mjs')
  else if (panel) templates.push('src/panel.ts','test/panel.test.mjs')
}
const destinations = new Map([
  ['src/empty.ts','src/index.ts'],['empty.config.tsx','jsxp.config.tsx'],
  ['src/console.ts','src/panel.ts'],['test/console.test.mjs','test/panel.test.mjs']
])
for (const file of templates) {
  const content = await readFile(join(assets, file+'.tpl'),'utf8')
  const output = destinations.get(file) ?? file
  files.set(output === 'gitignore' ? '.gitignore' : output,content.replace(/@@([A-Z_]+)@@/g,(_,key)=>vars[key]??(()=>{throw Error(key)})()))
}
if (web) {
  const tsconfig = JSON.parse(files.get('tsconfig.json'))
  tsconfig.include.push('frontend/src/**/*.ts')
  files.set('tsconfig.json',JSON.stringify(tsconfig,null,2)+'\n')
  files.set('.gitignore',files.get('.gitignore')+'dist/\n')
}
await mkdir(root,{recursive:true})
if ((await readdir(root)).length) throw Error('Target is not empty: '+root)
for (const [file,content] of files) {
  const out = join(root,file)
  await mkdir(resolve(out,'..'),{recursive:true})
  await writeFile(out,content,{flag:'wx'})
}
console.log('Created', name, 'at', root)
console.log('Check registry: npm view alemonjs@'+framework+' version')
console.log(consumer ? 'Install the plugin tarball and configure apps before npm start.' : web ? 'Run npm install, npm run typecheck, npm test, npm pack. Install the tarball in a --consumer host and open its Console (--serverPort).' : 'Run npm install, npm run typecheck, npm test, npm start.')
console.log('If ETARGET: check the requested package version. For a stale mirror, use npm install --registry=https://registry.npmjs.org when permitted.')
