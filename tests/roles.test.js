import { expect, test } from 'vitest'
import { newGame, play, view } from '../src/game.js'
import { rolePanel, scoutList } from '../src/roles.js'

test('the active runner sees both positions in the private runner panel', () => {
  const state = newGame(() => 0.99)
  const html = rolePanel(view(state, 'runner'))
  expect(html).toContain('runner-panel')
  expect(html).toContain('נמלט')
  expect(html).toContain('18')
  expect(html).toContain('10')
  expect(html).not.toContain('scout-panel')
})

test('the scout sees the latest clue without the exact runner position', () => {
  const first = play(newGame(() => 0), 'runner', 2)
  expect(rolePanel(view(first, 'scout'))).toContain('הנמל')
  const second = play(play(first, 'scout', 9), 'runner', 8)
  const scout = view(second, 'scout')
  const html = rolePanel(scout)
  expect(html).toContain('scout-panel')
  expect(html).toContain('בלש')
  expect(html).toContain('9')
  expect(html).toContain('השוק')
  expect(html).not.toContain('הנמל')
  expect(html).not.toContain('runner-panel')
  expect(html).not.toContain('8')

  scout.players.runner = second.players.runner
  expect(rolePanel(scout)).toBe(html)
})

test('handoff, inactive, unknown and final views render no private panel', () => {
  const first = play(newGame(() => 0), 'runner', 2)
  const last = play(play(play(first, 'scout', 3), 'runner', 8), 'scout', 8)
  for (const state of [newGame(() => 0), first, last]) {
    for (const viewer of [undefined, 'unknown', 'runner', 'scout']) {
      if (state.winner || viewer !== state.active) {
        expect(rolePanel(view(state, viewer))).toBe('')
      }
    }
  }
})

test('solo panels distinguish scouts and their boosts at distinct stations', () => {
  const state = newGame(() => 0.99)
  const scouts = [{ id: 10, boosts: 2 }, { id: 9, boosts: 0 }, { id: 11, boosts: 1 }]
  const runner = { ...view(state, 'runner'), scouts }
  const scout = { ...view(play(state, 'runner', 17), 'scout'), scouts }
  const list = scoutList({ scouts })
  expect(list).toContain('בלש 1 · תחנה 10 · זינוקים 2')
  expect(list).toContain('בלש 2 · תחנה 9 · זינוקים 0')
  expect(list).toContain('בלש 3 · תחנה 11 · זינוקים 1')
  expect(rolePanel(runner)).toContain(list)
  expect(rolePanel(runner)).toContain('התחנה שלך · 18')
  const html = rolePanel(scout)
  expect(html).toContain(list)
  expect(html).toContain('התפקיד שלך · בלש 1')
  expect(html).toContain('הגבעות')
  scout.players.runner = 17
  expect(rolePanel(scout)).toBe(html)
  expect(html).not.toContain('17')
})
