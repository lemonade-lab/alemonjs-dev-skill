import { mkdir, readdir, writeFile, readFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
const [target, ...flags] = process.argv.slice(2)
const usage = 'node init-project.mjs <empty-directory> [--host | --consumer] [--jsxp] [--panel] [--name=alemonjs-example]'
if (target === '--help') { console.log(usage); process.exit(0) }
if (!target || target.startsWith('-') || flags.some(x => !['--host','--consumer','--jsxp','--panel'].includes(x) && !x.startsWith('--name='))) throw Error(usage)
const consumer = flags.includes('--consumer')
if (consumer && flags.some(f=>['--host','--jsxp','--panel'].includes(f))) throw Error('--consumer is a host without application routes or optional features')
const host = flags.includes('--host') || consumer
const card = flags.includes('--jsxp')
const panel = flags.includes('--panel')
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
  files: ['lib'], engines: { node: '>=22.15.0' },
  scripts: {
    dev: 'lvy app.ts', build: 'lvy build', typecheck: 'tsc --noEmit',
    test: 'npm run build && node --test test/*.test.mjs',
    start: 'node index.js', ...(card ? {view:'lvy app.ts --jsxp'} : {})
  },
  ...(!host ? { peerDependencies: { alemonjs: '^'+framework } } : {}),
  dependencies: {
    ...(host ? {alemonjs:framework} : {}),
    ...(card ? { jsxp:'1.5.1', react:'^19.2.5', 'react-dom':'^19.2.5' } : {}),
    ...(panel ? {'koa-router':'14.0.0'} : {})
  },
  devDependencies: {
    ...(!host ? {alemonjs:framework} : {}),
    lvyjs:'0.4.0', typescript:'5.9.3', '@types/node':'^22.15.0',
    ...(card ? {'@types/react':'^19.0.0'} : {}),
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
const templates = consumer ? ['index.js','alemon.config.yaml','gitignore'] : ['app.ts','index.js','tsconfig.json','lvy.config.ts','alemon.config.yaml','gitignore','src/index.ts','src/echo.ts','src/state.ts','test/plugin.test.mjs',...(card ? ['src/card.tsx','src/preview.tsx','jsxp.config.tsx','test/card.test.mjs'] : []),...(panel ? ['src/panel.ts','test/panel.test.mjs'] : [])]
for (const file of templates) {
  const content = await readFile(join(assets, file+'.tpl'),'utf8')
  files.set(file === 'gitignore' ? '.gitignore' : file,content.replace(/@@([A-Z_]+)@@/g,(_,key)=>vars[key]??(()=>{throw Error(key)})()))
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
console.log(consumer ? 'Install the plugin tarball and configure apps before npm start.' : 'Run npm install, npm run typecheck, npm test, npm start.')
console.log('If ETARGET: check the requested package version. For a stale mirror, use npm install --registry=https://registry.npmjs.org when permitted.')
