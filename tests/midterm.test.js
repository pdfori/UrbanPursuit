import { expect, test } from 'vitest'
import { newGame, play, view } from '../src/game.js'

const scenarios = [
  [0, 1, 2, 3, 8, 1],
  [0.25, 6, 5, 3, 4, 1],
  [0.5, 13, 14, 3, 8, 1],
  [0.75, 18, 17, 11, 16, 2]
]

test.each(scenarios)('demo draw %s starts at station %i', (draw, start, first, scout, end, boosts) => {
  const initial = newGame(() => draw)
  expect(initial.players.runner).toBe(start)
  expect(() => play(initial, 'runner', 10)).toThrow('Invalid move')
  expect(initial).toEqual(newGame(() => draw))

  const afterFirst = play(initial, 'runner', first)
  const roundTwo = play(afterFirst, 'scout', scout)
  expect(roundTwo).toMatchObject({ round: 2, boosts, winner: null })
  const beforeCapture = play(roundTwo, 'runner', end)
  for (const state of [afterFirst, beforeCapture]) {
    expect(view(state, 'scout').players).toEqual({ scout: state.players.scout })
    expect(view(state).moves).toEqual([])
  }

  const result = play(beforeCapture, 'scout', end)
  expect(result).toMatchObject({ round: 2, boosts, winner: 'scout' })
  expect(view(result).players).toEqual({ runner: end, scout: end })
  expect(view(result, 'scout').moves).toEqual([])
})
