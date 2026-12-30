import {gameConfig} from './config.js'

export const roles = ['runner','scout']
export function createPlayers(random) {
  const {runnerStarts, scoutStart} = gameConfig
  const index = Math.floor(random() * runnerStarts.length)
  return {runner: runnerStarts[index], scout: scoutStart}
}
