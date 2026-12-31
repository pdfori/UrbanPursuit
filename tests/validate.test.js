import { expect, test } from 'vitest'
import { validate } from '../scripts/validate.js'
import { newGame, play, view } from '../src/game.js'

const start = newGame(() => 0)
const runner = view(start, 'runner')

test('accepts only legal choices from the current role view', () => {
  expect(validate('  { "id": 2 } ', runner)).toEqual({ status: 'ok', id: 2 })
  const scout = view(play(start, 'runner', 2), 'scout')
  expect(validate('{"id":3}', scout)).toEqual({ status: 'ok', id: 3 })
  expect(validate('{"id":3}', runner)).toEqual({ status: 'illegal_move' })
  expect(validate('{"id":2}', view(start))).toEqual({ status: 'illegal_move' })
})

test.each([
  ['empty', ['', '  ', null, undefined]],
  ['invalid_json', ['{"id":', 'Answer: {"id":2}', '{"id":2} {"id":7}']],
  ['invalid_shape', ['null', '{}', '2', '[{"id":2}]', '{"id":"2"}', '{"id":2.5}',
    '{"id":2,"boost":false}', '{"id":7,"id":2}', { id: 2 }]],
  ['illegal_move', ['{"id":1}', '{"id":99}']]
])('classifies %s without returning a candidate', (status, replies) => {
  for (const text of replies) {
    expect(validate(text, runner)).toEqual({ status })
  }
})
