import type { Doc, Kind, Unit } from '../../data/db'

export const kindNames: Record<Kind, string> = { pdf: 'PDF', docx: 'Word', pptx: 'Slides', text: 'Text', image: 'Image', audio: 'Audio', video: 'Video' }
const units: Record<Unit, string> = { page: 'page', slide: 'slide', section: 'section', time: 'part' }

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
export const unitName = (unit: Unit, n: number) => `${units[unit][0]!.toUpperCase()}${units[unit].slice(1)} ${n}`
export const size = (bytes: number) => (bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1e3))} KB` : bytes < 1e9 ? `${Math.round(bytes / 1e6)} MB` : `${(bytes / 1e9).toFixed(1)} GB`)
export const summary = (d: Doc) => `${kindNames[d.kind]} · ${d.partCount ? plural(d.partCount, units[d.unit]) : size(d.size)}`
