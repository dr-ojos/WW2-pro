import {command} from './command.js'
import {studio} from './studio.js'
import {battle} from './battle.js'
import {view} from './view.js'
import {dist} from './world.js'
const $=s=>document.getElementById(s)
const canvas=$('overlay'),modal=$('modal')
let messageTimer,paused=false,speed=1,enabled=true,audio,noise,pan,dragMap,key=new Set()
function report(msg){
  clearTimeout(messageTimer);$('alert').textContent=msg
  messageTimer=setTimeout(()=>{$('alert').textContent=paused?'Pausa táctica':''},3400)
}
function audioStart(){
  if(audio||!enabled)return
  audio=new AudioContext()
  noise=audio.createBuffer(1,audio.sampleRate,audio.sampleRate)
  const d=noise.getChannelData(0)
  for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
}
function sound(type,p){
  if(!audio||!enabled)return
  const loud=.6/(1+dist(p,v.center)/250)
  const src=audio.createBufferSource(),lp=audio.createBiquadFilter(),vol=audio.createGain()
  const t=audio.currentTime,boom=type==='boom'
  src.buffer=noise;lp.frequency.setValueAtTime(boom?780:3300,t)
  lp.frequency.exponentialRampToValueAtTime(boom?65:270,t+(boom?.52:.13))
  vol.gain.setValueAtTime(loud*(boom?.88:.21),t);vol.gain.exponentialRampToValueAtTime(.0001,t+(boom?.95:.25))
  src.connect(lp).connect(vol).connect(audio.destination);src.start()
}
const game=battle(report,sound),v=view(game)
const editor=studio(v)
const friendly=()=>game.units.filter(u=>!u.team&&u.hp)
const selected=()=>friendly().filter(u=>v.selected.has(u))
const group=i=>friendly().filter(u=>u.group===i)
function move(p){Object.assign(v.center,{x:p.x,z:p.z});v.adjust()}
function center(){
  const list=selected()
  if(!list.length)return
  const sum=k=>list.reduce((s,u)=>s+u[k],0)/list.length
  move({x:sum('x'),z:sum('z')})
}
function pick(i,focus=false){v.selected=new Set(group(i));if(focus)center()}
pick(1)
const commandPanel=command(game,v,selected,report)
const icon=tank=>'<svg viewBox="0 0 32 20" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="1" y="1" width="30" height="18"/>'+(tank?'<ellipse cx="16" cy="10" rx="12" ry="6"/>':'<path d="M1 1L31 19M1 19L31 1"/>')+'</svg>'
const names=['Alfa','Bravo','Charlie']
for(const [i,b] of game.bases.entries()){
  const btn=document.createElement('button')
  btn.innerHTML='<kbd>'+(i+1)+'</kbd>'+names[i]+'<span class="units">'+icon(true)+'<span></span>'+icon(false)+'<span></span></span>'
  btn.onclick=()=>pick(i);btn.ondblclick=()=>pick(i,true);$('groups').append(btn)
  const sec=document.createElement('button')
  sec.innerHTML='<i></i>'+b.name
  sec.onclick=()=>move({x:b.x-80,z:b.z});$('sectors').append(sec)
}
function update(){
  commandPanel.update()
  const two=n=>String(Math.floor(n)).padStart(2,'0')
  $('clock').textContent=two(game.time/60)+':'+two(game.time%60)
  $('mission').textContent=game.held?'RESISTE '+Math.ceil(65-game.held)+' S':'CONTROLA LOS TRES PUENTES'
  const list=selected()
  $('selected').textContent=list.length===1?'1 SELECCIONADA':list.length?list.length+' SELECCIONADAS':'SIN SELECCIÓN'
  $('count').textContent=friendly().length+' unidades en pie'
  $('artyLabel').textContent=game.cool?Math.ceil(game.cool)+' s':'Artillería'
  $('dig').disabled=!list.some(u=>!u.tank&&!u.dig)
  $('dig').classList.toggle('active',list.some(u=>u.dig))
  $('arty').disabled=!!game.cool;$('arty').classList.toggle('active',v.art)
  for(let i=0;i<3;i++){
    const btn=$('groups').children[i],g=group(i)
    btn.disabled=!g.length
    btn.classList.toggle('active',list.some(u=>u.group===i))
    const nums=btn.querySelectorAll('.units span')
    nums[0].textContent=g.filter(u=>u.tank).length;nums[1].textContent=g.filter(u=>!u.tank).length
    $('sectors').children[i].classList.toggle('owned',game.bases[i].owned)
  }
  if(game.result&&modal.hidden){
    $('title').textContent=game.result
    $('brief').textContent=game.result==='Victoria'?'Has asegurado los tres puentes. Quedan '+friendly().length+' unidades operativas.':'Has perdido la infantería necesaria para tomar los puentes.'
    $('guide').hidden=true;$('resume').hidden=true;modal.hidden=false
  }
}
function stop(){v.plan=null;for(const u of selected()){u.path=[];u.focus=null;u.halt=true;u.dig=0;u.seeking=false}v.art=false}
function arty(){
  commandPanel.hide();v.plan=null
  if(!game.cool){v.art=!v.art;report(v.art?'Clic para bombardear · Esc para cancelar':'')}
}
function pause(){
  paused=!paused;$('pause').textContent=paused?'▶':'Ⅱ'
  report(paused?'Pausa táctica · Puedes dar órdenes':'')
}
function help(){if(!game.result){modal.hidden=!modal.hidden;v.drag=pan=null;key.clear()}}
$('pause').onclick=pause;$('help').onclick=$('resume').onclick=help
$('reset').onclick=()=>location.reload()
$('speed').onclick=()=>{speed=speed===1?2:1;$('speed').textContent=speed+'×'}
$('sound').onclick=()=>{enabled=!enabled;$('sound').textContent=enabled?'♫':'×♫';audioStart()}
$('dig').onclick=()=>{v.art=false;game.dig(selected())}
$('center').onclick=center;$('stop').onclick=stop;$('arty').onclick=arty
window.addEventListener('pointerdown',audioStart)
window.addEventListener('contextmenu',e=>e.preventDefault())
window.addEventListener('keydown',e=>{
  if(editor.active){if(e.key==='Escape')editor.cancel();return}
  if(e.code==='KeyT'&&modal.hidden){commandPanel.hide();v.plan=null;editor.open();key.clear();return}
  if(e.code==='Space'||e.key.startsWith('Arrow'))e.preventDefault()
  if(e.repeat)return
  audioStart()
  if(!modal.hidden){if(['Escape','KeyH'].includes(e.code))help();return}
  key.add(e.code)
  if(/^Digit[123]$/.test(e.code))pick(Number(e.key)-1,true)
  switch(e.code){
    case 'KeyB':commandPanel.toggle('buildPanel');break
    case 'KeyI':commandPanel.toggle('inspect');break
    case 'KeyG':$('dig').click();break
    case 'KeyS':stop();break
    case 'KeyR':arty();break
    case 'KeyF':center();break
    case 'KeyA':v.selected=new Set(friendly());break
    case 'KeyM':$('sound').click();break
    case 'Space':pause();break
    case 'KeyH':help();break
    case 'Escape':if(commandPanel.active)commandPanel.hide();else if(v.plan)v.plan=null;else if(v.art)v.art=false;else v.selected.clear();v.drag=null;report('');break
  }
})
window.addEventListener('keyup',e=>key.delete(e.code))
window.addEventListener('blur',()=>{key.clear();pan=v.drag=null;dragMap=false})
function nearest(x,y,team){
  let target=null,d=Infinity
  for(const u of game.units){
    if(!u.visible||!u.hp||u.team!==team)continue
    for(const man of u.men||[])if(man.hp){
      const pt=v.project(man),r=Math.hypot(x-pt.x,y-pt.y+2*v.scale())
      if(r<Math.max(8,v.scale()*4)&&r<d){d=r;target=u}
    }
    const p=v.project(u)
    const r=Math.min(Math.hypot(x-p.x,y-p.y+2*v.scale()),Math.hypot(x-p.x,y-p.y+(u.tank?9:10)*v.scale()+7))
    if(r<Math.max(15,v.scale()*10)&&r<d){target=u;d=r}
  }
  return target
}
function order(p,target){
  if(v.art){v.art=false;report('');return}
  if(!selected().length){report('Selecciona un pelotón con 1, 2 o 3');return}
  game.order(selected(),target||p,target)
  if(target)report('Fuego concentrado')
}
canvas.onpointerdown=e=>{
  const {clientX:x,clientY:y}=e
  canvas.setPointerCapture(e.pointerId)
  if(e.button===2&&v.plan){v.plan=null;report('');return}
  if(e.button===2)order(v.ground(x,y),nearest(x,y,1))
  if(e.button===1)pan={x,y}
  if(e.button===0){
    if(v.plan){if(game.request(v.plan,v.ground(x,y)))v.plan=null;return}
    if(v.art){game.barrage(v.ground(x,y));v.art=false;report('Artillería en camino');return}
    v.drag={x,y}
  }
}
canvas.onpointermove=e=>{
  const x=e.clientX,y=e.clientY
  v.pointer={x,y}
  if(pan){v.shift(pan.x-x,pan.y-y);pan={x,y}}
}
canvas.onpointerup=e=>{
  if(e.button===1)pan=null
  if(!v.drag||e.button!==0)return
  const {x,y}=v.drag,dx=e.clientX,dy=e.clientY
  v.drag=null
  if(!e.shiftKey)v.selected.clear()
  if(Math.hypot(dx-x,dy-y)<7){
    const u=nearest(x,y,0)
    if(u)v.selected.has(u)?v.selected.delete(u):v.selected.add(u)
  }else for(const u of friendly()){
    const p=v.project(u)
    if((p.x-x)*(p.x-dx)<=0&&(p.y-y)*(p.y-dy)<=0)v.selected.add(u)
  }
}
canvas.onwheel=e=>{
  e.preventDefault()
  const before=v.ground(e.clientX,e.clientY)
  v.span*=Math.exp(Math.max(-.28,Math.min(.28,e.deltaY*.0016)));v.adjust()
  const after=v.ground(e.clientX,e.clientY)
  move({x:v.center.x+before.x-after.x,z:v.center.z+before.z-after.z})
}
function mapPoint(e){
  const r=$('map').getBoundingClientRect()
  return {x:3600*((e.clientX-r.left)/r.width-.5),z:2400*((e.clientY-r.top)/r.height-.5)}
}
$('map').onpointerdown=e=>{
  if(e.button===2)order(mapPoint(e))
  else{dragMap=true;$('map').setPointerCapture(e.pointerId);move(mapPoint(e))}
}
$('map').onpointermove=e=>{if(dragMap)move(mapPoint(e))}
$('map').onpointerup=()=>dragMap=false
let last=performance.now(),acc=0,nextUI=0
function frame(t){
  const delta=Math.max(0,Math.min(.18,(t-last)/1000));last=t
  if(editor.active){editor.draw()}else if(modal.hidden){
    const d=delta*innerWidth*.65
    if(key.size)v.shift(d*(key.has('ArrowRight')-key.has('ArrowLeft')),d*(key.has('ArrowDown')-key.has('ArrowUp')))
    if(!paused){
      acc+=delta*speed
      while(acc>=1/30){game.step(1/30);acc-=1/30}
    }
    if(t>nextUI){update();nextUI=t+100}
    v.draw()
  }
  requestAnimationFrame(frame)
}
update();requestAnimationFrame(frame)
setTimeout(()=>{$('tip').hidden=true},16000)
