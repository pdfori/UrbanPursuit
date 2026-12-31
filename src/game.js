import {gameConfig} from './config.js'
import {neighbors,nodes} from './map.js'
import {createPlayers} from './players.js'
import {finishTurn} from './turns.js'

export function newGame(random = Math.random) {
  const players = createPlayers(random)
  return {players, privateRoute:[players.runner], active:'runner', round:1,
    boosts:gameConfig.initialBoosts, history:[], winner:null}
}

export function moves(state, actor) {
  if (state.winner || actor !== state.active) return []
  const origin = state.players[actor]
  const steps = neighbors(origin)
  const targets = new Set(steps)
  if (actor === 'scout' && state.boosts > 0) {
    steps.flatMap(neighbors).forEach(id => targets.add(id))
    targets.delete(origin)
  }
  targets.delete(state.players.scout)
  for (const id of state.occupiedScouts ?? []) targets.delete(id)
  return [...targets].map(id => ({id, boost:!steps.includes(id)}))
}

export class MoveError extends Error {
  constructor(code) {
    super('Invalid move')
    this.name = 'MoveError'
    this.code = code
  }
}

export function play(state,actor,id) {
  if (state.winner) throw new MoveError('GAME_OVER')
  if (actor !== state.active) throw new MoveError('WRONG_TURN')
  const legal = moves(state, actor)
  const move = actor === 'scout' && !legal.length && id === null
    ? { id: state.players.scout, boost: false, skipped: true }
    : legal.find(m => m.id === id)
  if (!move) throw new MoveError('INVALID_TARGET')
  const next = structuredClone(state)
  next.players[actor] = move.id
  if (actor === 'runner') next.privateRoute.push(id)
  if (move.boost) next.boosts--
  const event = actor === 'runner' ? {zone:nodes[id-1].zone} : move
  next.history.push({round:state.round,actor,...event})
  finishTurn(next)
  return next
}

// Project only public event fields, even if the engine later records private metadata.
function publicEvent({ round, actor, zone, id, boost, skipped }) {
  if (actor === 'runner') return { round, actor, zone }
  if (actor === 'scout' && skipped === true) return { round, actor, id, boost, skipped: true }
  if (actor === 'scout') return { round, actor, id, boost }
  throw new Error('Unknown history actor')
}

function publicView({ round, active, boosts, winner, history, players }) {
  const visible = { scout: players.scout }
  if (winner) visible.runner = players.runner
  return { round, active, boosts, winner, history: history.map(publicEvent),
    players: visible, moves: [] }
}

export function view(state, viewer) {
  const result = publicView(state)
  if (state.winner || viewer !== state.active) return result

  if (viewer === 'runner') {
    result.players.runner = state.players.runner
    result.moves = moves(state, 'runner')
  } else if (viewer === 'scout') {
    result.moves = moves(state, 'scout')
  }
  return result
}
