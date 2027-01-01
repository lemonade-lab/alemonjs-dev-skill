import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('../', import.meta.url))
const read = path => readFileSync(path, 'utf8')
const json = path => JSON.parse(read(resolve(root, path)))
const market = json('.agents/plugins/marketplace.json')
assert.equal(market.plugins.length, 1)
const entry = market.plugins[0]
const plugin = resolve(root, entry.source.path)
const manifest = json(resolve(plugin, '.codex-plugin/plugin.json'))
assert.equal(entry.name, manifest.name)
const skills = resolve(plugin, manifest.skills)
const name = 'alemons-dev-standards'
assert.deepEqual(readdirSync(skills).filter(x => !x.startsWith('.')), [name])
const dir = resolve(skills, name)
const main = read(resolve(dir, 'SKILL.md'))
assert.ok(main.includes('name: ' + name + '\n'))
assert.equal(manifest.interface.displayName, 'alemonjs通用开发和工程规范')
assert.ok(main.includes('# ' + manifest.interface.displayName + '\n'))
assert.ok(read(resolve(dir, 'agents/openai.yaml')).includes(manifest.interface.displayName))
const refs = readdirSync(resolve(dir, 'references')).filter(f => f.endsWith('.md'))
for (const ref of refs) assert.ok(main.includes('references/' + ref), ref)
for (const path of ['README.md', ...['SKILL.md', ...refs.map(f => 'references/' + f)].map(f => resolve(dir, f))]) {
  const file = resolve(root, path)
  assert.doesNotMatch(read(file), /(?:\/Users\/|\/home\/|[A-Za-z]:\\Users\\)/, 'Local path in ' + file)
  for (const [,link] of read(file).matchAll(/\]\(([^)#]+)\)/g)) {
    if (!link.includes('://')) assert.ok(existsSync(resolve(dirname(file), link)), link)
  }
}
for (const script of ['check-console', 'bench-router', 'check-runtime', 'check-lifecycle', 'inspect-project', 'init-project', 'api']) {
  execFileSync(process.execPath, ['--check', resolve(dir, 'scripts', script + '.mjs')])
}
console.log(manifest.name, manifest.version, '1 skill,', refs.length, 'references, links OK')

// Exercise project generation offline. Never install or run generated dependencies here.
const { mkdtempSync, rmSync } = await import('node:fs')
const { tmpdir } = await import('node:os')
const scratch = mkdtempSync(resolve(tmpdir(), 'alemon-template-check-'))
try {
  const create = resolve(dir, 'scripts/init-project.mjs')
  const generate = (...args) => execFileSync(process.execPath,[create,...args],{stdio:'pipe'})
  for (const flags of [[], ['--host'], ['--panel'], ['--jsxp'], ['--jsxp','--panel'], ['--console'], ['--jsxp','--console']]) {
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
  console.log('7 application variants and clean consumer OK, nonempty targets protected')
} finally {
  rmSync(scratch,{recursive:true,force:true})
}
