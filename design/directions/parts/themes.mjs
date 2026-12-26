import { readFileSync } from 'node:fs'
const scene = readFileSync(new URL('./handmade-scene.svg', import.meta.url), 'utf8')
const f = 'filter="url(#clay)"'
const small = (inner) => `<svg viewBox="0 0 120 100" aria-hidden="true">${inner}</svg>`
const drawn = {
  biology: small(`<g ${f}><path d="M58 60C28 56 20 34 24 12c26 4 40 22 38 48z" fill="#6fae83"/><path d="M62 58c0-22 14-36 38-36-2 24-16 38-38 36z" fill="#8cc79a"/><path d="M36 58h48l-6 30q-1 6-7 6H49q-6 0-7-6z" fill="#ca6180"/></g>`),
  economics: small(`<g ${f}><rect x="14" y="66" width="56" height="20" rx="10" fill="#e3b04b"/><rect x="18" y="46" width="56" height="20" rx="10" fill="#f2cf75"/><rect x="13" y="26" width="56" height="20" rx="10" fill="#e3b04b"/><circle cx="84" cy="64" r="24" fill="#f2cf75"/></g>`),
  computing: small(`<g ${f}><rect x="22" y="10" width="76" height="58" rx="13" fill="#fffef2"/><rect x="14" y="74" width="92" height="17" rx="8" fill="#ca6180"/></g><rect x="33" y="21" width="54" height="36" rx="6" fill="#2e2a3b"/><path d="M42 33h18M42 45h30" stroke="#fcb7c7" stroke-width="5" stroke-linecap="round"/>`),
  unsorted: small(`<g ${f}><rect x="16" y="20" width="46" height="60" rx="9" fill="#9ed3dc" transform="rotate(-12 39 50)"/><rect x="58" y="20" width="46" height="60" rx="9" fill="#fffef2" transform="rotate(12 81 50)"/><rect x="36" y="18" width="48" height="66" rx="9" fill="#fcb7c7"/></g><path d="M46 38h28M46 51h20" stroke="#9c3d5c" stroke-width="5" stroke-linecap="round"/>`),
}
const dab = `<svg class="cheer" viewBox="0 0 260 230" aria-hidden="true"><g ${f}><path d="M44 214C18 130 36 44 118 40c84-4 108 74 92 174z" fill="#9ed3dc"/><path d="M200 130c22-12 32-30 34-52 2-14 24-14 25 2 2 36-18 66-48 80z" fill="#9ed3dc"/><path d="M50 138C28 126 18 108 16 86 14 72-8 72-9 88c-2 36 18 66 48 80z" fill="#9ed3dc"/></g><path d="M82 112q12-17 24 0M138 112q12-17 24 0" fill="none" stroke="#2e2a3b" stroke-width="7" stroke-linecap="round"/><path d="M102 134q20 30 40 0z" fill="#9c3d5c"/><ellipse cx="72" cy="136" rx="13" ry="8" fill="#ca6180" opacity=".45"/><ellipse cx="172" cy="136" rx="13" ry="8" fill="#ca6180" opacity=".45"/></svg>`
const pic = (name, alt) => `<picture><source media="(max-width:900px)" srcset="img/${name}-tall.webp"><img src="img/${name === 'hero' ? 'hero-wide' : name}.webp" alt="${alt}"></picture>`

export const themes = [
  { id: 'a', cls: 'A', hero: `<div class="hill"></div>${scene}`, results: `<div class="hill"></div>${dab}`, subject: (k) => drawn[k], cell: '<svg class="chloro" viewBox="0 0 400 230" role="img" aria-label="Diagram of a chloroplast with stacks of discs inside"><use href="#chloro" filter="url(#clays)"/></svg>' },
  { id: 'd', cls: 'D', hero: pic('hero', 'A clay tarsier hugging a giant pencil beside a tall stack of flashcards'), results: pic('results', 'The clay tarsier smiling with its eyes closed'), subject: (k) => `<img src="img/${k}.webp" alt="" width="720" height="460">`, cell: '<img src="img/chloroplast.webp" alt="Clay model of a chloroplast, a green dish holding stacks of round discs">' },
]
