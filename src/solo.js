import { decide } from './agent.js'
import { chooseMove } from './baseline.js'
import { gameConfig } from './config.js'
import { moves, newGame, play, view } from './game.js'
import { roles } from './players.js'

const scoutStarts = [gameConfig.scoutStart, 9, 11, 8, 12]
export const playerCounts = Object.freeze(scoutStarts.map((_, index) => index + 2))

function game(role, count, random = Math.random, localSeats = [role === 'runner' ? 0 : 1]) {
  if (!roles.includes(role)) throw new RangeError('Invalid role')
  if (!playerCounts.includes(count)) throw new RangeError('Invalid player count')

  // Seat zero is the runner. Scout seats are numbered from one.
  const humans = new Set(localSeats)
  if (!humans.size || localSeats.some(n => !Number.isInteger(n) || n < 0 || n >= count)) {
    throw new RangeError('Invalid local seats')
  }
  const seat = () => state.active === 'runner' ? 0 : scoutIndex + 1
  let state = newGame(random)
  const scouts = scoutStarts.slice(0, count - 1).map(id => ({ id, boosts: gameConfig.initialBoosts }))
  let scoutIndex = 0

  // Project the acting scout into the two-role engine for movement and visibility.
  function position(index) {
    const { id, boosts } = scouts[index]
    return { ...state, occupiedScouts: scouts.map(s => s.id), players: { runner: state.players.runner, scout: id }, boosts }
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
    if (state.active === 'scout') {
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
    if (!state.winner && state.active === 'runner' && !moves(position(0), 'runner').length) {
      state.winner = 'scout'
    }
  }

  return {
    advance,
    read() {
      const result = readFor(state.active, scoutIndex)
      if (localSeats.length > 1 || localSeats[0] > 1) result.seat = seat()
      return result
    },
    waitingView() {
      const result = readFor(undefined, 0)
      if (humans.size === 1 && humans.has(0)) result.players.runner = state.players.runner
      result.thinking = state.active === 'runner' ? 'runner' : scoutIndex + 1
      return result
    },
    agentView() {
      if (state.winner) return null
      const input = readFor(state.active, scoutIndex)
      if (humans.has(seat()) && input.moves.length) return null
      return input
    }
  }
}

export function soloSession(role, count, random) {
  const match = game(role, count, random)
  function runAgents() {
    let input
    while ((input = match.agentView())) match.advance(chooseMove(input))
    return match.read()
  }
  runAgents()
  return {
    read: match.read,
    move(id) {
      match.advance(id)
      return runAgents()
    }
  }
}

function pause(ms, signal) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', abort)
      resolve()
    }, ms)
    function abort() {
      clearTimeout(timer)
      reject(signal.reason)
    }
    signal.addEventListener('abort', abort, { once: true })
  })
}

export function liveSession(role, count, options = {}) {
  const match = game(role, count, options.random, options.localSeats)
  const controller = new AbortController()
  const { signal } = controller
  let busy = false
  let started = false

  async function run(start, id) {
    signal.throwIfAborted()
    if (busy || start === started) throw new Error('Unexpected turn')
    busy = true
    try {
      if (!start) match.advance(id)
      started = true
      const decisions = []
      let input
      while ((input = match.agentView())) {
        options.onTurn?.({ ...match.waitingView(), decisions: [...decisions] })
        signal.throwIfAborted()
        const choice = !input.moves.length ? null : options.agent === 'baseline'
          ? { id: chooseMove(input), source: 'baseline', reason: null }
          : decide(input, { request: options.request, timeoutMs: options.timeoutMs ?? 10000, signal })
        const [result] = await Promise.all([choice, pause(options.delay ?? 1000, signal)])
        signal.throwIfAborted()
        match.advance(result?.id ?? null)
        if (result) decisions.push({ source: result.source, reason: result.reason })
      }
      return { ...match.read(), decisions }
    } finally {
      busy = false
    }
  }

  return {
    start: () => run(true),
    move: id => run(false, id),
    cancel: () => controller.abort()
  }
}

// Headless callers do not need the board's display interval.
export function llmSession(role, count, options = {}) {
  return liveSession(role, count, { delay: 0, ...options })
}
