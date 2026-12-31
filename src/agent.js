import { chooseMove } from './baseline.js'
import { validate } from './validate.js'

async function requestDecision(view, signal) {
  const response = await fetch('/api/decision', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(view),
    signal
  })
  if (!response.ok) throw new Error('Model unavailable')
  const data = await response.json()
  return data.text
}

// The caller supplies a filtered, active role view, never the engine state.
export async function decide(view, { request = requestDecision, timeoutMs = 5000, signal } = {}) {
  const checkCancelled = () => {
    if (signal?.aborted) throw new DOMException('Turn cancelled', 'AbortError')
  }
  checkCancelled()
  if (view.winner || !view.moves?.length || !['runner', 'scout'].includes(view.active)) return null

  const fallback = reason => ({ id: chooseMove(view), source: 'baseline', reason })
  const controller = new AbortController()
  const cancel = () => controller.abort()
  signal?.addEventListener('abort', cancel, { once: true })
  const timer = setTimeout(cancel, timeoutMs)
  try {
    // Race even non-cooperative requests. Late replies cannot trigger another move.
    const aborted = new Promise((_, reject) => {
      controller.signal.addEventListener('abort', () => reject(controller.signal.reason), { once: true })
    })
    const reply = await Promise.race([aborted, request(structuredClone(view), controller.signal)])
    checkCancelled()
    const result = validate(reply, view)
    if (result.status !== 'ok') return fallback(result.status)
    return { id: result.id, source: 'llm', reason: null }
  } catch {
    checkCancelled()
    return fallback(controller.signal.aborted ? 'timeout' : 'unavailable')
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', cancel)
  }
}
