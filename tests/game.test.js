import {test,expect} from 'vitest'
import {newGame,play,view,moves} from '../src/game.js'
import {nodes,neighbors} from '../src/map.js'
import {localSession} from '../src/local.js'

const initial = () => newGame(() => 0)
const second = () => play(initial(),'runner',2)

test('all stations reachable and links symmetric',()=>{
  const seen = new Set([1])
  for (const id of seen) for (const next of neighbors(id)) {
    expect(neighbors(next)).toContain(id)
    seen.add(next)
  }
  expect([...seen].sort((a,b)=>a-b)).toEqual(nodes.map(n=>n.id))
})
test('rejects wrong role, waiting, unknown and distant stations',()=>{
  for (const id of [1,6,99]) expect(()=>play(initial(),'runner',id)).toThrow()
  expect(()=>play(initial(),'scout',4)).toThrow()
})
test('turns preserve prior state and survive JSON',()=>{
  const s = initial()
  const next = play(s,'runner',2)
  expect(s).toEqual(initial())
  expect(JSON.parse(JSON.stringify(next))).toEqual(next)
  expect(play(next,'scout',4)).toMatchObject({round:2,active:'runner',boosts:2})
})
test('same district gives identical public and scout views',()=>{
  const other = play({...initial(),players:{runner:6,scout:10}},'runner',5)
  for (const viewer of [undefined,'scout']) {
    expect(view(second(),viewer)).toEqual(view(other,viewer))
    expect(view(second(),viewer).players).toEqual({scout:10})
  }
  expect(view(initial(),'runner').players.runner).toBe(1)
  expect(view(second()).history).toEqual([{actor:'runner',round:1,zone:'harbor'}])
})
test('boost costs one and requires stock',()=>{
  expect(play(second(),'scout',3).boosts).toBe(1)
  expect(()=>play({...second(),boosts:0},'scout',3)).toThrow()
  expect(moves(second(),'scout').some(m=>m.id===10)).toBe(false)
})
test('runner cannot enter a scout station', () => {
  const state = { ...initial(), players: { runner: 4, scout: 10 } }
  expect(moves(state, 'runner').map(m => m.id)).not.toContain(10)
  expect(() => play(state, 'runner', 10)).toThrow('Invalid move')
  expect(state.winner).toBeNull()
})
test('last capture takes precedence over survival',()=>{
  const s = {...second(),round:8,players:{runner:4,scout:10}}
  expect(play(s,'scout',4).winner).toBe('scout')
  expect(play(s,'scout',3).winner).toBe('runner')
})
test('handoff returns public data only',async()=>{
  const session = localSession()
  const runner = await session.read('runner')
  const result = await session.move('runner',runner.moves[0].id)
  expect(result.moves).toEqual([])
  expect(result.players).toEqual({scout:10})
})
