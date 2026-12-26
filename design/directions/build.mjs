// Joins the parts into one page: node design/directions/build.mjs
import { readFileSync as r, writeFileSync } from 'node:fs'
import { screens } from './parts/screens.mjs'
import { themes } from './parts/themes.mjs'
const p = (f) => r(new URL(`./parts/${f}`, import.meta.url), 'utf8')
// Fonts are built into the page, so it looks the same with no internet
const font = (name, pkg, file, weight) => `@font-face{font-family:'${name}';font-weight:${weight};font-display:block;src:url(data:font/woff2;base64,${r(new URL(`../../node_modules/${pkg}/files/${file}.woff2`, import.meta.url)).toString('base64')}) format('woff2')}`
const fonts = [
  font('Bagel Fat One', '@fontsource/bagel-fat-one', 'bagel-fat-one-latin-400-normal', 400),
  font('Nunito', '@fontsource-variable/nunito', 'nunito-latin-wght-normal', '200 1000'),
  font('Gabarito', '@fontsource-variable/gabarito', 'gabarito-latin-wght-normal', '400 900'),
  font('DM Sans', '@fontsource-variable/dm-sans', 'dm-sans-latin-wght-normal', '100 1000'),
].join('\n')
const page = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Claynotes design directions</title>
<meta name="claude:search" content="The two themes of Claynotes, an offline iPad study app. Switch between Handmade and Paper and clay and see the Today, Document, Quiz and Results screens of each. Clay mockups with working quiz answers and sample biology content.">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>${fonts}
${['base.css', 'layout.css', 'a.css', 'd.css'].map(p).join('\n')}</style></head><body>
<header class="picker"><div role="group" aria-label="Theme"><button data-dir-to="a">Handmade</button><button data-dir-to="d">Paper and clay</button></div>
<div role="group" aria-label="Screen"><button data-go="today">Today</button><button data-go="document">Document</button><button data-go="quiz">Quiz</button><button data-go="results">Results</button></div></header>
<main style="min-height:0">${themes.map(screens).join('\n')}</main>
<p class="toast" role="status" hidden>Not part of this preview</p>
<dialog class="look" aria-labelledby="lk"><h2 id="lk">Theme</h2><div><button data-dir-to="a"><img src="img/theme-a.webp" alt="" width="590" height="410">Handmade</button><button data-dir-to="d"><img src="img/theme-d.webp" alt="" width="590" height="410">Paper and clay</button></div><button class="done">Done</button></dialog>
${p('defs.svg')}<script>${p('app.js')}</script></body></html>`
writeFileSync(new URL('./index.html', import.meta.url), page)
