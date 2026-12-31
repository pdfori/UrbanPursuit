import { expect, test } from 'vitest'
import { liveSession } from '../src/solo.js'

test('all local seats act in order even if the second player chose runner', async () => {
  const session = liveSession('runner', 6, {
    localSeats: [1, 0, 2, 3, 4, 5], random: () => 0,
    onTurn: () => { throw new Error('Unexpected agent') }
  })
  let state = await session.start()
  for (const [seat, id] of [2, 4, 3, 5, 7, 6].entries()) {
    expect(state.seat).toBe(seat)
    if (seat) expect(state.players).not.toHaveProperty('runner')
    state = await session.move(id)
  }
  expect(state.round).toBe(2)
  expect(state.seat).toBe(0)
  expect(state.players.runner).toBe(2)
})

test('two local scouts play against one automatic runner', async () => {
  const frames = []
  const session = liveSession('scout', 3, {
    localSeats: [1, 2], agent: 'baseline', random: () => 0, delay: 0,
    onTurn: frame => frames.push(frame)
  })
  const first = await session.start()
  expect(first.seat).toBe(1)
  const second = await session.move(4)
  expect(second.seat).toBe(2)
  expect(second.players).toEqual({ scout: 9 })
  expect(second.moves.map(m => m.id)).not.toContain(4)
  expect(frames).toHaveLength(1)
  expect(frames[0].players).not.toHaveProperty('runner')
})

test('mixed local groups get a public board while agents act', async () => {
  const frames = []
  const session = liveSession('runner', 3, {
    localSeats: [0, 1], agent: 'baseline', random: () => 0, delay: 0,
    onTurn: frame => frames.push(frame)
  })
  await session.start()
  await session.move(2)
  const next = await session.move(4)
  expect(frames[0].players).not.toHaveProperty('runner')
  expect(frames[0].moves).toEqual([])
  expect(next.seat).toBe(0)
  expect(next.players.runner).toBe(2)
})

test('a surrounded runner loses only when the next runner turn starts', async () => {
  const match = liveSession('runner', 4, { localSeats: [0, 1, 2, 3], random: () => 0 })
  await match.start()
  for (const id of [2, 3, 8, 5, 1, 2, 7]) {
    expect((await match.move(id)).winner).toBeNull()
  }
  const end = await match.move(6)
  expect(end.winner).toBe('scout')
  expect(end.moves).toEqual([])
  expect(end.players.runner).toBe(1)
})
