import { store } from './store'

/** What is being read aloud right now, or empty. */
export const speaking = store('')
export const canSpeak = 'speechSynthesis' in window

const filipino = /\b(ang|mga|ay|ng|sa)\b/gi

/** Prefers voices stored on the device, because the others need internet. */
function voiceFor(text: string) {
  const language = (text.match(filipino)?.length ?? 0) > text.split(' ').length * 0.12 ? /^(fil|tl)/i : /^en/i
  const voices = speechSynthesis.getVoices().filter((v) => language.test(v.lang))
  return voices.find((v) => v.localService && v.default) ?? voices.find((v) => v.localService) ?? voices[0]
}

export function hush() {
  speaking.set('')
  speechSynthesis.cancel()
}

/** Reads each piece in turn. Asking for the same thing again stops it. */
export function speak(id: string, pieces: string[]) {
  const same = speaking.get() === id
  hush()
  if (same) return
  speaking.set(id)
  // Long texts are cut off by some browsers, so each sentence is its own request.
  const lines = pieces.flatMap((p) => p.match(/[^.!?]+[.!?]*\s*/g) ?? [p]).filter((l) => l.trim())
  lines.forEach((line, i) => {
    const said = new SpeechSynthesisUtterance(line)
    const voice = voiceFor(line)
    if (voice) {
      said.voice = voice
      said.lang = voice.lang
    }
    said.rate = 0.95
    const end = () => i === lines.length - 1 && speaking.get() === id && speaking.set('')
    said.onend = end
    said.onerror = end
    speechSynthesis.speak(said)
  })
}

if (canSpeak) addEventListener('hashchange', hush)
