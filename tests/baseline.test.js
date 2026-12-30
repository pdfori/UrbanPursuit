import { expect, test } from 'vitest'
import { chooseMove } from '../src/baseline.js'
import { newGame, play, view } from '../src/game.js'

const start = () => newGame(() => 0)

function checkChoice(input, expected) {
  const before = structuredClone(input)
  expect(input.moves.map(move => move.id)).toContain(expected)
  expect(chooseMove(input)).toBe(expected)
  expect(chooseMove(input)).toBe(expected)
  expect(input).toStrictEqual(before)
  expect(chooseMove({ ...input, moves: [...input.moves].reverse() })).toBe(expected)
}

test('runner maximizes graph distance and breaks ties by station id', () => {
  checkChoice(view(start(), 'runner'), 2)
  const state = play(play(start(), 'runner', 2), 'scout', 9)
  // From station 2, only station 1 is three edges from the scout.
  checkChoice(view(state, 'runner'), 1)
  const returnHome = play(play(play(play(start(), 'runner', 2), 'scout', 3), 'runner', 1), 'scout', 4)
  checkChoice(view(returnHome, 'runner'), 7)
})

test('scout uses the latest public zone and prefers a free move in that zone', () => {
  const first = play(start(), 'runner', 2)
  checkChoice(view(first, 'scout'), 4)
  const second = play(play(first, 'scout', 9), 'runner', 8)
  checkChoice(view(second, 'scout'), 8)
})

test('scout cannot distinguish hidden routes with the same clues', () => {
  const west = view(play(start(), 'runner', 2), 'scout')
  const east = view(play(newGame(() => 0.25), 'runner', 5), 'scout')
  expect(chooseMove(west)).toBe(chooseMove(east))
  const forbidden = () => { throw new Error('Private data read') }
  Object.defineProperty(west.players, 'runner', { get: forbidden })
  Object.defineProperty(west, 'privateRoute', { get: forbidden })
  expect(chooseMove(west)).toBe(4)
})

test('scout uses only offered moves and can spend a boost to get closer', () => {
  const scout = view(play(start(), 'runner', 2), 'scout')
  scout.moves = scout.moves.filter(move => move.id !== 4)
  checkChoice(scout, 3)
  checkChoice({ ...scout, history: [] }, 9)
})

test('no action for handoffs, inactive players, unknown roles or finished games', () => {
  const state = start()
  const active = view(state, 'runner')
  expect(chooseMove(view(state))).toBeNull()
  expect(chooseMove(view(state, 'scout'))).toBeNull()
  expect(chooseMove({ ...active, active: 'unknown' })).toBeNull()
  expect(chooseMove({ ...active, winner: 'scout' })).toBeNull()
})

test('runner avoids a second scout even when the first scout is far away', () => {
  const input = view(start(), 'runner')
  input.scouts = [{ id: 10, boosts: 2 }, { id: 2, boosts: 1 }]
  checkChoice(input, 7)
})
