/** Turns speech into text. Works in many languages, including English and Filipino. */
export const WHISPER = 'onnx-community/whisper-base'
export const WHISPER_BYTES = 0.2e9
export const NEEDS_LISTENER = 'Recordings need the listening model. Download it once in Settings, then this file is read by itself.'

export type Model = { id: string; name: string; bytes: number; about: string }

export const models: Model[] = [
  { id: 'Qwen3.5-4B-q4f16_1-MLC', name: 'Large', bytes: 2.4e9, about: 'Best writing. For laptops with a graphics card.' },
  { id: 'Qwen3.5-2B-q4f16_1-MLC', name: 'Medium', bytes: 1.1e9, about: 'Good writing. For an iPad Air M2 or a newer laptop.' },
  { id: 'Llama-3.2-1B-Instruct-q4f16_1-MLC', name: 'Small', bytes: 0.7e9, about: 'Simpler writing. For iPads with less memory.' },
]

export const isIpad = () => navigator.maxTouchPoints > 1 && /Mac|iPad/.test(navigator.userAgent)

/** The browser does not say which iPad it is, so this assumes the M2. A crash suggests a smaller one. */
export const recommended = () => (isIpad() ? models[1]! : navigator.maxTouchPoints > 1 && screen.width < 700 ? models[2]! : models[0]!)

export async function canRunModels() {
  const gpu = (navigator as { gpu?: { requestAdapter(): Promise<{ features: { has(f: string): boolean } } | null> } }).gpu
  try {
    return !!(await gpu?.requestAdapter())?.features.has('shader-f16')
  } catch {
    return false
  }
}
