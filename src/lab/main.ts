import { registerSW } from 'virtual:pwa-register'
import './style.css'
import { samplePassages, splitText } from './passages'
import type { LlmResult } from './llm'
import type { WhisperResult } from './whisper'

type Kind = 'questions' | 'transcription'
interface Entry {
  kind: Kind
  device: string
  model: string
  offline: boolean
  installed: boolean
  at: string
  source?: 'sample' | 'own text'
  error?: string
  llm?: LlmResult
  whisper?: WhisperResult
}

const RESULTS = 'claynotes-lab:results'
const RUNNING = 'claynotes-lab:running'
const DEVICE = 'claynotes-lab:device'
const MAX_AUDIO_SECONDS = 600

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const isIpad = navigator.maxTouchPoints > 1 && /Mac|iPad/.test(navigator.userAgent)
const installed = matchMedia('(display-mode: standalone)').matches
const models = [
  { id: 'Qwen3.5-4B-q4f16_1-MLC', label: 'Qwen3.5 4B (2.4 GB), best quality', for: 'Laptop' },
  { id: 'Qwen3.5-2B-q4f16_1-MLC', label: 'Qwen3.5 2B (1.1 GB), try first on M2', for: 'iPad Air M2' },
  { id: 'Llama-3.2-1B-Instruct-q4f16_1-MLC', label: 'Llama 3.2 1B (0.7 GB), lighter', for: 'iPad A16' },
  { id: 'gemma3-1b-it-q4f16_1-MLC', label: 'Gemma 3 1B (0.6 GB), lightest', for: '' },
]

const results = JSON.parse(localStorage.getItem(RESULTS) ?? '[]') as Entry[]
let busy = false

function el(tag: string, text: string, className = ''): HTMLElement {
  const node = document.createElement(tag)
  node.textContent = text
  if (className) node.className = className
  return node
}

const device = () => document.querySelector<HTMLInputElement>('[name=device]:checked')?.value ?? 'Unknown'

function setDevice(value: string) {
  const input = document.querySelector<HTMLInputElement>(`[name=device][value="${value}"]`)
  if (input) input.checked = true
  const model = models.find((m) => m.for === value)
  if (model) $<HTMLSelectElement>('model').value = model.id
}

function refreshButtons() {
  $<HTMLButtonElement>('run-llm').disabled = busy
  $<HTMLButtonElement>('run-whisper').disabled = busy || !$<HTMLInputElement>('media').files?.length
  $<HTMLButtonElement>('copy').disabled = !results.length
  $<HTMLButtonElement>('clear').disabled = busy || !results.length
}

function describe(entry: Entry): string[] {
  if (entry.error) return [`Failed: ${entry.error}`]
  if (entry.llm) {
    const r = entry.llm
    const failed = Object.entries(r.failures).map(([k, n]) => `${k} ${n}`).join(', ')
    return [
      `${r.passed} of ${r.requested} questions passed the automatic checks${failed ? ` (${failed})` : ''}`,
      `Load ${r.loadSeconds.toFixed(1)} s${r.fromCache ? ' from storage' : ' including download'}, writing ${r.generateSeconds.toFixed(1)} s, ${r.tokensPerSecond.toFixed(1)} tokens/s`,
    ]
  }
  if (entry.whisper) {
    const r = entry.whisper
    return [
      `${Math.round(r.audioSeconds)} s of audio in ${r.transcribeSeconds.toFixed(1)} s (${(r.audioSeconds / r.transcribeSeconds).toFixed(1)}x real time)`,
      `Load ${r.loadSeconds.toFixed(1)} s`,
    ]
  }
  return []
}

function render() {
  const box = $('results')
  box.replaceChildren()
  if (!results.length) box.append(el('p', 'No results yet.'))
  for (const entry of [...results].reverse()) {
    const row = el('div', '', 'result')
    row.append(
      el('strong', `${entry.kind === 'questions' ? 'Questions' : 'Transcription'}: ${entry.model}`),
      el('p', `${entry.device}, ${entry.offline ? 'offline' : 'online'}, ${entry.installed ? 'Home Screen app' : 'browser'}`),
      ...describe(entry).map((line) => el('p', line)),
    )
    if (entry.llm?.samples.length) {
      const details = document.createElement('details')
      details.append(el('summary', 'Read the questions'))
      for (const q of entry.llm.samples) {
        details.append(
          el('p', q.question),
          el('p', `Answer: ${q.correct}. Other choices: ${q.wrong.join('; ')}`),
          el('p', `Source: "${q.quote}"`),
        )
      }
      row.append(details)
    }
    if (entry.whisper) {
      const details = document.createElement('details')
      details.append(el('summary', 'Read the transcript'), el('p', entry.whisper.transcript || '(no speech found)'))
      row.append(details)
    }
    box.append(row)
  }
  refreshButtons()
}

function save(entry: Entry) {
  results.push(entry)
  localStorage.setItem(RESULTS, JSON.stringify(results))
  render()
}

function onProgress(message: string, fraction: number) {
  $('status').textContent = message
  $<HTMLProgressElement>('bar').value = Math.min(1, fraction)
}

async function run(kind: Kind, model: string, job: () => Promise<Partial<Entry>>) {
  if (busy) return
  busy = true
  const base: Entry = {
    kind, model, device: device(), offline: !navigator.onLine, installed, at: new Date().toISOString(),
  }
  $('crash').hidden = true
  $('progress-card').hidden = false
  onProgress('Starting', 0)
  $('progress-card').scrollIntoView({ block: 'center' })
  refreshButtons()
  // Safari closes a page that uses too much memory without an error. This note survives that.
  localStorage.setItem(RUNNING, JSON.stringify(base))
  const lock = await navigator.wakeLock?.request('screen').catch(() => undefined)
  let outcome: Partial<Entry>
  try {
    outcome = await job()
  } catch (error) {
    outcome = { error: error instanceof Error ? error.message : String(error) }
  }
  localStorage.removeItem(RUNNING)
  await lock?.release().catch(() => undefined)
  busy = false
  $('progress-card').hidden = true
  save({ ...base, ...outcome })
}

function recoverFromCrash() {
  const note = localStorage.getItem(RUNNING)
  if (!note) return
  localStorage.removeItem(RUNNING)
  const entry = JSON.parse(note) as Entry
  save({ ...entry, error: 'The page closed or reloaded during the test, probably from low memory' })
  $('crash').hidden = false
  $('crash').textContent = `The last test (${entry.model}) stopped before it finished. If you didn't close the page yourself, this device probably ran out of memory. Try a smaller model.`
}

async function showFacts() {
  const facts: [string, string][] = []
  const adapter = await navigator.gpu?.requestAdapter().catch(() => null)
  facts.push(['Graphics', adapter ? [adapter.info.vendor, adapter.info.architecture].filter(Boolean).join(' ') || 'WebGPU ready' : 'WebGPU not available'])
  if (adapter) {
    facts.push(['Largest buffer', `${(adapter.limits.maxStorageBufferBindingSize / 1e6).toFixed()} MB`])
    facts.push(['Half precision', adapter.features.has('shader-f16') ? 'Yes' : 'No'])
  }
  const persisted = (await navigator.storage?.persist?.()) ?? false
  const estimate = await navigator.storage?.estimate?.()
  facts.push(['Protected storage', persisted ? 'Yes' : 'Not yet (add to Home Screen)'])
  if (estimate?.quota) facts.push(['Storage allowed', `${(estimate.quota / 1e9).toFixed(1)} GB`])
  $('facts').replaceChildren(...facts.flatMap(([k, v]) => [el('dt', k), el('dd', v)]))
  return Object.fromEntries(facts)
}

function showNetwork() {
  $('network').textContent = navigator.onLine ? 'Online' : 'Offline'
}

$('model').append(...models.map((m) => new Option(m.label, m.id)))
setDevice(localStorage.getItem(DEVICE) ?? (isIpad ? 'iPad Air M2' : 'Laptop'))
for (const input of document.querySelectorAll<HTMLInputElement>('[name=device]')) {
  input.addEventListener('change', () => {
    localStorage.setItem(DEVICE, input.value)
    setDevice(input.value)
  })
}
$('media').addEventListener('change', refreshButtons)
$('run-llm').addEventListener('click', () => {
  const model = $<HTMLSelectElement>('model').value
  const own = splitText($<HTMLTextAreaElement>('source').value).slice(0, 5)
  void run('questions', model, async () => {
    const { runLlm } = await import('./llm')
    return {
      source: own.length ? 'own text' : 'sample',
      llm: await runLlm(model, own.length ? own : samplePassages, onProgress),
    }
  })
})
$('run-whisper').addEventListener('click', () => {
  const file = $<HTMLInputElement>('media').files?.[0]
  if (!file) return
  void run('transcription', 'Whisper base', async () => {
    const { runWhisper } = await import('./whisper')
    return { whisper: await runWhisper(file, MAX_AUDIO_SECONDS, onProgress) }
  })
})
$('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(JSON.stringify({ facts, results }, null, 1))
    $('copied').textContent = 'Copied. Paste it into the chat.'
  } catch {
    $('copied').textContent = 'Copying was blocked. Take a screenshot of the results instead.'
  }
})
$('clear').addEventListener('click', () => {
  results.length = 0
  localStorage.removeItem(RESULTS)
  $('copied').textContent = ''
  render()
})
addEventListener('online', showNetwork)
addEventListener('offline', showNetwork)

function showOfflineCopy(text: string) {
  $('offline-copy').textContent = text
}

const updateApp = registerSW({
  onRegisterError() {
    showOfflineCopy('Could not save for offline. Reload to try again')
  },
  onNeedRefresh() {
    $('update').hidden = false
  },
})
$('update').addEventListener('click', () => void updateApp(true))

$('install').hidden = !isIpad || installed

void navigator.serviceWorker?.ready.then(() => showOfflineCopy('Page saved for offline'))

let facts: Record<string, string> = {}
showNetwork()
render()
recoverFromCrash()
facts = await showFacts()
