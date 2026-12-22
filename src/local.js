import {newGame,play,view} from './game.js'

export function localSession() {
  let state = newGame()
  return {
    async read(actor) { return view(state,actor) },
    async move(actor,id) {
      state = play(state,actor,id)
      return view(state)
    }
  }
}
