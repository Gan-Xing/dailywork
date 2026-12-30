import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { PrismaClient } from '@prisma/client'

import { hashPassword } from '../lib/auth/password'

// Only the out-of-order prerequisites need staging. Prisma sorts each batch by
// directory name. The final deploy uses the real tree, including future migrations.
const prerequisites = [
  [
    '20250213124000_add_auth_models',
    '20250305090000_remove_employee_role_and_seed_user',
    '20251202000000_update_admin_password',
  ],
  [
    '20250213120000_add_road_section',
    '20250213143000_add_road_slug',
    '20250213150000_add_phases',
    '20250224000000_add_finance_module',
    '20250228000000_expand_permissions',
    '20251111144358_init',
    '20251123230437_add_point_measure',
    '20251123234000_add_inspection_and_phase_meta',
    '20251201000000_add_user_profiles_and_fields',
    '20251222090000_add_roadmap_ideas',
    '20260123100000_add_expat_profile_fields',
    '20260315090000_add_boq_items',
  ],
  [
    '20250304120000_phase_definitions',
    '20251211_submission_entries',
  ],
]

async function bootstrap() {
  const target = process.env.DAILYWORK_BOOTSTRAP_URL
  if (!target) throw new Error('Set DAILYWORK_BOOTSTRAP_URL explicitly; no application URL is used.')
  const url = new URL(target)
  if (!['postgresql:', 'postgres:'].includes(url.protocol) || url.pathname.length < 2 ||
      url.searchParams.has('pgbouncer') || url.searchParams.has('options') ||
      url.searchParams.getAll('schema').some((schema) => schema !== 'public')) {
    throw new Error('Use a direct PostgreSQL URL for an empty database with the public schema.')
  }
  // Keep the session lock on a dedicated connection across Prisma CLI calls.
  url.searchParams.set('connection_limit', '1')
  const db = new PrismaClient({ datasourceUrl: url.toString() })
  const root = resolve('prisma')
  const stage = mkdtempSync(join(tmpdir(), 'dailywork-bootstrap-'))
  const migrations = join(stage, 'migrations')
  const migrate = (command: 'deploy' | 'status', dir: string) => {
    execFileSync(process.execPath, [
      resolve('node_modules/prisma/build/index.js'), 'migrate', command, '--schema', join(dir, 'schema.prisma'),
    ], {
      env: { ...process.env, DATABASE_URL: target, DIRECT_DATABASE_URL: target },
      stdio: 'inherit',
    })
  }
  try {
    const [lock] = await db.$queryRaw<{ acquired: boolean }[]>`
      SELECT pg_try_advisory_lock(hashtext('dailywork:bootstrap')) AS acquired
    `
    if (!lock.acquired) throw new Error('Another bootstrap is running.')
    const [check] = await db.$queryRaw<{ empty: boolean }[]>`
      SELECT current_schema() = 'public' AND NOT EXISTS (
        SELECT FROM pg_class WHERE relnamespace = 'public'::regnamespace
        UNION ALL SELECT FROM pg_type WHERE typnamespace = 'public'::regnamespace
        UNION ALL SELECT FROM pg_proc WHERE pronamespace = 'public'::regnamespace
      ) AS empty
    `
    if (!check.empty) throw new Error('Refusing to bootstrap a non-empty schema. Use migrate deploy for upgrades.')

    mkdirSync(migrations)
    copyFileSync(join(root, 'schema.prisma'), join(stage, 'schema.prisma'))
    copyFileSync(join(root, 'migrations/migration_lock.toml'), join(migrations, 'migration_lock.toml'))
    for (const batch of prerequisites) {
      for (const name of batch) {
        mkdirSync(join(migrations, name))
        copyFileSync(join(root, 'migrations', name, 'migration.sql'), join(migrations, name, 'migration.sql'))
      }
      migrate('deploy', stage)
      if (batch === prerequisites[0]) {
        // The historical seed sets a known password. Never publish a DB with it.
        const admins = await db.$queryRaw<{ id: number }[]>`
          SELECT ur."userId" AS id FROM "UserRole" ur
          JOIN "Role" r ON r.id = ur."roleId" WHERE r.name = 'Admin'
        `
        if (admins.length !== 1) throw new Error('Unexpected seed administrator count. Keep this database offline.')
        const password = process.env.DAILYWORK_BOOTSTRAP_PASSWORD || randomBytes(32).toString('hex')
        await db.$executeRaw`UPDATE "User" SET "passwordHash" = ${hashPassword(password)} WHERE id = ${admins[0].id}`
      }
    }
    migrate('deploy', root)
    migrate('status', root)
  } finally {
    await db.$disconnect()
    rmSync(stage, { recursive: true, force: true })
  }
}

bootstrap().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
