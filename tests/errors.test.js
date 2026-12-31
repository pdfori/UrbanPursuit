import { expect, test } from 'vitest'
import { newGame, play } from '../src/game.js'
import { limit } from '../src/turns.js'

function expectRejected(state, actor, id, code) {
  const before = structuredClone(state)
  expect(() => play(state, actor, id)).toThrow(expect.objectContaining({ code }))
  expect(state).toStrictEqual(before)
}

test('rejects invalid targets without consuming a turn or boost', () => {
  const start = newGame(() => 0)
  for (const id of [1, 3, 99, '2', null, undefined]) {
    expectRejected(start, 'runner', id, 'INVALID_TARGET')
  }
  const state = play(start, 'runner', 2)
  expectRejected(state, 'scout', 1, 'INVALID_TARGET')
  const next = play(state, 'scout', 3)
  expect(next.boosts).toBe(start.boosts - 1)
  expect(next.history).toHaveLength(2)
})

test('checks turn before target and allows the correct player to continue', () => {
  const start = newGame(() => 0)
  expectRejected(start, 'scout', 9, 'WRONG_TURN')
  const state = play(start, 'runner', 2)
  expectRejected(state, 'runner', 99, 'WRONG_TURN')
  expect(play(state, 'scout', 9)).toMatchObject({ active: 'runner', round: 2 })
})

test.each(['runner', 'scout'])('game over takes priority after a %s win', winner => {
  let state = newGame(() => 0)
  if (winner === 'scout') {
    state = play(state, 'runner', 2)
    state = play(state, 'scout', 3)
    state = play(state, 'runner', 8)
    state = play(state, 'scout', 8)
  } else {
    for (let round = 1; round <= limit; round++) {
      state = play(state, 'runner', round % 2 ? 2 : 1)
      state = play(state, 'scout', round % 2 ? 9 : 10)
    }
  }
  expect(state.winner).toBe(winner)
  for (const actor of ['runner', 'scout']) {
    expectRejected(state, actor, 99, 'GAME_OVER')
  }
})
