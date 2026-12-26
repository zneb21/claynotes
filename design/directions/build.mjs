// Joins the parts into one page: node design/directions/build.mjs
import { readFileSync as r, writeFileSync } from 'node:fs'
const p = (f) => r(new URL(`./parts/${f}`, import.meta.url), 'utf8')
const page = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Claynotes design directions</title>
<meta name="claude:search" content="Four visual directions for Claynotes, an offline iPad study app. Switch between Handmade, Glazed, Strata and Paper and clay looks and see the Today, Document and Quiz screens of each. Clay mockups with working quiz answers and sample biology content.">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bagel+Fat+One&family=Bricolage+Grotesque:wght@700&family=DM+Sans:wght@500;600;700&family=Kalam:wght@400;700&family=Familjen+Grotesk:wght@500;700&family=M+PLUS+Rounded+1c:wght@500;700;800&family=Nunito:wght@600;700;800&display=swap">
<style>${['base.css', 'a.css', 'b.css', 'c.css', 'd.css'].map(p).join('\n')}</style></head><body>
<header class="picker"><div role="group" aria-label="Look"><button data-dir-to="a">A. Handmade</button><button data-dir-to="b">B. Glazed</button><button data-dir-to="c">C. Strata</button><button data-dir-to="d">D. Paper and clay</button></div>
<div role="group" aria-label="Screen"><button data-go="today">Today</button><button data-go="document">Document</button><button data-go="quiz">Quiz</button></div></header>
<main style="min-height:0">${['a.html', 'b.html', 'c.html', 'd.html'].map(p).join('\n')}</main>
<p class="toast" role="status" hidden>Not part of this preview</p>
${p('defs.svg')}<script>${p('app.js')}</script></body></html>`
writeFileSync(new URL('./index.html', import.meta.url), page)
