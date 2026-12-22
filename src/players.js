export const roles = ['runner','scout']
export function createPlayers(random) {
  const starts = [1,6,13,18]
  return {runner:starts[Math.floor(random()*starts.length)], scout:10}
}
