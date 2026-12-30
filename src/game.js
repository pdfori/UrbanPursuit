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
  return [...targets].map(id => ({id, boost:!steps.includes(id)}))
}

export function play(state,actor,id) {
  const move = moves(state,actor).find(m => m.id === id)
  if (!move) throw new Error('Invalid move')
  const next = structuredClone(state)
  next.players[actor] = id
  if (actor === 'runner') next.privateRoute.push(id)
  if (move.boost) next.boosts--
  const event = actor === 'runner' ? {zone:nodes[id-1].zone} : move
  next.history.push({round:state.round,actor,...event})
  finishTurn(next)
  return next
}

export function view(state,viewer) {
  const {round,active,boosts,winner,history,players} = state
  const visible = {scout:players.scout}
  if (winner || (viewer === 'runner' && active === viewer)) visible.runner = players.runner
  return {round,active,boosts,winner,history:structuredClone(history),
    players:visible,moves:moves(state,viewer)}
}
