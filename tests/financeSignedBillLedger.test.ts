import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test from 'node:test'

import { prisma } from '../lib/prisma'
import { getFinanceLedgerCase, getFinanceLedgerInsights } from '../lib/server/financeLedgerStore'

const databaseUrl = process.env.AI_CHAT_TEST_DATABASE_URL

test('isolated Postgres: finance links only selected signed totals and preserves cash facts', { skip: !databaseUrl }, async (t) => {
  const connection = new URL(databaseUrl!)
  assert.ok(['127.0.0.1', 'localhost'].includes(connection.hostname))
  assert.equal(connection.pathname, '/dailywork_ai_test')
  assert.equal(process.env.DATABASE_URL, databaseUrl, 'The read store must use the isolated fixture database too')
  t.after(() => prisma.$disconnect())
  const token = randomUUID()
  const name = `finance-fixture-${token}`
  // The trigger forbids deleting signed bills. Abort the entire fixture instead.
  const rollback = new Error('Rollback finance fixture')
  await prisma.$transaction(async (tx) => {
    const project = await tx.project.create({ data: { name } })
    const user = await tx.user.create({ data: { username: name, passwordHash: 'not-a-login' } })
    const file = await tx.fileAsset.create({ data: {
      category: 'measurement', storageKey: `fixture-only/${token}.pdf`, bucket: 'fixture-only',
      originalName: 'signed-fixture.pdf', mimeType: 'application/pdf', size: 1,
    } })
    const ledger = await tx.financeLedgerCase.create({ data: {
      projectId: project.id, periodIndex: 1, accountAmount: '9999999999999999.12', invoiceAmount: 321, chequeAmount: 100,
    } })
    const base = {
      projectId: project.id, periodIndex: 1, status: 'SIGNED' as const, signedPdfFileId: file.id,
      grossHt: '9999999999999999.1234567890', netHt: '9999999999999999.1234567890', vatAmount: 0,
      linesJson: [], adjustmentsJson: [], summaryJson: {}, sourceJson: {}, changeReason: 'Fixture verification',
      createdById: user.id, verifiedById: user.id, verifiedAt: new Date(),
    }
    const selected = await tx.boqBillRevision.create({ data: {
      ...base, revision: 2, isCurrent: true, netTtc: '9999999999999999.1234567890', contentSha256: 'b'.repeat(64),
    } })
    await tx.boqBillRevision.create({ data: { ...base, revision: 1, netTtc: '555', contentSha256: 'a'.repeat(64) } })
    const linked = await getFinanceLedgerCase(ledger.id, tx)
    assert.equal(linked.currentSignedBill?.id, selected.id)
    assert.equal(linked.currentSignedBill?.netTtc, '9999999999999999.123456789')
    assert.equal(linked.currentSignedBill?.ledgerDifference, '0.003456789')
    assert.equal(linked.invoiceAmount, 321)
    assert.equal(linked.chequeAmount, 100)
    const insights = await getFinanceLedgerInsights({ projectIds: [project.id] }, tx)
    assert.equal(insights.summary.totalSignedBillNetTtc, '9999999999999999.123456789')
    assert.equal(insights.summary.signedBillCaseCount, 1)
    const unchanged = await tx.financeLedgerCase.findUniqueOrThrow({ where: { id: ledger.id } })
    assert.equal(unchanged.accountAmount?.toFixed(), '9999999999999999.12')
    assert.equal(unchanged.invoiceAmount?.toFixed(), '321')
    assert.equal(unchanged.chequeAmount?.toFixed(), '100')
    throw rollback
  }).catch((error) => {
    if (error !== rollback) throw error
  })
  assert.equal(await prisma.project.count({ where: { name } }), 0)
})
