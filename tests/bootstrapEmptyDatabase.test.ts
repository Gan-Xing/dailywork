import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import { PrismaClient } from '@prisma/client'
import { NextRequest } from 'next/server'

import { verifyPassword } from '../lib/auth/password'

const target = process.env.DAILYWORK_BOOTSTRAP_TEST_URL
const run = (env: NodeJS.ProcessEnv) => spawnSync(
  process.execPath, ['--import', 'tsx', 'scripts/bootstrapEmptyDatabase.ts'],
  { env, encoding: 'utf8', timeout: 120_000 },
)

test('bootstrap never defaults to the application connection', () => {
  const result = run({ PATH: process.env.PATH, NODE_ENV: 'test', DATABASE_URL: 'invalid', DIRECT_DATABASE_URL: 'invalid' })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /Set DAILYWORK_BOOTSTRAP_URL explicitly/)
})

test('fresh Postgres preserves migration history and guards against reinitialization', { skip: !target }, async (t) => {
  const url = new URL(target!)
  assert.ok(['localhost', '127.0.0.1'].includes(url.hostname))
  assert.equal(url.pathname, '/dailywork_bootstrap_test')
  const password = randomBytes(32).toString('hex')
  const env = { ...process.env, DAILYWORK_BOOTSTRAP_URL: target, DAILYWORK_BOOTSTRAP_PASSWORD: password }
  const first = run(env)
  assert.equal(first.status, 0, first.stderr)
  const db = new PrismaClient({ datasourceUrl: target })
  t.after(() => db.$disconnect())

  const applied = await db.$queryRaw<{ migration_name: string; checksum: string }[]>`
    SELECT migration_name, checksum FROM "_prisma_migrations"
    WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL
  `
  const expected = readdirSync('prisma/migrations', { withFileTypes: true }).filter((entry) => entry.isDirectory())
  assert.equal(applied.length, expected.length)
  for (const { name } of expected) {
    const sql = readFileSync(`prisma/migrations/${name}/migration.sql`)
    assert.equal(applied.find((row) => row.migration_name === name)?.checksum,
      createHash('sha256').update(sql).digest('hex'), name)
  }
  const triggers = await db.$queryRaw<{ tgname: string }[]>`
    SELECT tgname FROM pg_trigger WHERE NOT tgisinternal AND tgenabled IN ('O', 'A')
  `
  for (const name of ['BoqBillRevision_immutable', 'BoqBillRevisionEvent_append_only',
    'BoqWorkEvent_append_only', 'BoqWorkAllocation_append_only']) {
    assert.ok(triggers.some((row) => row.tgname === name), name)
  }
  const admin = await db.user.findFirstOrThrow({ where: { roles: { some: { role: { name: 'Admin' } } } } })
  assert.ok(verifyPassword(password, admin.passwordHash))
  const second = run({ ...env, DAILYWORK_BOOTSTRAP_PASSWORD: randomBytes(32).toString('hex') })
  assert.equal(second.status, 1)
  assert.match(second.stderr, /non-empty schema/)
  const unchanged = await db.user.findUniqueOrThrow({ where: { id: admin.id } })
  assert.ok(verifyPassword(password, unchanged.passwordHash))

  await t.test('member deletion preserves supervisor logs at both API and FK boundaries', async (t) => {
    const load = createRequire(import.meta.url)
    for (const [specifier, exports] of [
      ['../lib/prisma', { prisma: db }],
      ['../lib/server/authSession', { hasPermission: async () => true }],
    ] as const) {
      const id = load.resolve(specifier)
      const previous = load.cache[id]
      load.cache[id] = { id, filename: id, loaded: true, exports } as NodeJS.Module
      t.after(() => { load.cache[id] = previous })
    }
    const { DELETE } = load('../app/api/members/[id]/route') as typeof import('../app/api/members/[id]/route')
    const user = await db.user.create({ data: { username: 'fixture-supervisor', passwordHash: 'not-a-login' } })
    const remove = () => DELETE(new NextRequest('http://localhost/api/members/' + user.id, { method: 'DELETE' }), {
      params: Promise.resolve({ id: String(user.id) }),
    })
    const log = await db.leaderDailyLog.create({ data: {
      logDate: new Date(), supervisorId: user.id, supervisorName: 'Fixture', contentRaw: 'fixture only',
    } })
    const blocked = await remove()
    assert.equal(blocked.status, 409)
    assert.equal((await blocked.json()).code, 'MEMBER_HAS_LEADER_LOGS')
    // PostgreSQL 18 reports RESTRICT as 23001; earlier versions report 23503.
    await assert.rejects(db.$executeRaw`DELETE FROM "User" WHERE id = ${user.id}`, /LeaderDailyLog_supervisorId_fkey/)
    assert.ok(await db.leaderDailyLog.findUnique({ where: { id: log.id } }))
    await db.leaderDailyLog.delete({ where: { id: log.id } })
    assert.equal((await remove()).status, 200)
    assert.equal(await db.user.findUnique({ where: { id: user.id } }), null)
  })
})
