import { Format, useEvent, useMessage } from 'alemonjs'
import { withFileQueue, writeAtomicFile } from 'alemonjs/file-storage'
import { mkdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

// Single-process example. Each plugin owns a separate data directory.
export async function increment() {
  const dir = resolve(process.env.ALEMON_EXAMPLE_DATA || 'data', '@@NAME@@')
  const file = resolve(dir, 'counter.json')
  return withFileQueue(file, async () => {
    await mkdir(dir, { recursive: true })
    let count = 0
    try {
      count = JSON.parse(await readFile(file, 'utf8')).count
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }
    if (!Number.isSafeInteger(count) || count < 0 || count >= Number.MAX_SAFE_INTEGER) throw Error('Invalid counter')
    await writeAtomicFile(file, JSON.stringify({count: count + 1}))
    return count + 1
  })
}

export default async () => {
  const [event] = useEvent({ selects: ['message.create', 'private.message.create'] })
  const [message] = useMessage()
  if (event.current.IsMaster !== true) {
    await message.send({ format: Format.create().addText('Forbidden') })
    return
  }
  const value = await increment()
  await message.send({ format: Format.create().addText(String(value)) })
}
