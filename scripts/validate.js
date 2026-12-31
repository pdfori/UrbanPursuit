export function validate(text, view) {
  if (text == null || (typeof text === 'string' && !text.trim())) return { status: 'empty' }
  if (typeof text !== 'string') return { status: 'invalid_shape' }

  let choice
  try {
    choice = JSON.parse(text)
  } catch {
    return { status: 'invalid_json' }
  }

  // A single numeric field cannot contain a comma. Reject duplicate keys lost by JSON.parse.
  if (!Number.isSafeInteger(choice?.id) || Object.keys(choice).length !== 1 || text.includes(',')) {
    return { status: 'invalid_shape' }
  }
  if (!view.moves.some(move => move.id === choice.id)) return { status: 'illegal_move' }
  return { status: 'ok', id: choice.id }
}
