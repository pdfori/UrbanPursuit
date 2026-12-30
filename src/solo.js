import { chooseMove } from './baseline.js'
import { gameConfig } from './config.js'
import { newGame, play, view } from './game.js'
import { roles } from './players.js'

const scoutStarts = [gameConfig.scoutStart, 9, 11, 8, 12]
export const playerCounts = Object.freeze(scoutStarts.map((_, index) => index + 2))

export function soloSession(role, count, random = Math.random) {
  if (!roles.includes(role)) throw new RangeError('Invalid role')
  if (!playerCounts.includes(count)) throw new RangeError('Invalid player count')

  let state = newGame(random)
  const scouts = scoutStarts.slice(0, count - 1).map(id => ({ id, boosts: gameConfig.initialBoosts }))
  let scoutIndex = 0

  // Project the acting scout into the two-role engine for movement and visibility.
  function position(index) {
    const { id, boosts } = scouts[index]
    return { ...state, players: { runner: state.players.runner, scout: id }, boosts }
  }

  function readFor(actor, index) {
    const result = view(position(index), actor)
    result.scouts = scouts.map(({ id, boosts }) => ({ id, boosts }))
    result.history.forEach((event, i) => {
      if (event.actor === 'scout') event.scoutIndex = state.history[i].scoutIndex
    })
    return result
  }

  function advance(id) {
    const next = play(position(scoutIndex), state.active, id)
    if (state.active === 'runner') {
      if (scouts.some(scout => scout.id === id)) {
        next.winner = 'scout'
        next.active = 'runner'
      }
    } else {
      scouts[scoutIndex] = { id, boosts: next.boosts }
      next.history.at(-1).scoutIndex = scoutIndex
      // Only the last scout closes a round. Capture always ends it immediately.
      if (next.winner !== 'scout' && scoutIndex + 1 < scouts.length) {
        next.active = 'scout'
        next.round = state.round
        next.winner = null
        scoutIndex++
      } else {
        scoutIndex = 0
      }
    }
    state = next
  }

  function runAgents() {
    while (!state.winner && (state.active !== role || scoutIndex !== 0)) {
      advance(chooseMove(readFor(state.active, scoutIndex)))
    }
  }

  function read() {
    return readFor(role, 0)
  }

  runAgents()
  return {
    read,
    move(id) {
      advance(id)
      runAgents()
      return read()
    }
  }
}
