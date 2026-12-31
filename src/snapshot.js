import { gameConfig } from './config.js'
import { newGame, play } from './game.js'

// Bump the version if map topology or move semantics change.
const version = 2
const rules = JSON.stringify(gameConfig)

// Private engine data. Never return a snapshot as a player view.
export function saveGame(state) {
  const [start, ...runnerTargets] = state.privateRoute
  const targets = state.history.map(event =>
    event.actor === 'runner' ? runnerTargets[event.round - 1] : event.id
  )
  return JSON.stringify({ version, rules, start, targets })
}

export function restoreGame(json) {
  try {
    if (typeof json !== 'string') throw new TypeError()
    const data = JSON.parse(json)
    const { start, targets } = data
    const { runnerStarts, roundLimit } = gameConfig
    const index = runnerStarts.indexOf(start)
    if (![1, version].includes(data.version) || data.rules !== rules ||
        Object.keys(data).length !== 4 || index < 0 ||
        !Array.isArray(targets) || targets.length > roundLimit * 2) {
      throw new Error()
    }
    // Replay through the engine so turns, clues, costs and winner are authoritative.
    let state = newGame(() => (index + 0.5) / runnerStarts.length)
    for (const id of targets) state = play(state, state.active, id)
    return state
  } catch {
    throw new Error('Invalid game snapshot')
  }
}
