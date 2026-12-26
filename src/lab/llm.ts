import { CreateWebWorkerMLCEngine, hasModelInCache } from '@mlc-ai/web-llm'
import { checkQuestion, parseQuestions, type DraftQuestion } from '../core/generate/checks'

const PER_PASSAGE = 4
const text = { type: 'string', maxLength: 300 }
const schema = JSON.stringify({
  type: 'object',
  properties: {
    questions: {
      type: 'array',
      minItems: PER_PASSAGE,
      maxItems: PER_PASSAGE,
      items: {
        type: 'object',
        properties: {
          quote: text,
          question: text,
          correct: text,
          wrong: { type: 'array', items: text, minItems: 3, maxItems: 3 },
        },
        required: ['quote', 'question', 'correct', 'wrong'],
        additionalProperties: false,
      },
    },
  },
  required: ['questions'],
  additionalProperties: false,
})

const system = `You write multiple-choice questions that help a student review a passage.
Write ${PER_PASSAGE} questions, each about a different fact in the passage. Reply with JSON only.
For each question:
- "quote": one sentence copied word for word from the passage that proves the answer
- "question": a clear question that makes sense without seeing the passage
- "correct": the short correct answer
- "wrong": 3 different short answers that are believable but false`

export interface LlmResult {
  loadSeconds: number
  fromCache: boolean
  generateSeconds: number
  tokensPerSecond: number
  requested: number
  passed: number
  failures: Record<string, number>
  samples: DraftQuestion[]
  /** Start and end of the first reply that could not be read, to explain a failure. */
  unreadable?: string
}

export async function runLlm(
  modelId: string,
  passages: string[],
  onProgress: (message: string, fraction: number) => void,
): Promise<LlmResult> {
  const fromCache = await hasModelInCache(modelId)
  const worker = new Worker(new URL('../ai/llm.worker.ts', import.meta.url), { type: 'module' })
  // Without this, a worker that dies would leave the page waiting forever.
  const crashed = new Promise<never>((_, reject) => {
    worker.onerror = (e) => reject(new Error(e.message || 'The AI worker stopped'))
  })
  const work = async (): Promise<LlmResult> => {
    const loadStart = performance.now()
    const engine = await CreateWebWorkerMLCEngine(worker, modelId, {
      initProgressCallback: (p) => onProgress(p.text, p.progress * 0.5),
    })
    const loadSeconds = (performance.now() - loadStart) / 1000
    const failures: Record<string, number> = {}
    const samples: DraftQuestion[] = []
    let unreadable: string | undefined
    let tokens = 0
    let decodeSeconds = 0
    const start = performance.now()
    for (const [i, passage] of passages.entries()) {
      onProgress(`Writing questions, part ${i + 1} of ${passages.length}`, 0.5 + (i / passages.length) * 0.5)
      const reply = await engine.chat.completions.create({
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: `Passage:\n${passage}` },
        ],
        temperature: 0.3,
        seed: 7,
        max_tokens: 1400,
        response_format: { type: 'json_object', schema },
        ...(modelId.startsWith('Qwen') ? { extra_body: { enable_thinking: false } } : {}),
      })
      const usage = reply.usage
      if (usage) {
        tokens += usage.completion_tokens
        decodeSeconds += usage.completion_tokens / (usage.extra.decode_tokens_per_s || Infinity)
      }
      const content = reply.choices[0]?.message.content ?? ''
      let drafts: unknown[] = []
      try {
        drafts = parseQuestions(content)
      } catch {
        // Its questions are counted below as missing.
        unreadable ??= `${reply.choices[0]?.finish_reason}: ${content.slice(0, 300)} ... ${content.slice(-200)}`
      }
      for (let q = 0; q < PER_PASSAGE; q++) {
        const failure = q < drafts.length ? checkQuestion(drafts[q], passage) : 'missing'
        if (failure) failures[failure] = (failures[failure] ?? 0) + 1
        else samples.push(drafts[q] as DraftQuestion)
      }
    }
    return {
      loadSeconds,
      fromCache,
      generateSeconds: (performance.now() - start) / 1000,
      tokensPerSecond: decodeSeconds ? tokens / decodeSeconds : 0,
      requested: passages.length * PER_PASSAGE,
      passed: samples.length,
      failures,
      samples,
      unreadable,
    }
  }
  try {
    return await Promise.race([work(), crashed])
  } finally {
    worker.terminate()
  }
}
