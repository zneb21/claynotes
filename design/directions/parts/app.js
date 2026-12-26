{
const $$=(s,r=document)=>[...r.querySelectorAll(s)]
const Q=[
{q:'Where do the light-dependent reactions happen?',a:['In the stroma','In the thylakoid membranes','In the cell wall','In the stomata'],c:1,s:'Slide 6',e:'The light-dependent reactions happen in the thylakoid membranes, where water is split and oxygen is released.'},
{q:'What does a plant save when its stomata close?',a:['Light','Sugar','Water','Oxygen'],c:2,s:'Slide 11',e:'Stomata usually close when the plant is short of water, which saves moisture but slows photosynthesis.'}]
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
 const k=Q[n%Q.length],box=root.querySelector('[data-choices]'),fb=root.querySelector('[data-feedback]')
 root.dataset.state='ask'
 root.style.setProperty('--done',6+n)
 $$('[data-n]',root).forEach(e=>e.textContent=7+n)
 root.querySelector('[data-q]').innerHTML=k.q.replace('light-dependent','<span style="white-space:nowrap">light-dependent</span>')
 fb.innerHTML='';box.replaceChildren(...k.a.map((t,i)=>{
  const b=document.createElement('button');b.className='choice';b.type='button'
  b.innerHTML='<i>'+'ABCD'[i]+'</i><span></span>';b.querySelector('span').textContent=t
  b.onclick=()=>{
   if(root.dataset.state!=='ask')return
   const ok=i===k.c;root.dataset.state=ok?'right':'wrong';root.style.setProperty('--done',7+n)
   ;[...box.children].forEach((x,j)=>{x.disabled=true
    if(j===k.c||j===i){x.classList.add(j===k.c?'yes':'no');x.querySelector('i').innerHTML='<svg width="26" height="26"><use href="#i-'+(j===k.c?'yes':'no')+'"/></svg>'}})
   fb.innerHTML='<div><strong></strong><p></p></div><button type="button" class="go">'+(n<1?'Next question':'Start again')+'</button>'
   fb.querySelector('strong').textContent=ok?'That is right.':'Not quite. It is '+k.a[k.c].replace(/^In/,'in').toLowerCase()+'.'
   fb.querySelector('p').textContent='“'+k.e+'” '+k.s
   fb.querySelector('.go').onclick=()=>quiz(root,(n+1)%2)
   $$('[data-piece]',root).forEach(p=>p.classList.toggle('on',+p.dataset.piece<7+n))
  }
  return b}))
 $$('[data-piece]',root).forEach(p=>p.classList.toggle('on',+p.dataset.piece<6+n))
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return
 if(b.dataset.dirTo){dir=b.dataset.dirTo;try{localStorage.setItem('claynotes-theme',dir)}catch{/* storage can be blocked */}show()}
 else if('look'in b.dataset)look.showModal()
 else if(b.className==='done')look.close()
 else if(b.dataset.go){screen=b.dataset.go;show()}
 else if(b.dataset.len){$$('[data-len]',b.parentNode).forEach(x=>x.setAttribute('aria-pressed',x===b));const p=b.closest('.dir');p.dataset.len=b.dataset.len}
 else if('soon'in b.dataset){const t=document.querySelector('.toast');t.hidden=false;clearTimeout(timer);timer=setTimeout(()=>t.hidden=true,1800)}
})
const m=location.hash.match(/^#([ad])-(today|document|quiz)$/);if(m){dir=m[1];screen=m[2]}
$$('.quiz').forEach(r=>quiz(r,0));show()
}
