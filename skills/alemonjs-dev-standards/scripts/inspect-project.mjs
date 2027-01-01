// Read only the package manifest and first-party source. Never load plugin code or configuration.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { resolve, relative, join, basename } from 'node:path'
import { createRequire } from 'node:module'
const args = process.argv.slice(2)
const root = resolve(args.find(a => !a.startsWith('--')) ?? '.')
const workspace = args.includes('--workspace')
const read = file => readFileSync(file, 'utf8')
const json = file => JSON.parse(read(file))
const entries = dir => readdirSync(dir, { withFileTypes: true }).sort((a,b) => a.name.localeCompare(b.name))
function* sources(dir) {
  if (!existsSync(dir)) return
  for (const e of entries(dir)) {
    const file = join(dir, e.name)
    if (e.isDirectory() && !['node_modules', 'vendor', 'dist', 'coverage', '.git'].includes(e.name)) yield* sources(file)
    if (e.isFile() && /\.[cm]?[jt]sx?$/.test(e.name) && !/\.d\.ts$/.test(e.name)) yield file
  }
}
const detectors = {
  entry: /\bdefineChildren\s*\(/,
  router: /\bRouter\.create\s*\(/,
  middleware: /\bmiddlewareRouter\b/,
  http: /\bkoaRouter\b/,
  expose: /\bExpose\.create\s*\(/,
  message: /\buseMessage\s*\(/,
  format: /\bFormat\.create\s*\(/,
  media: /\buseMedia\s*\(/,
  context: /\bcreateContext\s*\(/,
  route: /\buseRoute\s*\(/,
  resources: /\btrackResource\s*\(/,
  render: /\brenderComponentIsHtmlToBuffer\b/,
  timers: /\b(?:setCron|setInterval)\s*\(/,
  dispose: /\bonDispose\s*\(/,
  testing: /['"]alemonjs\/testing['"]/
}
function inspect(dir) {
  const manifest = join(dir, 'package.json')
  if (!existsSync(manifest)) return
  const pkg = json(manifest)
  const evidence = {}
  for (const folder of ['src', 'test', 'tests']) {
    const base = join(dir, folder)
    if (!existsSync(base) || !statSync(base).isDirectory()) continue
    for (const file of sources(base)) {
      const text = read(file)
      for (const [key, pattern] of Object.entries(detectors)) {
        if (folder !== 'src' && key !== 'testing') continue
        if (!evidence[key] && pattern.test(text)) evidence[key] = relative(dir, file)
      }
    }
  }
  const deps = ['peerDependencies','devDependencies','dependencies','optionalDependencies'].filter(k => pkg[k]?.alemonjs)
  if (workspace && !deps.length && !evidence.entry) return
  const req = createRequire(manifest)
  const versions = {}
  for (const name of ['alemonjs','lvyjs','jsxp']) {
    const path = req.resolve.paths(name)?.map(p => join(p,name,'package.json')).find(existsSync)
    if (path) versions[name] = json(path).version
  }
  return {
    directory: basename(dir), name: pkg.name, main: pkg.main, versions, deps,
    web: pkg.alemonjs?.web?.root, scripts: Object.keys(pkg.scripts ?? {}),
    evidence
  }
}
const dirs = workspace ? entries(root).filter(e => e.isDirectory() && !e.name.startsWith('.') && e.name !== 'node_modules').map(e => join(root,e.name)) : [root]
const projects = dirs.map(inspect).filter(Boolean)
if (!projects.length) throw new Error('No matching package.json found in the selected scope')
if (args.includes('--json')) console.log(JSON.stringify(projects, null, 2))
else {
  for (const p of projects) {
    console.log([p.directory, p.name, p.main, p.versions.alemonjs ?? '?', p.web ?? '-', Object.keys(p.evidence).join(',')].join(' | '))
    if (!workspace) {
      console.log('Versions', p.versions, 'Framework declarations', p.deps)
      console.log('Scripts', p.scripts.join(', '))
      for (const [key, path] of Object.entries(p.evidence)) console.log(key, path)
    }
  }
  const count = fn => projects.filter(fn).length
  console.log('Packages',projects.length, 'web.root',count(p => p.web), 'peer',count(p => p.deps.includes('peerDependencies')))
  console.log('Source hints only:',Object.keys(detectors).map(k => k+'='+count(p => p.evidence[k])).join(' '))
}
