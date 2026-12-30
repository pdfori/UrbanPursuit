import { expect, test } from 'vitest'
import { newGame, play, view } from '../src/game.js'
import { rolePanel } from '../src/roles.js'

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
  const last = play(play(first, 'scout', 3), 'runner', 3)
  for (const state of [newGame(() => 0), first, last]) {
    for (const viewer of [undefined, 'unknown', 'runner', 'scout']) {
      if (state.winner || viewer !== state.active) {
        expect(rolePanel(view(state, viewer))).toBe('')
      }
    }
  }
})
