import { expect, test } from 'vitest'
import { newGame, play, view } from '../src/game.js'
import { saveGame, restoreGame } from '../src/snapshot.js'

const resume = state => restoreGame(saveGame(state))

test.each([
  { winner: 'runner', finalTarget: 10 },
  { winner: 'scout', finalTarget: 3 }
])('resuming at every turn preserves the full game ending in a $winner win', ({ winner, finalTarget }) => {
  const targets = [2, 3, 8, 5, 14, 11, 13, 10, 7, 9, 1, 3, 2, 4, 3, finalTarget]
  let uninterrupted = newGame(() => 0)
  let restored = resume(uninterrupted)
  expect(restored).toStrictEqual(uninterrupted)

  for (const target of targets) {
    const actor = uninterrupted.active
    uninterrupted = play(uninterrupted, actor, target)
    restored = resume(play(restored, actor, target))
    expect(restored).toStrictEqual(uninterrupted)
    for (const role of [undefined, 'runner', 'scout']) {
      expect(view(restored, role)).toStrictEqual(view(uninterrupted, role))
    }
  }

  expect(restored.winner).toBe(winner)
  expect(() => play(restored, 'scout', 4)).toThrow('Invalid move')
})

test('different hidden paths with the same clue remain indistinguishable after restore', () => {
  const first = resume(play(newGame(() => 0), 'runner', 2))
  const second = resume(play(newGame(() => 0.25), 'runner', 5))
  for (const viewer of [undefined, 'scout']) {
    expect(view(first, viewer)).toStrictEqual(view(second, viewer))
    expect(view(first, viewer).players).toEqual({ scout: 10 })
  }
  expect(view(play(second, 'scout', 4), 'runner').players.runner).toBe(5)
})

test('restored games do not share mutable data with each other or the source', () => {
  const original = play(newGame(() => 0), 'runner', 2)
  const saved = saveGame(original)
  expect(typeof saved).toBe('string')
  const copy = restoreGame(saved)
  const other = restoreGame(saved)
  copy.players.runner = 5
  copy.history[0].zone = 'market'
  for (const state of [original, other]) {
    expect(state.players.runner).toBe(2)
    expect(state.history[0].zone).toBe('harbor')
  }
})

test('malformed, incomplete and unsupported snapshots are rejected', () => {
  const saved = JSON.parse(saveGame(newGame(() => 0)))
  for (const invalid of ['{', 'null', '{}', JSON.stringify({ ...saved, version: -1 })]) {
    expect(() => restoreGame(invalid)).toThrow()
  }
})

test('legacy snapshots must still obey the current movement rules', () => {
  const saved = JSON.parse(saveGame(newGame(() => 0)))
  expect(saved.version).toBe(2)
  const old = { ...saved, version: 1, targets: [2, 3] }
  expect(restoreGame(JSON.stringify(old)).round).toBe(2)
  old.targets.push(3)
  expect(() => restoreGame(JSON.stringify(old))).toThrow('Invalid game snapshot')
})
