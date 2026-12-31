import { expect, test, vi } from 'vitest'
import { chooseMove } from '../src/baseline.js'
import { gameConfig } from '../src/config.js'
import { playerCounts, soloSession } from '../src/solo.js'

vi.mock('../src/baseline.js', { spy: true })

const opening = () => 0

test('solo setup rejects invalid roles and participant counts', () => {
  expect(playerCounts).toEqual([2, 3, 4, 5, 6])
  expect(() => soloSession('unknown', 2)).toThrow()
  for (const count of [1, Math.max(...playerCounts) + 1, 2.5, '2']) {
    expect(() => soloSession('runner', count)).toThrow()
  }
})

for (const role of ['runner', 'scout']) {
  test.each(playerCounts)(role + ' plays to completion with %i participants', count => {
    const session = soloSession(role, count, opening)
    let state = session.read()
    for (let round = 1; round <= gameConfig.roundLimit && !state.winner; round++) {
      expect(state.active).toBe(role)
      expect(state.round).toBe(round)
      expect(state.scouts).toHaveLength(count - 1)
      expect(state.history).toHaveLength((round - 1) * count + Number(role === 'scout'))
      expect(state).not.toHaveProperty('privateRoute')
      if (role === 'scout') expect(state.players).not.toHaveProperty('runner')
      else expect(state.players.runner).toBeTypeOf('number')
      const id = chooseMove(state)
      expect(state.moves.map(move => move.id)).toContain(id)
      state = session.move(id)
      expect(session.read()).toStrictEqual(state)
    }
    expect(['scout', 'runner']).toContain(state.winner)
    expect(state.moves).toEqual([])
    expect(state.players.runner).toBeTypeOf('number')
    state.history.forEach((event, index) => {
      expect(event.round).toBe(Math.floor(index / count) + 1)
      if (index % count === 0) {
        expect(event).toStrictEqual({ round: event.round, actor: 'runner', zone: expect.any(String) })
      } else {
        expect(event).toMatchObject({ actor: 'scout', scoutIndex: index % count - 1 })
      }
    })
    if (state.winner === 'runner') expect(state.history).toHaveLength(count * gameConfig.roundLimit)
    expect(() => session.move(1)).toThrow(expect.objectContaining({ code: 'GAME_OVER' }))
    expect(session.read()).toStrictEqual(state)
  })
}

test('each automated scout sees only the public clue and its legal choices', () => {
  const session = soloSession('runner', 3, opening)
  chooseMove.mockClear()
  const after = session.move(2)
  expect(chooseMove).toHaveBeenCalledTimes(2)
  for (const [input] of chooseMove.mock.calls) {
    expect(input.active).toBe('scout')
    expect(input.players).not.toHaveProperty('runner')
    expect(input).not.toHaveProperty('privateRoute')
    expect(input.history[0]).toStrictEqual({ round: 1, actor: 'runner', zone: 'harbor' })
  }
  expect(after.scouts[1].id).toBe(3)
  expect(() => session.move(3)).toThrow('Invalid move')
  expect(() => session.move(4)).toThrow('Invalid move')
  expect(session.read()).toStrictEqual(after)
  expect(chooseMove).toHaveBeenCalledTimes(2)
})

test('detached views and rejected moves cannot alter the game or advance bots', () => {
  const session = soloSession('scout', 3, opening)
  const before = session.read()
  const copy = session.read()
  copy.scouts[0].id = 99
  copy.history[0].zone = 'changed'
  copy.moves.length = 0
  expect(() => session.move(99)).toThrow(expect.objectContaining({ code: 'INVALID_TARGET' }))
  expect(session.read()).toStrictEqual(before)
  const next = session.move(3)
  expect(next.scouts).toEqual([{ id: 3, boosts: 1 }, { id: 2, boosts: 1 }])
  expect(next.winner).toBe('scout')
})
