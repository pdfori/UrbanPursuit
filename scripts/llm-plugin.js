import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { edges, nodes } from '../src/map.js'

// Never stringify an entire player view or forward arbitrary browser text.
export function decisionInput(view) {
  const station = id => Number.isInteger(id) && nodes[id - 1]?.id === id
  const role = view.active
  const legal = view.moves.map(move => move.id)
  const scouts = view.scouts?.map(scout => scout.id) ?? [view.players.scout]
  if (view.winner || !legal.length || legal.length > nodes.length ||
      !scouts.length || scouts.length > 5 || !scouts.every(station) || !legal.every(station)) {
    throw new Error('Invalid decision')
  }
  if (role === 'runner' && station(view.players.runner)) {
    return { role, runner: view.players.runner, scouts, legal }
  }
  if (role === 'scout' && station(view.players.scout)) {
    const clue = view.history.findLast(event => event.actor === 'runner')
    const targets = nodes.filter(node => node.zone === clue?.zone).map(node => node.id)
    if (targets.length) return { role, scout: view.players.scout, scouts, targets, legal }
  }
  throw new Error('Invalid role or clue')
}

async function loadEngine() {
  const dir = process.env.URBAN_LLM_DIR || join(process.env.LOCALAPPDATA, 'UrbanPursuit', 't16')
  const runtime = join(dir, 'node_modules/node-llama-cpp/dist/index.js')
  const { getLlama, LlamaChatSession } = await import(pathToFileURL(runtime).href)
  const llama = await getLlama({ gpu: false, build: 'never' })
  try {
    const model = await llama.loadModel({ modelPath: join(dir, 'qwen.gguf') })
    const context = await model.createContext({ contextSize: 2048, threads: 4 })
    const grammar = await llama.createGrammarForJsonSchema({
      type: 'object', properties: { id: { type: 'integer' } }, additionalProperties: false
    })
    const session = new LlamaChatSession({
      contextSequence: context.getSequence(),
      systemPrompt: 'Choose one station from legal. Return only JSON with an integer field "id". ' +
        'As runner, maximize distance from the nearest scout. Landing on a scout loses. ' +
        'As scout, choose a target in the clue district or approach it. Undirected edges: ' +
        JSON.stringify(edges)
    })
    const initial = session.getChatHistory()
    return {
      decide(input, signal) {
        session.setChatHistory(initial)
        return session.prompt(JSON.stringify(input), {
          grammar, signal, temperature: 0, seed: 42, maxTokens: 32
        })
      },
      dispose: () => llama.dispose()
    }
  } catch (error) {
    await llama.dispose()
    throw error
  }
}

function localRequest(req) {
  const { host, origin } = req.headers
  return ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress) &&
    /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) &&
    origin === (req.socket.encrypted ? 'https://' : 'http://') + host
}

export default function llmPlugin() {
  return {
    name: 'urban-local-decision',
    apply: 'serve',
    configureServer(server) {
      let engine
      let busy = false
      let closed = false
      server.httpServer?.once('close', () => {
        closed = true
        if (!busy) engine?.dispose()
      })
      server.middlewares.use(async (req, res, next) => {
        if (req.url !== '/api/decision') return next()
        function send(status, data = {}) {
          if (res.destroyed || res.writableEnded) return
          res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
          res.end(JSON.stringify(data))
        }
        if (!localRequest(req)) return send(403)
        if (req.method !== 'POST') return send(405)
        if (req.headers['content-type']?.split(';')[0] !== 'application/json') return send(415)
        let input
        try {
          let body = ''
          for await (const chunk of req) {
            body += chunk
            if (body.length > 16384) return send(413)
          }
          input = decisionInput(JSON.parse(body))
        } catch {
          return send(400)
        }
        // One local session, no queue. Overlapping requests fall back immediately.
        if (closed || busy) return send(503)
        busy = true
        const controller = new AbortController()
        res.once('close', () => controller.abort())
        const timer = setTimeout(() => {
          controller.abort()
          send(504)
        }, 15000)
        try {
          engine ??= await loadEngine()
          controller.signal.throwIfAborted()
          const text = await engine.decide(input, controller.signal)
          send(200, { text })
        } catch {
          send(503)
        } finally {
          clearTimeout(timer)
          busy = false
          if (closed) await engine?.dispose()
        }
      })
    }
  }
}
