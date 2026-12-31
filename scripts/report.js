import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { scenarios } from './scenarios.js'
import { validate } from '../src/validate.js'

const cases = scenarios()
assert.equal(cases.length, 24)
for (const mode of ['attempts', 'plain', 'schema']) {
  const file = join(process.argv[2], mode + '.jsonl')
  const rows = readFileSync(file, 'utf8').trim().split(/\r?\n/).map(line => JSON.parse(line))
  assert.equal(rows.length, 3 * cases.length)
  const counts = {}
  let fencedLegal = 0
  let selfCapture = 0
  for (const [index, row] of rows.entries()) {
    const { name, view } = cases[index % cases.length]
    assert.equal(row.name, name)
    assert.equal(row.trial, 1 + Math.floor(index / cases.length))
    // T16 allowed entering the scout station. Use the recorded legal list for historical runs.
    assert.deepEqual(row.legal.filter(id => id !== view.players.scout), view.moves.map(move => move.id))
    const archived = { moves: row.legal.map(id => ({ id })) }
    if (!['timeout', 'runtime_error'].includes(row.status)) {
      const result = validate(row.text, archived)
      assert.equal(result.status, row.status)
      assert.equal(result.id, row.id)
    }
    counts[row.status] = (counts[row.status] ?? 0) + 1
    const wrapped = row.text?.match(/^`{3}json\s*([^\n]+)\s*`{3}$/)
    if (wrapped && validate(wrapped[1], archived).status === 'ok') fencedLegal++
    if (row.status === 'ok' && row.id === view.players.scout) selfCapture++
  }
  const times = rows.map(row => row.ms).sort((a, b) => a - b)
  console.log(mode, { counts, fencedLegal, selfCapture, load: rows[0].loadMs,
    first: rows[0].ms, median: (times[35] + times[36]) / 2,
    p95: times[Math.ceil(times.length * 0.95) - 1], max: times.at(-1) })
}
