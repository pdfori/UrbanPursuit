import { expect, test } from 'vitest'
import { moves, newGame, play, view } from '../src/game.js'
import { localHost } from '../src/local.js'
import { saveGame } from '../src/snapshot.js'
import { limit } from '../src/turns.js'

const viewers = [undefined, 'unknown', 'runner', 'scout']
const start = () => newGame(() => 0)

function checkViews(state, history) {
  const { round, active, boosts, winner, players } = state
  for (const viewer of viewers) {
    const reveal = winner !== null || (viewer === 'runner' && active === 'runner')
    expect(view(state, viewer)).toStrictEqual({
      round, active, boosts, winner, history,
      players: reveal ? { runner: players.runner, scout: players.scout } : { scout: players.scout },
      moves: !winner && viewer === active ? moves(state, active) : []
    })
  }
}

test('only authorized fields cross the view boundary on each turn', () => {
  const state = start()
  checkViews(state, [])
  const afterRunner = play(state, 'runner', 2)
  const clue = { round: 1, actor: 'runner', zone: 'harbor' }
  Object.assign(afterRunner.history[0], { id: 2, boost: false, privateRoute: [1, 2] })
  checkViews(afterRunner, [clue])

  const afterScout = play(afterRunner, 'scout', 3)
  afterScout.history[1].secret = { runner: 2 }
  afterScout.players.secret = 2
  afterScout.snapshot = 'private'
  checkViews(afterScout, [clue, { round: 1, actor: 'scout', id: 3, boost: true }])
})

test('different hidden routes with identical clues give identical scout and public views', () => {
  const left = play(start(), 'runner', 2)
  const right = play(newGame(() => 0.25), 'runner', 5)
  expect(left.privateRoute).not.toEqual(right.privateRoute)
  for (const viewer of viewers) {
    expect(view(left, viewer)).toStrictEqual(view(right, viewer))
  }
})

test('local handoffs expose no private actions and returned data is isolated', async () => {
  const { session, save } = localHost(saveGame(start()))
  const handoff = await session.move('runner', 2)
  expect(handoff).toStrictEqual(await session.read())
  expect(handoff.players).toStrictEqual({ scout: 10 })
  expect(handoff.moves).toStrictEqual([])
  const saved = save()
  const scout = await session.read('scout')
  const before = structuredClone(scout)
  scout.players.scout = 99
  scout.history[0].zone = 'changed'
  scout.moves[0].id = 99
  expect(await session.read('scout')).toStrictEqual(before)
  expect(save()).toBe(saved)
  const next = await session.move('scout', 3)
  expect(next.players).toStrictEqual({ scout: 3 })
  expect(next.moves).toStrictEqual([])
  expect((await session.read('runner')).players).toStrictEqual({ runner: 2, scout: 3 })
})

test.each(['runner', 'scout'])('all viewers see final positions but no route after %s wins', winner => {
  let state = start()
  for (let round = 1; round <= limit; round++) {
    state = play(state, 'runner', round % 2 ? 2 : 1)
    if (winner === 'scout') {
      state = play(state, 'scout', 3)
      state = play(state, 'runner', 8)
      state = play(state, 'scout', 8)
      break
    }
    state = play(state, 'scout', round % 2 ? 9 : 10)
  }
  expect(state.winner).toBe(winner)
  const history = structuredClone(state.history)
  state.history[0].id = 2
  checkViews(state, history)
})
