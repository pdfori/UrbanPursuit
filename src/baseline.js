import { neighbors, nodes } from './map.js'

// Multi-source BFS gives the shortest distance to the closest scout or clue station.
function distancesFrom(stations) {
  const distances = new Map(stations.map(id => [id, 0]))
  const queue = [...stations]
  for (const id of queue) {
    for (const next of neighbors(id)) {
      if (distances.has(next)) continue
      distances.set(next, distances.get(id) + 1)
      queue.push(next)
    }
  }
  return distances
}

export function chooseMove(view) {
  const { active, moves, winner } = view
  if (winner || !moves?.length) return null

  let stations
  if (active === 'runner') {
    stations = view.scouts?.map(scout => scout.id) ?? [view.players.scout]
  } else if (active === 'scout') {
    const clue = view.history.findLast(event => event.actor === 'runner')
    stations = nodes.filter(node => node.zone === clue?.zone).map(node => node.id)
  } else {
    return null
  }

  const distances = distancesFrom(stations)
  const direction = active === 'runner' ? -1 : 1
  const ranked = [...moves].sort((a, b) => {
    const difference = (distances.get(a.id) ?? 0) - (distances.get(b.id) ?? 0)
    return direction * difference || Number(a.boost) - Number(b.boost) || a.id - b.id
  })
  return ranked[0].id
}
