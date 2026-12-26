// Joins the parts into one page: node design/directions/build.mjs
import { readFileSync as r, writeFileSync } from 'node:fs'
const p = (f) => r(new URL(`./parts/${f}`, import.meta.url), 'utf8')
const page = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Claynotes design directions</title>
<meta name="claude:search" content="The two themes of Claynotes, an offline iPad study app. Switch between Handmade and Paper and clay and see the Today, Document and Quiz screens of each. Clay mockups with working quiz answers and sample biology content.">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bagel+Fat+One&family=Bricolage+Grotesque:wdth,wght@75..100,700..800&family=DM+Sans:wght@500;600;700&family=Kalam:wght@400;700&family=Familjen+Grotesk:wght@500;700&family=M+PLUS+Rounded+1c:wght@500;700;800&family=Nunito:wght@600;700;800&display=swap">
<style>${['base.css', 'a.css', 'd.css'].map(p).join('\n')}</style></head><body>
<header class="picker"><div role="group" aria-label="Theme"><button data-dir-to="a">Handmade</button><button data-dir-to="d">Paper and clay</button></div>
<div role="group" aria-label="Screen"><button data-go="today">Today</button><button data-go="document">Document</button><button data-go="quiz">Quiz</button></div></header>
<main style="min-height:0">${['a.html', 'd.html'].map(p).join('\n')}</main>
<p class="toast" role="status" hidden>Not part of this preview</p>
<dialog class="look" aria-labelledby="lk"><h2 id="lk">Theme</h2><div><button data-dir-to="a"><img src="img/theme-a.webp" alt="" width="590" height="410">Handmade</button><button data-dir-to="d"><img src="img/theme-d.webp" alt="" width="590" height="410">Paper and clay</button></div><button class="done">Done</button></dialog>
${p('defs.svg')}<script>${p('app.js')}</script></body></html>`
writeFileSync(new URL('./index.html', import.meta.url), page)
