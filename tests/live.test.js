import { afterEach, expect, test, vi } from 'vitest'
import { liveSession, soloSession } from '../src/solo.js'
import { moves, newGame, play } from '../src/game.js'

afterEach(() => vi.useRealTimers())

test('occupied steps and jumps are rejected without spending a turn', () => {
  const session = soloSession('scout', 6, () => 0)
  const before = session.read()
  for (const id of [9, 11, 8, 12]) {
    expect(before.moves.map(m => m.id)).not.toContain(id)
    expect(() => session.move(id)).toThrow('Invalid move')
  }
  expect(session.read()).toEqual(before)
})

test('only a fully blocked scout skips without spending a boost', () => {
  const state = play(newGame(() => 0), 'runner', 2)
  expect(() => play(state, 'scout', null)).toThrow('Invalid move')
  state.boosts = 0
  state.occupiedScouts = [4, 9, 11, 16]
  expect(moves(state, 'scout')).toEqual([])
  const next = play(state, 'scout', null)
  expect(next.history.at(-1)).toMatchObject({ skipped: true, id: 10 })
  expect(next).toMatchObject({ boosts: 0, round: 2, active: 'runner' })
})

test.each(['baseline', 'llm'])('%s updates the board once per second in order', async agent => {
  vi.useFakeTimers()
  const frames = []
  const request = vi.fn(async () => '{"id":4}')
  const session = liveSession('runner', 3, {
    agent, random: () => 0, request, onTurn: frame => frames.push(frame)
  })
  await session.start()
  const result = session.move(2)
  await vi.advanceTimersByTimeAsync(999)
  expect(frames).toHaveLength(1)
  expect(frames[0]).toMatchObject({ thinking: 1, moves: [], players: { runner: 2 } })
  await vi.advanceTimersByTimeAsync(1)
  expect(frames[1].thinking).toBe(2)
  expect(frames[1].scouts.map(s => s.id)).toEqual([4, 9])
  if (agent === 'llm') {
    expect(request.mock.calls[1][0].moves.map(m => m.id)).not.toContain(4)
  }
  await vi.advanceTimersByTimeAsync(1000)
  const next = await result
  expect(next.scouts.map(s => s.id)).toEqual([4, 3])
  if (agent === 'llm') expect(next.decisions[1].reason).toBe('illegal_move')
})

test('the scout never sees the hidden runner during playback and can cancel', async () => {
  const frames = []
  const session = liveSession('scout', 3, { agent: 'baseline', onTurn: f => frames.push(f) })
  const pending = session.start()
  expect(frames[0].players).toEqual({ scout: 10 })
  expect(frames[0].moves).toEqual([])
  session.cancel()
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
})
