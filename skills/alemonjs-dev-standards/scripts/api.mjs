// Read the consuming project's TypeScript declarations without importing its application.
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { existsSync } from 'node:fs'
const req = createRequire(resolve('package.json'))
const args = process.argv.slice(2)
const entryName = args.find(a => a.startsWith('--from='))?.slice(7) ?? 'alemonjs'
if (entryName !== 'jsxp' && !/^alemonjs(?:\/[a-z0-9-]+)*$/.test(entryName)) throw Error('Expected an ALemonJS package export or jsxp')
const full = args.includes('--full')
const [symbol, ...members] = args.filter(a => a !== '--full' && !a.startsWith('--from='))
if (args.includes('--help')) {
  console.log('node api.mjs [--from=alemonjs/testing | --from=jsxp] [--full] [--all | --types | symbol [member ...]]')
  process.exit(0)
}
let ts
try { ts = req('typescript') } catch { throw Error('Run in a project with TypeScript and ALemonJS installed.') }
const options = { module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, target: ts.ScriptTarget.ESNext, skipLibCheck: true, strict: true, noEmit: true, types: [] }
const resolved = ts.resolveModuleName(entryName, resolve('src/index.ts'), options, ts.sys).resolvedModule
const entry = resolved?.resolvedFileName
if (!entry || !existsSync(entry)) throw Error('Cannot resolve '+entryName+' types from the current project')
const program = ts.createProgram([entry],options)
const checker = program.getTypeChecker()
const file = program.getSourceFile(entry)
const exports = checker.getExportsOfModule(checker.getSymbolAtLocation(file))
const lookup = sym => sym.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(sym) : sym
const names = exports.filter(s => lookup(s).flags & ts.SymbolFlags.Value).map(s => s.name).sort()
const version = resolved.packageId?.version ?? 'unknown'
console.log(entryName, version, entry)
if (symbol === '--types') {
  console.log(exports.filter(s => lookup(s).flags & ts.SymbolFlags.Type).map(s => s.name).sort().join(' '))
} else if (!symbol || symbol === '--all') {
  console.log(names.filter(n => symbol || /^use[A-Z]/.test(n)).join(' '))
} else {
  const exp = exports.find(s => s.name === symbol)
  if (!exp) throw Error('Missing export: '+symbol)
  const s = lookup(exp)
  const typeOnly = !names.includes(symbol)
  const type = typeOnly ? checker.getDeclaredTypeOfSymbol(s) : checker.getTypeOfSymbolAtLocation(s,s.valueDeclaration ?? file)
  const show = (value,limit = 1200) => console.log(full || value.length <= limit ? value : value.slice(0,limit)+' … [--full]')
  const flags = ts.TypeFormatFlags.NoTruncation
  const signatures = type.getCallSignatures()
  const sig = x => checker.signatureToString(x, file, flags)
  const result = typeOnly ? type : signatures[0]?.getReturnType() ?? type
  const object = checker.isTupleType(result) ? checker.getTypeArguments(result)[0] : result
  const visible = m => m && !m.name.startsWith('#') && !m.declarations?.some(d =>
    ts.getCombinedModifierFlags(d) & (ts.ModifierFlags.Private | ts.ModifierFlags.Protected))
  const instance = type.getConstructSignatures()[0]?.getReturnType()
  if (members.length) {
    let receiver = object
    for (const [index, member] of members.entries()) {
      const staticField = receiver.getProperties().find(f => f.name === member)
      const field = staticField ?? (index === 0 ? instance?.getProperty(member) : undefined)
      if (!visible(field)) {
        const keys = receiver.getProperties().filter(visible).map(m => m.name)
        throw Error('Missing member: '+member+'. Available: '+keys.slice(0,40).join(', '))
      }
      const t = checker.getTypeOfSymbolAtLocation(field,field.valueDeclaration ?? file)
      if (index === members.length - 1) {
        show(members.join('.')+' '+checker.typeToString(t,file,flags))
      } else {
        const returned = t.getCallSignatures()[0]?.getReturnType() ?? t
        receiver = checker.getNonNullableType(checker.getAwaitedType(returned) ?? returned)
        if (checker.isTupleType(receiver)) receiver = checker.getTypeArguments(receiver)[0]
      }
    }
  } else if (typeOnly) {
    const fields = type.getProperties().filter(visible)
    let detail = checker.typeToString(type,file,flags | ts.TypeFormatFlags.InTypeAlias)
    if (detail.startsWith(symbol) && fields.length) {
      detail = fields.map(m => {
        const field = checker.getTypeOfSymbolAtLocation(m,m.valueDeclaration ?? file)
        return m.name+(m.flags & ts.SymbolFlags.Optional ? '?' : '')+': '+checker.typeToString(field,file,flags)
      }).join('\n')
    }
    show(detail)
  } else {
    for (const signature of signatures) {
      const text = sig(signature)
      show(symbol+text,420)
    }
    const members = object.getProperties().filter(visible).map(m=>m.name)
    if (members.length && !(object.flags & ts.TypeFlags.Primitive)) show('Members: '+members.join(' '))
    if (type.getConstructSignatures().length) console.log('Instance:',instance.getProperties().filter(visible).map(m=>m.name).join(' '))
  }
}
