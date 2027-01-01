import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { resolve, dirname, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('../', import.meta.url))
const read = path => readFileSync(path, 'utf8')
const json = path => JSON.parse(read(resolve(root, path)))
const skills = resolve(root, 'skills')
const framework = 'alemonjs'
const name = framework + '-dev-standards'
assert.deepEqual(readdirSync(skills).filter(x => !x.startsWith('.')), [name])
const dir = resolve(skills, name)
const main = read(resolve(dir, 'SKILL.md'))
const header = main.match(/^---\nname: ([a-z0-9-]+)\ndescription: ([^\n]+)\n---\n/)
assert.ok(header, 'Expected skill name and description')
assert.equal(header[1],name)
assert.ok(name.length <= 64 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(name))
assert.ok(header[2].trim() && header[2].length <= 1024)
const title = 'alemonjs通用开发和工程规范'
assert.ok(main.includes('# ' + title + '\n'))
for (const folder of ['references','assets','scripts']) assert.ok(readdirSync(resolve(dir,folder)).length)
if (process.argv.includes('--codex')) {
  const market = json('.agents/plugins/marketplace.json')
  const entry = market.plugins.find(p=>p.name===framework)
  assert.ok(entry)
  assert.ok(read(resolve(root,'README.md')).includes('codex plugin add '+framework+'@'+market.name))
  const plugin = resolve(root,entry.source.path)
  const manifest = json(resolve(plugin,'.codex-plugin/plugin.json'))
  assert.equal(entry.name,manifest.name)
  assert.equal(manifest.interface.displayName,title)
  assert.equal(resolve(plugin,manifest.skills),dir)
  console.log('Codex',manifest.name,manifest.version,'OK')
}
const refs = readdirSync(resolve(dir, 'references')).filter(f => f.endsWith('.md'))
for (const ref of refs) assert.ok(main.includes('references/' + ref), ref)
for (const path of ['README.md', ...['SKILL.md', ...refs.map(f => 'references/' + f)].map(f => resolve(dir, f))]) {
  const file = resolve(root, path)
  assert.doesNotMatch(read(file), /(?:\/Users\/|\/home\/|[A-Za-z]:\\Users\\)/, 'Local path in ' + file)
  for (const [,link] of read(file).matchAll(/\]\(([^)#]+)\)/g)) {
    if (link.includes('://')) continue
    const target = resolve(dirname(file), link)
    if (path !== 'README.md') assert.ok(target.startsWith(dir + sep), 'Link outside skill: ' + link)
    assert.ok(existsSync(target), link)
  }
}
for (const script of ['check-console', 'bench-router', 'check-runtime', 'check-lifecycle', 'inspect-project', 'init-project', 'api']) {
  execFileSync(process.execPath, ['--check', resolve(dir, 'scripts', script + '.mjs')])
}
console.log(name, '1 skill,', refs.length, 'references, links OK')

// Exercise project generation offline. Never install or run generated dependencies here.
const { mkdtempSync, rmSync } = await import('node:fs')
const { tmpdir } = await import('node:os')
const scratch = mkdtempSync(resolve(tmpdir(), 'alemonjs-template-check-'))
try {
  const create = resolve(dir, 'scripts/init-project.mjs')
  const generate = (...args) => execFileSync(process.execPath,[create,...args],{stdio:'pipe'})
  for (const flags of [[], ['--host'], ['--panel'], ['--jsxp'], ['--jsxp','--panel'], ['--console'], ['--jsxp','--console'], ['--no-commands'], ['--no-commands','--jsxp'], ['--no-commands','--console'], ['--host','--panel','--no-commands']]) {
    const target = resolve(scratch, flags.join('-') || 'plugin')
    generate(target,...flags)
    const manifest = read(resolve(target,'package.json'))
    const project = JSON.parse(manifest)
    assert.equal(Boolean(project.peerDependencies?.alemonjs), !flags.includes('--host'))
    assert.equal(Boolean(project.dependencies.jsxp), flags.includes('--jsxp'))
    assert.equal(Boolean(project.dependencies['koa-router']), flags.includes('--panel') || flags.includes('--console'))
    assert.equal(project.alemonjs?.web?.root,flags.includes('--console') ? 'dist' : undefined)
    if (flags.includes('--console')) {
      assert.ok(project.files.includes('dist'))
      assert.ok(existsSync(resolve(target,'frontend/index.html')))
      assert.ok(project.dependencies['@koa/bodyparser'])
    }
    if (flags.includes('--no-commands')) {
      assert.doesNotMatch(read(resolve(target,'src/index.ts')), /commands.use|import\(/)
      for (const file of ['src/echo.ts','src/preview.tsx','src/card.tsx','src/state.ts','test/card.test.mjs'])
        assert.ok(!existsSync(resolve(target,file)))
      assert.ok(existsSync(resolve(target,'test/empty.test.mjs')))
    }
    assert.ok(existsSync(resolve(target,'.gitignore')))
    for (const file of readdirSync(target,{recursive:true,withFileTypes:true})) {
      if (file.isFile()) assert.doesNotMatch(read(resolve(file.parentPath,file.name)), /@@[A-Z_]+@@/)
    }
    assert.throws(()=>generate(target),/Target is not empty/)
    assert.equal(read(resolve(target,'package.json')),manifest)
  }
  const host = resolve(scratch,'consumer')
  generate(host,'--consumer','--name=test-host')
  const consumer = JSON.parse(read(resolve(host,'package.json')))
  assert.equal(consumer.main,undefined)
  assert.equal(consumer.scripts.start,'node index.js')
  assert.equal(existsSync(resolve(host,'src')),false)
  assert.throws(()=>generate(resolve(scratch,'invalid'),'--consumer','--panel'),/--consumer/)
  for (const flag of ['--consumer','--host','--panel']) assert.throws(()=>generate(resolve(scratch,'invalid'),flag,'--console'),/--consumer|--console/)
  assert.throws(()=>generate(resolve(scratch,'invalid'),'--consumer','--no-commands'),/--consumer/)
  console.log('11 application variants and clean consumer OK, nonempty targets protected')
} finally {
  rmSync(scratch,{recursive:true,force:true})
}
