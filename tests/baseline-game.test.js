import { expect, test } from 'vitest'
import { chooseMove } from '../src/baseline.js'
import { gameConfig } from '../src/config.js'
import { newGame } from '../src/game.js'
import { localHost } from '../src/local.js'
import { saveGame } from '../src/snapshot.js'

async function simulate(snapshot) {
  const { session, save } = localHost(snapshot)
  let handoff = await session.read()
  for (let turn = 0; !handoff.winner && turn < 2 * gameConfig.roundLimit; turn++) {
    const { active } = handoff
    const input = await session.read(active)
    if (active === 'scout') expect(input.players).not.toHaveProperty('runner')
    expect(input).not.toHaveProperty('privateRoute')
    const id = chooseMove(input)
    expect(input.moves.map(move => move.id)).toContain(id)
    handoff = await session.move(active, id)
  }
  expect(['runner', 'scout']).toContain(handoff.winner)
  expect(chooseMove(handoff)).toBeNull()
  return save()
}

test.each(gameConfig.runnerStarts)('both agents finish reproducibly from station %i', async start => {
  const starts = gameConfig.runnerStarts
  const initial = newGame(() => (starts.indexOf(start) + 0.5) / starts.length)
  const snapshot = saveGame(initial)
  const first = await simulate(snapshot)
  expect(await simulate(snapshot)).toBe(first)
})
