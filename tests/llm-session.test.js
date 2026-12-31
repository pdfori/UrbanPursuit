import { expect, test, vi } from 'vitest'
import { llmSession } from '../src/solo.js'
import { decisionInput } from '../scripts/llm-plugin.js'

test('private data stays out of scout prompts and fallback applies to one turn only', async () => {
  const request = vi.fn(async input => {
    expect(input.players).not.toHaveProperty('runner')
    expect(decisionInput({ ...input, players: { ...input.players, runner: 2 } }))
      .toEqual(decisionInput(input))
    return input.players.scout === 10 ? '{"id":99}' : '{"id":3}'
  })
  const match = llmSession('runner', 3, { random: () => 0, request })
  await match.start()
  const next = await match.move(2)
  expect(next.decisions).toEqual([
    { source: 'baseline', reason: 'illegal_move' },
    { source: 'llm', reason: null }
  ])
  expect(next.history).toHaveLength(3)
  expect(next.round).toBe(2)
  expect(next.scouts.map(s => s.id)).toEqual([4, 3])
})

test('the human cannot move during inference or resume a cancelled session', async () => {
  const request = vi.fn(() => new Promise(() => {}))
  const match = llmSession('scout', 2, { request })
  const pending = match.start()
  await expect(match.move(9)).rejects.toThrow('Unexpected turn')
  match.cancel()
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
  await expect(match.move(9)).rejects.toMatchObject({ name: 'AbortError' })
  expect(request).toHaveBeenCalledTimes(1)
})

test('a late runner response cannot overwrite the fallback or trigger an extra turn', async () => {
  let reply
  const request = vi.fn(() => new Promise(resolve => { reply = resolve }))
  const match = llmSession('scout', 2, { random: () => 0, request, timeoutMs: 5 })
  const first = await match.start()
  expect(first.decisions).toEqual([{ source: 'baseline', reason: 'timeout' }])
  expect(first.players).not.toHaveProperty('runner')
  reply('{"id":7}')
  await Promise.resolve()
  request.mockResolvedValueOnce('{"id":3}')
  const end = await match.move(3)
  expect(end.winner).toBeNull()
  expect(end.decisions[0].reason).toBe('illegal_move')
  expect(end.history).toHaveLength(3)
  expect(end.history[1]).toMatchObject({ actor: 'scout', id: 3 })
  expect(request).toHaveBeenCalledTimes(2)
})
