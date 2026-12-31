import { gameConfig } from '../src/config.js'
import { newGame, play, view } from '../src/game.js'

// Seven [runner, scout] pairs per opening. Round 2 has a capture risk,
// round 3 follows a zone crossing, and round 8 is the final decision.
const routes = {
  1: [[2, 3], [8, 9], [14, 10], [15, 16], [9, 11], [3, 10], [4, 9]],
  6: [[5, 11], [12, 10], [18, 16], [17, 11], [16, 12], [10, 5], [4, 3]],
  13: [[14, 9], [8, 3], [7, 2], [1, 8], [2, 9], [3, 10], [8, 4]],
  18: [[17, 16], [11, 10], [5, 4], [6, 3], [12, 9], [11, 10], [16, 15]]
}

export function scenarios() {
  const result = []
  const starts = gameConfig.runnerStarts
  for (const [index, start] of starts.entries()) {
    let state = newGame(() => (index + 0.5) / starts.length)
    function record() {
      const input = view(state, 'runner')
      if (!input.moves.length) throw new Error('Expected a live runner turn')
      result.push({ name: `start-${start}-round-${state.round}`, view: input })
    }
    record()
    for (const [runner, scout] of routes[start]) {
      state = play(play(state, 'runner', runner), 'scout', scout)
      if ([2, 3, 4, 6, 8].includes(state.round)) record()
    }
  }
  return result
}
