import { appendFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { edges } from '../src/map.js'
import { scenarios } from './scenarios.js'
import { validate } from '../src/validate.js'

const dir = resolve(process.argv[2])
const plain = process.argv[3] === '--plain'
const structured = process.argv[3] === '--schema'
const file = join(dir, structured ? 'schema.jsonl' : plain ? 'plain.jsonl' : 'attempts.jsonl')
const runtime = join(dir, 'node_modules/node-llama-cpp/dist/index.js')
const { getLlama, LlamaChatSession } = await import(pathToFileURL(runtime))
const start = performance.now()
const llama = await getLlama({ gpu: false, build: 'never' })
const model = await llama.loadModel({ modelPath: join(dir, 'qwen.gguf') })
const context = await model.createContext({ contextSize: 2048, threads: 4 })
const grammar = structured ? await llama.createGrammarForJsonSchema({
  type: 'object', properties: { id: { type: 'integer' } }, additionalProperties: false
}) : undefined
const session = new LlamaChatSession({
  contextSequence: context.getSequence(),
  systemPrompt: 'You are the runner. Pick one legal destination to escape the scout. ' +
    'Maximize shortest path distance from the scout. Landing on the scout loses. ' +
    'Return only a JSON object with one integer field "id". ' +
    (plain ? 'No Markdown. No code fences. No backticks. Start with { and end with }. ' : '') +
    'Undirected edges: ' +
    JSON.stringify(edges)
})
const initial = session.getChatHistory()
const loadMs = Math.round(performance.now() - start)
console.log({ loadMs })
writeFileSync(file, '')
for (let trial = 1; trial <= 3; trial++) {
  for (const { name, view } of scenarios()) {
    session.setChatHistory(initial)
    const legal = view.moves.map(move => move.id)
    const prompt = JSON.stringify({ ...view.players, round: view.round, boosts: view.boosts, legal })
    const begin = performance.now()
    const signal = AbortSignal.timeout(30000)
    let text, result
    try {
      text = await session.prompt(prompt, { temperature: 0, seed: 42, maxTokens: 32, signal, grammar })
      result = validate(text, view)
    } catch (error) {
      result = { status: signal.aborted ? 'timeout' : 'runtime_error', error: error.name }
    }
    const ms = Math.round(performance.now() - begin)
    const row = { name, trial, loadMs, ms, legal, text, ...result }
    appendFileSync(file, JSON.stringify(row) + '\n')
    console.log(name, trial, ms, result.status)
  }
}
console.log({ peakRssKiB: process.resourceUsage().maxRSS })
await context.dispose()
await model.dispose()
await llama.dispose()
