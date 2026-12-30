import { newGame, play, view } from './game.js'
import { restoreGame, saveGame } from './snapshot.js'

// Keep the private snapshot capability outside the player-facing session.
export function localHost(snapshot) {
  let state = snapshot === undefined ? newGame() : restoreGame(snapshot)
  const session = {
    async read(actor) { return view(state, actor) },
    async move(actor, id) {
      state = play(state, actor, id)
      return view(state)
    }
  }
  return { session, save: () => saveGame(state) }
}

export function localSession() {
  return localHost().session
}
