import { expect, test } from 'vitest'
import { localHost } from '../src/local.js'
import { newGame } from '../src/game.js'
import { saveGame } from '../src/snapshot.js'

test('a fresh host resumes a private handoff and keeps the saved turn independent', async () => {
  const original = localHost(saveGame(newGame(() => 0)))
  await original.session.move('runner', 2)
  await original.session.move('scout', 3)
  const handoff = await original.session.move('runner', 8)
  const snapshot = original.save()
  const resumed = localHost(snapshot)
  expect(resumed.session).not.toHaveProperty('save')
  expect(await resumed.session.read()).toEqual(handoff)
  const scout = await resumed.session.read('scout')
  expect(scout).toMatchObject({ round: 2, active: 'scout', boosts: 1 })
  expect(scout.players).toEqual({ scout: 3 })
  expect(scout).not.toHaveProperty('privateRoute')
  expect(scout.history.at(-1)).toEqual({ actor: 'runner', round: 2, zone: 'market' })

  await expect(resumed.session.move('runner', 9)).rejects.toMatchObject({ code: 'WRONG_TURN' })
  await expect(resumed.session.move('scout', 3)).rejects.toMatchObject({ code: 'INVALID_TARGET' })
  expect(resumed.save()).toBe(snapshot)
  const end = await resumed.session.move('scout', 8)
  expect(end.winner).toBe('scout')
  expect(original.save()).toBe(snapshot)
  expect(await original.session.move('scout', 8)).toEqual(end)
  const finished = localHost(resumed.save())
  expect(await finished.session.read()).toEqual(end)
  await expect(finished.session.move('scout', 9)).rejects.toMatchObject({ code: 'GAME_OVER' })
  expect(finished.save()).toBe(resumed.save())
})

test('the host rejects incompatible rules, illegal moves and moves after capture', () => {
  const saved = JSON.parse(saveGame(newGame(() => 0)))
  for (const changes of [
    { rules: '{}' },
    { start: 10 },
    { targets: [10] },
    { targets: [2, 3, 8, 8, 9] },
    { targets: [2, 3, 8, 8], winner: 'runner' }
  ]) {
    expect(() => localHost(JSON.stringify({ ...saved, ...changes }))).toThrow('Invalid game snapshot')
  }
})

test('different private routes with identical clues give identical scout views after restore', async () => {
  async function follow(random, first, second) {
    const host = localHost(saveGame(newGame(random)))
    await host.session.move('runner', first)
    await host.session.move('scout', 9)
    const handoff = await host.session.move('runner', second)
    const { session } = localHost(host.save())
    const scout = await session.read('scout')
    await session.move('scout', 10)
    const runner = await session.read('runner')
    return { handoff, scout, runner }
  }

  const west = await follow(() => 0, 2, 8)
  const east = await follow(() => 0.25, 5, 11)
  expect(west.handoff).toStrictEqual(east.handoff)
  expect(west.scout).toStrictEqual(east.scout)
  expect(west.runner.players.runner).toBe(8)
  expect(east.runner.players.runner).toBe(11)
})
