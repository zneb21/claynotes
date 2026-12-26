import type { Kind, Unit } from '../../data/db'

export type RawPart = { title: string; text: string; seconds?: number }
export type Reading = { unit: Unit; parts: RawPart[] }

/** An error whose message is written for the person using the app. */
export class ReadError extends Error {}

const byExtension: Record<string, Kind> = {
  pdf: 'pdf', docx: 'docx', pptx: 'pptx', txt: 'text', md: 'text', markdown: 'text',
  png: 'image', jpg: 'image', jpeg: 'image', webp: 'image', heic: 'image',
  mp3: 'audio', m4a: 'audio', wav: 'audio', aac: 'audio', ogg: 'audio', flac: 'audio',
  mp4: 'video', mov: 'video', m4v: 'video', webm: 'video', mkv: 'video',
}

export const accepted = Object.keys(byExtension).map((e) => `.${e}`).join(',')

export function kindOf(name: string, type = ''): Kind {
  const extension = name.toLowerCase().split('.').pop() ?? ''
  const known = byExtension[extension]
  if (known) return known
  const old = { doc: 'docx', ppt: 'pptx' }[extension]
  if (old) throw new ReadError(`This is an older .${extension} file. Open it in ${extension === 'doc' ? 'Word' : 'PowerPoint'} or Google Drive, save it as .${old}, then add that one.`)
  if (type === 'application/pdf') return 'pdf'
  for (const kind of ['image', 'audio', 'video'] as const) if (type.startsWith(`${kind}/`)) return kind
  if (type.startsWith('text/')) return 'text'
  throw new ReadError('Claynotes cannot read this kind of file. Try PDF, Word, PowerPoint, text, images, audio or video.')
}
