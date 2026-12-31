import { expect, test } from 'vitest'
import { moves, newGame, play } from '../src/game.js'
import { edges, nodes } from '../src/map.js'

// Use the raw undirected graph, independently of the engine's neighbors().
function distancesFrom(origin) {
  const distances = new Map([[origin, 0]])
  const queue = [origin]
  for (const current of queue) {
    for (const [a, b] of edges) {
      if (a !== current && b !== current) continue
      const next = a === current ? b : a
      if (distances.has(next)) continue
      distances.set(next, distances.get(current) + 1)
      queue.push(next)
    }
  }
  return distances
}

test.each(nodes.map(node => node.id))('movement and costs from station %i', origin => {
  const distance = distancesFrom(origin)
  expect(distance.size).toBe(nodes.length)
  const other = origin === 1 ? 2 : 1
  for (const active of ['runner', 'scout']) {
    const players = active === 'runner'
      ? { runner: origin, scout: other }
      : { runner: other, scout: origin }

    for (const boosts of [0, 1, 2]) {
      const state = { ...newGame(() => 0), active, players, boosts }
      const expected = []
      for (const { id } of nodes) {
        const steps = distance.get(id)
        const boost = steps === 2 && active === 'scout' && boosts > 0
        const context = active + ' to ' + id + ' with ' + boosts + ' boosts'
        if ((steps !== 1 && !boost) || (active === 'runner' && id === other)) {
          expect(() => play(state, active, id), context).toThrow('Invalid move')
          continue
        }

        expected.push({ id, boost })
        const result = play(state, active, id)
        expect(result.players[active], context).toBe(id)
        expect(result.boosts, context).toBe(boosts - Number(boost))
      }
      const actual = moves(state, active).sort((a, b) => a.id - b.id)
      expect(actual).toEqual(expected)
    }
  }
})

test('a boost from 10 to 3 over the runner at 4 does not capture', () => {
  const state = { ...newGame(() => 0), active: 'scout', players: { runner: 4, scout: 10 } }
  expect(play(state, 'scout', 3)).toMatchObject({
    players: { runner: 4, scout: 3 }, active: 'runner', round: 2, winner: null
  })
})
