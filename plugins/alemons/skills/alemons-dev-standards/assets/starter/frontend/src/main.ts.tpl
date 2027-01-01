const title = document.querySelector<HTMLInputElement>('#title')!
const statusLine = document.querySelector<HTMLElement>('#status')!
const save = document.querySelector<HTMLButtonElement>('#save')!
const reloadButton = document.querySelector<HTMLButtonElement>('#reload')!
const url = new URL('./api/settings', document.baseURI)
let revision: number | undefined
let generation = 0

function clearView() {
  generation++
  title.value = ''
  revision = undefined
  title.disabled = save.disabled = true
}

async function request(write = false) {
  if (write && (revision === undefined || title.disabled || !title.value.trim())) return
  const id = ++generation
  save.disabled = title.disabled = reloadButton.disabled = true
  statusLine.textContent = write ? '正在保存…' : '正在加载…'
  try {
    const response = await fetch(url, {
      method: write ? 'POST' : 'GET',
      credentials: 'same-origin', cache: 'no-store', redirect: 'error',
      ...(write ? { headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: title.value.trim(), revision }) } : {})
    })
    if (id !== generation) return
    if (response.status === 401 || response.status === 403) {
      clearView()
      reloadButton.disabled = false
      statusLine.textContent = response.status === 401 ? '请回到控制台重新登录' : '当前操作未获授权'
      return
    }
    if (response.status === 409) {
      revision = undefined
      statusLine.textContent = '配置已变更，请重新读取后再修改'
      return
    }
    if (!response.ok) throw Error('Request failed')
    const data = await response.json()
    if (id !== generation) return
    if (typeof data.title !== 'string' || !Number.isSafeInteger(data.revision)) throw Error('Invalid response')
    revision = data.revision
    title.value = data.title
    statusLine.textContent = (write ? '已保存' : '已读取') + ' · 版本 ' + revision
  } catch {
    if (id !== generation) return
    revision = undefined
    statusLine.textContent = write ? '保存结果未知，请重新读取核对' : '读取失败，请重试'
  } finally {
    if (id === generation) {
      save.disabled = title.disabled = revision === undefined
      reloadButton.disabled = false
    }
  }
}

document.querySelector('form')!.addEventListener('submit', event => {
  event.preventDefault()
  void request(true)
})
reloadButton.addEventListener('click', () => void request())
window.addEventListener('pagehide', clearView)
window.addEventListener('pageshow', event => { if (event.persisted) void request() })
void request()
export {}
