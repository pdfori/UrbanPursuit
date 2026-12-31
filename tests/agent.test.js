import { afterEach, expect, test, vi } from 'vitest'
import { decide } from '../src/agent.js'
import { chooseMove } from '../src/baseline.js'
import { newGame, play, view } from '../src/game.js'

const start = newGame(() => 0)
const runner = view(start, 'runner')
const scout = view(play(start, 'runner', 2), 'scout')

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test.each([[runner, 7], [scout, 3]])('a legal model choice takes precedence over the baseline', async (input, id) => {
  const before = structuredClone(input)
  const request = vi.fn(async () => JSON.stringify({ id }))
  expect(chooseMove(input)).not.toBe(id)
  expect(await decide(input, { request })).toEqual({ id, source: 'llm', reason: null })
  expect(request).toHaveBeenCalledTimes(1)
  expect(input).toStrictEqual(before)
})

test('scout request sends only the filtered view to the local endpoint', async () => {
  const fetch = vi.fn(async () => Response.json({ text: '{"id":3}' }))
  vi.stubGlobal('fetch', fetch)
  expect(await decide(scout)).toMatchObject({ id: 3, source: 'llm' })
  const [url, options] = fetch.mock.calls[0]
  expect(url).toBe('/api/decision')
  expect(options.method).toBe('POST')
  const body = JSON.parse(options.body)
  expect(body).toEqual(scout)
  expect(body.players).not.toHaveProperty('runner')
  expect(body).not.toHaveProperty('privateRoute')
})

test.each([
  ['empty', ' '],
  ['invalid_json', '{1}'],
  ['invalid_shape', '{"id":7,"boost":true}'],
  ['illegal_move', '{"id":18}']
])('falls back on %s', async (reason, text) => {
  const result = await decide(runner, { request: async () => text })
  expect(result).toEqual({ id: chooseMove(runner), source: 'baseline', reason })
})

test('a failed model request returns a legal scout move', async () => {
  const request = async () => { throw new Error('Offline') }
  expect(await decide(scout, { request })).toEqual({
    id: chooseMove(scout), source: 'baseline', reason: 'unavailable'
  })
})

test('the deadline aborts the request and a late answer cannot replace the fallback', async () => {
  vi.useFakeTimers()
  const late = Promise.withResolvers()
  const request = vi.fn(() => late.promise)
  const pending = decide(runner, { request, timeoutMs: 50 })
  await vi.advanceTimersByTimeAsync(49)
  const signal = request.mock.calls[0][1]
  expect(signal.aborted).toBe(false)
  await vi.advanceTimersByTimeAsync(1)
  expect(signal.aborted).toBe(true)
  const expected = { id: chooseMove(runner), source: 'baseline', reason: 'timeout' }
  expect(await pending).toEqual(expected)
  late.resolve('{"id":7}')
  await vi.advanceTimersByTimeAsync(1)
  expect(await pending).toEqual(expected)
  expect(request).toHaveBeenCalledTimes(1)
})

test('cancelling a game rejects pending work even when the model ignores abort', async () => {
  const controller = new AbortController()
  const request = vi.fn(() => new Promise(() => {}))
  const pending = decide(scout, { request, signal: controller.signal })
  await Promise.resolve()
  controller.abort()
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
  expect(request.mock.calls[0][1].aborted).toBe(true)
})

test('handoff and finished views never request a decision', async () => {
  const request = vi.fn()
  const finish = play(play(play(play(start, 'runner', 2), 'scout', 3), 'runner', 8), 'scout', 8)
  expect(await decide(view(start), { request })).toBeNull()
  expect(await decide(view(finish, 'runner'), { request })).toBeNull()
  expect(request).not.toHaveBeenCalled()
})

test('a request cannot expand the list of permitted destinations', async () => {
  const input = structuredClone(runner)
  const request = async copy => {
    copy.moves.push({ id: 18, boost: false })
    return '{"id":18}'
  }
  expect(await decide(input, { request })).toEqual({
    id: chooseMove(runner), source: 'baseline', reason: 'illegal_move'
  })
  expect(input).toStrictEqual(runner)
})

test('a turn cancelled before dispatch makes no request', async () => {
  const request = vi.fn()
  await expect(decide(runner, { request, signal: AbortSignal.abort() }))
    .rejects.toMatchObject({ name: 'AbortError' })
  expect(request).not.toHaveBeenCalled()
})
