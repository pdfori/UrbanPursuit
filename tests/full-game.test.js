import { expect, test } from 'vitest'
import { moves, newGame, play, view } from '../src/game.js'
import { neighbors } from '../src/map.js'

// Each row gives the runner target, scout target, public clue and boost use.
const sharedRounds = [
  [2, 3, 'harbor', true],
  [8, 5, 'market', true],
  [14, 11, 'hills', false],
  [13, 10, 'hills', false],
  [7, 9, 'market', false],
  [1, 3, 'harbor', false],
  [2, 4, 'harbor', false]
]

const games = [
  { winner: 'runner', finish: 'escape', rounds: [...sharedRounds, [3, 10, 'harbor', false]] },
  { winner: 'scout', finish: 'step', rounds: [...sharedRounds, [3, 3, 'harbor', false]] },
  {
    winner: 'scout', finish: 'boost',
    rounds: [
      [2, 3, 'harbor', true],
      [8, 4, 'market', false],
      [14, 10, 'hills', false],
      [15, 11, 'hills', false],
      [9, 16, 'market', false],
      [8, 10, 'market', false],
      [2, 4, 'harbor', false],
      [8, 8, 'market', true]
    ]
  }
]

test.each(games)('$winner wins after the last scout move ($finish)', game => {
  let state = newGame(() => 0)
  expect(state.players).toEqual({ runner: 1, scout: 10 })
  const history = []
  let boosts = 2

  for (let round = 1; round <= 8; round++) {
    const [runner, scout, zone, boost] = game.rounds[round - 1]
    const previousScout = state.players.scout
    expect(state).toMatchObject({ round, active: 'runner', winner: null })
    state = play(state, 'runner', runner)
    history.push({ round, actor: 'runner', zone })
    expect(state).toMatchObject({
      round, active: 'scout', winner: null, boosts, players: { runner, scout: previousScout }
    })
    expect(view(state, 'scout').players).toEqual({ scout: previousScout })
    expect(state.history).toEqual(history)

    state = play(state, 'scout', scout)
    if (boost) boosts--
    history.push({ round, actor: 'scout', id: scout, boost })
    expect(state.players).toEqual({ runner, scout })
    expect(state.boosts).toBe(boosts)
    expect(state.history).toEqual(history)
    expect(state.winner).toBe(round === 8 ? game.winner : null)
  }

  expect(state.round).toBe(8)
  expect(view(state).players).toEqual(state.players)
  for (const actor of ['runner', 'scout']) {
    expect(moves(state, actor)).toEqual([])
    const adjacent = neighbors(state.players[actor])[0]
    expect(() => play(state, actor, adjacent)).toThrow('Invalid move')
  }
  expect(state.history).toEqual(history)
})
