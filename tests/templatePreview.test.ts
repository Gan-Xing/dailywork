import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'

const load = createRequire(import.meta.url)

test('preview checks template permissions before reading either source', async (t) => {
  let granted = ''
  const fromDatabase = t.mock.fn(async () => ({ html: '<p>{{name}}DB</p>' }))
  const fromDisk = t.mock.fn(async () => ({ html: '<p>File</p>' }))
  const stub = (specifier: string, exports: unknown) => {
    const id = load.resolve(specifier)
    const previous = load.cache[id]
    load.cache[id] = { id, filename: id, loaded: true, exports } as NodeJS.Module
    t.after(() => { load.cache[id] = previous })
  }
  stub('../lib/server/authSession', { hasPermission: async (code: string) => code === granted })
  stub('../lib/server/templateStore', { getTemplate: fromDatabase })
  stub('../lib/documents/templateLoader', { loadBordereauTemplateFromFile: fromDisk })
  const { getTemplateHtml } = load('../app/documents/templates/actions') as typeof import('../app/documents/templates/actions')

  for (granted of ['', 'template:create']) {
    await assert.rejects(getTemplateHtml('fixture'), /缺少模板查看权限/)
    await assert.rejects(getTemplateHtml('file-bordereau'), /缺少模板查看权限/)
  }
  assert.equal(fromDatabase.mock.callCount(), 0)
  assert.equal(fromDisk.mock.callCount(), 0)
  for (granted of ['template:view', 'template:update']) {
    assert.equal(await getTemplateHtml('fixture'), '<p>&nbsp;DB</p>')
    assert.equal(await getTemplateHtml('file-bordereau'), '<p>File</p>')
  }
})
