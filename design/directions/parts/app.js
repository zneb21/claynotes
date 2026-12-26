{
const $$=(s,r=document)=>[...r.querySelectorAll(s)]
const Q=[
{q:'Where do the light-dependent reactions happen?',a:['In the stroma','In the thylakoid membranes','In the cell wall','In the stomata'],c:1,s:'Slide 6',e:'Chlorophyll sits in the thylakoid membranes, so that is where light is caught, water is split and oxygen is released.',w:{0:'The stroma is where the Calvin cycle runs.',2:'The cell wall is outside the chloroplast and only supports the cell.',3:'Stomata are pores that let gases in and out of the leaf.'}},
{q:'Why does closing the stomata slow photosynthesis?',a:['Less light can reach the chlorophyll inside the leaf','Sugar can no longer leave the leaf through its veins','Less carbon dioxide can enter for the Calvin cycle','Oxygen builds up and breaks the thylakoid membranes'],c:2,s:'Slide 11',e:'Carbon dioxide enters through open stomata, and the Calvin cycle needs it to build sugar.',w:{0:'Stomata do not control how much light reaches the leaf.',1:'Sugar moves through the veins, not the stomata.',3:'Extra oxygen does not break the membranes.'}}]
// Answers sit 2 by 2 when every one is short enough to read at a glance there, or else in one column
const fit=(box)=>{
 box.classList.remove('two')
 if(!box.offsetWidth||box.offsetWidth<560)return
 box.classList.add('two')
 const lines=(e)=>Math.round(e.offsetHeight/parseFloat(getComputedStyle(e).lineHeight))
 if([...box.querySelectorAll('.choice>span')].some(e=>e.textContent.length>36||lines(e)>2))box.classList.remove('two')
}
const seen=new WeakMap(),watch=new ResizeObserver(es=>es.forEach(({target:t,contentRect:r})=>{if(seen.get(t)!==r.width){seen.set(t,r.width);fit(t)}}))
let dir='d',screen='today',timer
const look=document.querySelector('.look')
try{dir=localStorage.getItem('claynotes-theme')||dir}catch{/* storage can be blocked */}
function show(){
 $$('.dir').forEach(d=>{d.hidden=d.dataset.dir!==dir;d.scrollTop=0})
 $$('[data-screen]').forEach(s=>s.hidden=s.dataset.screen!==screen)
 $$('[data-dir-to]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.dirTo===dir))
 $$('.picker [data-go]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.go===screen))
 $$('.dir [data-go]').forEach(b=>b.dataset.go===screen&&b.closest('nav')?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'))
 try{history.replaceState(0,'','#'+dir+'-'+screen)}catch{/* the preview still works without it */}
}
function quiz(root,n){
 const k=Q[n],box=root.querySelector('[data-choices]'),fb=root.querySelector('[data-feedback]')
 const pieces=(d)=>$$('[data-piece]',root).forEach(p=>p.classList.toggle('on',+p.dataset.piece<d))
 let pick=-1
 root.dataset.state='ask';pieces(6+n)
 $$('[data-n]',root).forEach(e=>e.textContent=7+n)
 root.querySelector('[data-q]').innerHTML=k.q.replace('light-dependent','<span style="white-space:nowrap">light-dependent</span>')
 const face=(ok)=>root.closest('.D')?'<span class="face"><img src="img/face-'+(ok?'yes':'no')+'.webp" alt=""></span>':''
 fb.className='';fb.innerHTML='<p class="wait">Choose an answer. You can change it before checking.</p>'
 const check=(sure)=>{
  const ok=pick===k.c;root.dataset.state=ok?'right':'wrong';pieces(7+n)
  ;[...box.children].forEach((x,j)=>{x.disabled=true;x.removeAttribute('aria-pressed')
   if(j===k.c||j===pick){x.classList.add(j===k.c?'yes':'no');x.querySelector('i').innerHTML='<svg width="26" height="26"><use href="#i-'+(j===k.c?'yes':'no')+'"/></svg>'}})
  fb.className='';fb.innerHTML=face(ok)+'<div><strong></strong><p></p></div><button type="button" class="go">'+(n<1?'Next':'See results')+'</button>'
  fb.querySelector('strong').textContent=ok?(sure?'That is right':'Right, and worth another look'):(sure?'Not quite. This one comes back first':'Not quite')
  fb.querySelector('p').innerHTML=(ok?'':k.w[pick]+' ')+k.e+' <button type="button" class="txt" data-soon>'+k.s+'</button>'
  const go=fb.querySelector('.go');go.onclick=()=>{if(n<1)quiz(root,n+1);else{quiz(root,0);screen='results';show()}}
  go.focus({preventScroll:true});fb.scrollIntoView({block:'nearest'})
 }
 box.replaceChildren(...k.a.map((t,i)=>{
  const b=document.createElement('button');b.className='choice';b.type='button'
  b.innerHTML='<i>'+'ABCD'[i]+'</i><span></span>';b.querySelector('span').textContent=t
  b.onclick=()=>{
   pick=i;[...box.children].forEach(x=>x.setAttribute('aria-pressed',x===b))
   if(fb.className==='sure')return
   fb.className='sure';fb.innerHTML='<p>How sure are you?</p><button type="button" class="go">I am sure</button><button type="button" class="go alt">I am guessing</button>'
   fb.scrollIntoView({block:'nearest'});fb.children[1].onclick=()=>check(true);fb.children[2].onclick=()=>check(false)
  }
  return b}))
 fit(box);watch.observe(box)
}
const cover=(q,open)=>{q.setAttribute('aria-expanded',open);q.nextElementSibling.hidden=!open}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return
 if(b.dataset.dirTo){dir=b.dataset.dirTo;try{localStorage.setItem('claynotes-theme',dir)}catch{/* storage can be blocked */}show()}
 else if('look'in b.dataset)look.showModal()
 else if(b.className==='done')look.close()
 else if(b.dataset.go){screen=b.dataset.go;show()}
 else if(b.dataset.len){$$('[data-len]',b.parentNode).forEach(x=>x.setAttribute('aria-pressed',x===b));const p=b.closest('.dir');p.dataset.len=b.dataset.len}
 else if(b.className==='q')cover(b,b.getAttribute('aria-expanded')!=='true')
 else if('all'in b.dataset){const open=b.textContent.startsWith('Show');$$('.q',b.closest('.notes')).forEach(q=>cover(q,open));b.textContent=open?'Cover all answers':'Show all answers'}
 else if('soon'in b.dataset){const t=document.querySelector('.toast');t.hidden=false;clearTimeout(timer);timer=setTimeout(()=>t.hidden=true,1800)}
})
const m=location.hash.match(/^#([ad])-(today|document|quiz|results)$/);if(m){dir=m[1];screen=m[2]}
$$('.quiz').forEach(r=>quiz(r,0));show()
}
