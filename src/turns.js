import {roles} from './players.js'
export const limit = 8
export function finishTurn(state) {
  const {runner,scout} = state.players
  if (runner === scout) state.winner = 'scout'
  else if (state.active === 'scout' && state.round === limit) state.winner = 'runner'
  else {
    if (state.active === 'scout') state.round++
    state.active = roles.find(role => role !== state.active)
  }
}
