import { expect, test, vi } from 'vitest'
import { newGame, play } from '../src/game.js'

vi.mock('../src/config.js', () => ({
  gameConfig: {
    roundLimit: 1,
    initialBoosts: 1,
    runnerStarts: [6, 13],
    scoutStart: 4
  }
}))

test('opening positions, boost supply and end of play follow the configuration', () => {
  expect(newGame(() => 0).players).toEqual({ runner: 6, scout: 4 })
  const state = newGame(() => 0.99)
  expect(state.players).toEqual({ runner: 13, scout: 4 })
  expect(state.boosts).toBe(1)
  const afterRunner = play(state, 'runner', 14)
  expect(afterRunner.winner).toBeNull()
  const end = play(afterRunner, 'scout', 2)
  expect(end).toMatchObject({ round: 1, boosts: 0, winner: 'runner' })
})
