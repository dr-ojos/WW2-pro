import {rounds} from './mounted-fire.js'
import {badgeHeight} from './scale.js'
import {tankAudio} from './tank-audio.js'
import {cannonAudio} from './cannon-audio.js'
import {combatAudio} from './combat-audio.js'
import {command} from './command.js'
import {studio} from './studio.js'
import {battle} from './battle.js'
import {view} from './view.js'
import {dist} from './world.js'
const $=s=>document.getElementById(s)
const canvas=$('overlay'),modal=$('modal')
const explosions=new Set()
let messageTimer,paused=false,speed=1,enabled=true,audio,engines,cannons,combat,noise,pan,dragMap,key=new Set()
function report(msg){
  clearTimeout(messageTimer);$('alert').textContent=msg
  messageTimer=setTimeout(()=>{$('alert').textContent=paused?'Pausa táctica':''},3400)
}
function audioStart(){
  if(!enabled)return
  if(audio){if(audio.state==='suspended')audio.resume();return}
  audio=new AudioContext()
  engines=tankAudio(audio)
  cannons=cannonAudio(audio)
  combat=combatAudio(audio,game.blocks)
  noise=audio.createBuffer(1,audio.sampleRate,audio.sampleRate)
  const d=noise.getChannelData(0)
  for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
}
function sound(type,p,detail){
  if(!audio||!enabled||document.hidden)return
  if(type==='cannon'&&cannons.fire(p,detail,v,innerWidth))return
  if(type!=='boom'&&type!=='cannon')return combat.event(type,p,detail,v,innerWidth,speed)
  const loud=.6/(1+dist(p,v.center)/250)
  const src=audio.createBufferSource(),lp=audio.createBiquadFilter(),vol=audio.createGain()
  const t=audio.currentTime
  src.buffer=noise;lp.frequency.setValueAtTime(780,t)
  lp.frequency.exponentialRampToValueAtTime(65,t+.52)
  vol.gain.setValueAtTime(loud*.88,t);vol.gain.exponentialRampToValueAtTime(.0001,t+.95)
  explosions.add(src)
  src.onended=()=>explosions.delete(src)
  src.connect(lp).connect(vol).connect(audio.destination);src.start()
}
const game=battle(report,sound),v=view(game)
const editor=studio(v)
const friendly=()=>game.units.filter(u=>!u.team&&u.hp&&!u.carrier)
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
  sec.onclick=()=>move({x:b.x,z:b.z-36});$('sectors').append(sec)
}
function updateOrders(list){
  const n=list.length,watch=list.filter(u=>u.observe).length
  if(!n)v.attack=false
  const infantry=list.filter(u=>u.men)
  const stock=infantry.reduce((sum,u)=>sum+u.men.filter(p=>p.hp&&p.grenades).length,0)
  const grenade=$('grenade')
  grenade.hidden=!infantry.length
  grenade.disabled=!stock||!infantry.some(u=>!u.observe&&!u.garrison&&!u.boarding&&!u.dig&&!u.thrower&&
    !(u.nextGrenade>game.time)&&u.men.some(p=>p.hp&&p.grenades))
  if(grenade.disabled&&v.plan==='grenade')v.plan=null
  grenade.classList.toggle('active',v.plan==='grenade')
  $('grenadeLabel').textContent='Granada '+stock
  const modes={attack:!!v.attack,free:!watch,observe:watch===n}
  for(const [id,active] of Object.entries(modes)){
    $(id).disabled=!n
    $(id).classList.toggle('active',!!n&&active)
    $(id).setAttribute('aria-pressed',String(!!n&&active))
  }
  $('commands').classList.toggle('aiming',!!v.attack)
  $('stop').disabled=$('center').disabled=!n
  const mixed=watch>0&&watch<n
  const firing=list.filter(u=>game.time-u.firedAt<1||u.men?.some(p=>game.time-p.fired<1)||u.mounts?.some(w=>game.time-w.shotAt<1)).length
  const empty=list.every(u=>u.men?!u.men.some(p=>p.hp&&p.ammo):u.seats?!rounds(u):!u.ammo)
  const status=!n?'':mixed?watch+' en observación':watch?'Sin disparar':empty?'Sin munición o tiradores':
    firing?firing+' disparando':list.some(u=>u.focus)?'Objetivo fijado':
    list.some(u=>u.attackMove)?'Avance de ataque':list.some(u=>u.path.length)?'En marcha':
    list.some(u=>u.target?.hp)?'En contacto':'Fuego automático'
  $('count').textContent=(status?status+'  ·  ':'')+friendly().length+' en pie'
  $('tip').textContent=v.plan==='grenade'?'Granada · Clic a 22–72 m · Riesgo de fuego amigo · Esc cancela':
    v.attack?'Clic izquierdo en enemigo o terreno para atacar  ·  Esc cancela':
    v.art?'Clic en el terreno para bombardear  ·  Riesgo de fuego amigo':
    !n?'Selecciona una unidad o pulsa 1, 2 o 3 para elegir un pelotón':
    mixed?'Modos distintos  ·  Elige un modo de fuego para unificar la selección':
    watch?'Detectan sin disparar  ·  Atacar vuelve a autorizar el fuego':
    list.some(u=>u.garrison)?'En edificio · Clic derecho en la calle para salir':
    list.some(u=>u.men)?'Clic derecho en edificio para entrar, terreno para mover o enemigo para atacar':
    'Clic derecho en terreno para mover o en enemigo para atacar'
}
function update(){
  commandPanel.update()
  const two=n=>String(Math.floor(n)).padStart(2,'0')
  $('clock').textContent=two(game.time/60)+':'+two(game.time%60)
  $('mission').textContent=game.held?'RESISTE '+Math.ceil(65-game.held)+' S':'CONTROLA LOS TRES SECTORES'
  const list=selected()
  $('selected').textContent=list.length===1?'1 SELECCIONADA':list.length?list.length+' SELECCIONADAS':'SIN SELECCIÓN'
  updateOrders(list)
  $('artyLabel').textContent=game.cool?Math.ceil(game.cool)+' s':'Artillería'
  const ride=transportOf(list)
  $('ride').hidden=!ride
  $('dig').hidden=!!ride&&!list.some(u=>u.men)
  if(ride){
    $('ride').disabled=!!(ride.pickup||ride.transfer)
    $('rideLabel').textContent=ride.pickup||ride.transfer?.board?'Subiendo':ride.transfer?'Bajando':ride.passengers?'Bajar · '+ride.passengers:'Subir'
  }
  $('dig').disabled=!list.some(u=>!u.tank&&!u.dig&&!u.garrison&&!u.entering)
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
    $('brief').textContent=game.result==='Victoria'?'Has asegurado los tres sectores. Quedan '+friendly().length+' unidades operativas.':'Has perdido la infantería necesaria para tomar los sectores.'
    $('guide').hidden=true;$('resume').hidden=true;modal.hidden=false
  }
}
function transportOf(list){
  const cars=list.filter(u=>u.seats)
  if(cars.length===1&&list.length<=2)return cars[0]
  if(list.length===1&&list[0].men)return game.units.find(v=>v.hp&&v.lastSquad===list[0]&&!v.passengers)
}
$('ride').onclick=()=>{
  const list=selected(),vessel=transportOf(list)
  if(!vessel)return
  if(game.transport(vessel,list.find(u=>u.men))){
    v.selected=new Set([vessel]);cancelAim()
    commandPanel.hide()
  }
}
function cancelAim(){
  v.attack=v.art=false;v.plan=v.drag=null
}
function stop(){
  cancelAim()
  for(const u of selected()){
    game.cancelPickup(u);game.cancelEntry(u)
    Object.assign(u,{moving:false,path:[],focus:null,attackMove:false,halt:true,dig:0,seeking:false})
  }
  report('Alto · Se conserva el modo de fuego')
}
$('attack').onclick=()=>{
  commandPanel.hide()
  const start=!v.attack
  cancelAim();v.attack=start
  report('')
  updateOrders(selected())
}
function fireMode(observe){
  cancelAim()
  game.setObserve(selected(),observe)
  report(observe?'Solo observar · Fuego suspendido':'Fuego a discreción')
  updateOrders(selected())
}
$('free').onclick=()=>fireMode(false)
$('observe').onclick=()=>fireMode(true)
function arty(){
  commandPanel.hide();v.plan=null;v.attack=false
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
$('grenade').onclick=()=>{
  const start=v.plan!=='grenade'
  commandPanel.hide();cancelAim()
  if(start)v.plan='grenade'
  updateOrders(selected())
}
$('dig').onclick=()=>{cancelAim();game.dig(selected())}
$('center').onclick=center;$('stop').onclick=stop;$('arty').onclick=arty
window.addEventListener('pointerdown',audioStart)
window.addEventListener('contextmenu',e=>e.preventDefault())
window.addEventListener('keydown',e=>{
  if(editor.active){if(e.key==='Escape')editor.cancel();return}
  if(e.code==='KeyT'&&modal.hidden){commandPanel.hide();cancelAim();editor.open();key.clear();return}
  if(e.code==='Space'||e.key.startsWith('Arrow'))e.preventDefault()
  if(e.repeat)return
  audioStart()
  if(!modal.hidden){if(['Escape','KeyH'].includes(e.code))help();return}
  key.add(e.code)
  if(/^Digit[123]$/.test(e.code))pick(Number(e.key)-1,true)
  switch(e.code){
    case 'KeyB':commandPanel.toggle('buildPanel');break
    case 'KeyI':commandPanel.toggle('inspect');break
    case 'KeyE':$('ride').onclick();break
    case 'KeyN':$('grenade').click();break
    case 'KeyG':$('dig').click();break
    case 'KeyX':$('attack').click();break
    case 'KeyO':$('observe').click();break
    case 'KeyV':$('free').click();break
    case 'KeyS':$('stop').click();break
    case 'KeyR':arty();break
    case 'KeyF':center();break
    case 'KeyC':v.rotate();break
    case 'KeyA':v.selected=new Set(friendly());break
    case 'KeyM':$('sound').click();break
    case 'Space':pause();break
    case 'KeyH':help();break
    case 'Escape':if(commandPanel.active)commandPanel.hide();else if(v.plan||v.art||v.attack)cancelAim();else v.selected.clear();v.drag=null;report('');break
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
    const r=Math.min(Math.hypot(x-p.x,y-p.y+2*v.scale()),Math.hypot(x-p.x,y-p.y+badgeHeight(u)*v.scale()+7))
    if(r<Math.max(15,v.scale()*10)&&r<d){target=u;d=r}
  }
  return target
}
function order(p,target,attack=false){
  const list=selected()
  cancelAim()
  if(!list.length){report('Selecciona un pelotón con 1, 2 o 3');return}
  const n=game.order(list,target||p,target,attack&&!target)
  if(!n)report(target?'Sin tiradores disponibles para este objetivo':'Espera a que termine el traslado')
  else if(target)report('Fuego concentrado · '+n+' de '+list.length+' unidades')
  else if(attack)report('Avanzar y atacar')
  updateOrders(list)
}
canvas.onpointerdown=e=>{
  const {clientX:x,clientY:y}=e
  canvas.setPointerCapture(e.pointerId)
  if(e.button===2&&(v.plan||v.art||v.attack)){cancelAim();report('');return}
  if(e.button===2){
    const enemy=nearest(x,y,1),list=selected()
    const b=!enemy&&list.some(u=>u.men)&&v.buildingAt(x,y)
    if(b){
      const squad=game.occupy(list,b)
      if(squad){v.selected=new Set([squad]);updateOrders([squad])}
    }else order(v.ground(x,y),enemy)
  }
  if(e.button===1){e.preventDefault();pan={x,y,rotate:e.shiftKey}}
  if(e.button===0){
    if(v.attack){order(v.ground(x,y),nearest(x,y,1),true);return}
    if(v.plan==='grenade'){
      if(game.throwGrenade(selected(),v.ground(x,y)))cancelAim()
      updateOrders(selected());return
    }
    if(v.plan){if(game.request(v.plan,v.ground(x,y)))v.plan=null;return}
    if(v.art){game.barrage(v.ground(x,y));v.art=false;report('Artillería en camino');return}
    v.drag={x,y}
  }
}
canvas.onpointermove=e=>{
  const x=e.clientX,y=e.clientY
  v.pointer={x,y}
  if(pan){
    if(pan.rotate)v.rotate((x-pan.x)*.007)
    else v.shift(pan.x-x,pan.y-y)
    pan.x=x;pan.y=y
  }
}
canvas.onpointercancel=()=>{pan=v.drag=null}
canvas.onpointerup=e=>{
  if(e.button===1)pan=null
  if(!v.drag||e.button!==0)return
  const {x,y}=v.drag,dx=e.clientX,dy=e.clientY
  v.drag=null
  if(!e.shiftKey)v.selected.clear()
  if(Math.hypot(dx-x,dy-y)<7){
    const u=v.labelAt?.(x,y)||nearest(x,y,0)||v.buildingAt(x,y)?.occupant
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
  if(e.button===2&&(v.plan||v.attack||v.art)){cancelAim();report('');return}
  if(e.button===2)order(mapPoint(e))
  else{dragMap=true;$('map').setPointerCapture(e.pointerId);move(mapPoint(e))}
}
$('map').onpointermove=e=>{if(dragMap)move(mapPoint(e))}
$('map').onpointerup=()=>dragMap=false
let last=performance.now(),acc=0,nextUI=0
function updateAudio(active){
  engines?.(game,v,active)
  combat?.update(active)
  if(!active){
    cannons?.stop()
    for(const src of explosions)src.stop()
    explosions.clear()
  }
}
function frame(t){
  const delta=Math.max(0,Math.min(.18,(t-last)/1000));last=t
  if(editor.active){editor.draw()}else if(modal.hidden){
    const d=delta*innerWidth*.65
    const turn=key.has('KeyD')-key.has('KeyQ')
    if(turn)v.rotate(turn*delta*1.65)
    if(key.size)v.shift(d*(key.has('ArrowRight')-key.has('ArrowLeft')),d*(key.has('ArrowDown')-key.has('ArrowUp')))
    if(!paused){
      acc+=delta*speed
      while(acc>=1/30){game.step(1/30);acc-=1/30}
    }
    if(t>nextUI){update();nextUI=t+100}
    v.hover=v.attack&&v.pointer?nearest(v.pointer.x,v.pointer.y,1):null
    v.draw(acc*30)
  }
  updateAudio(enabled&&!paused&&!editor.active&&modal.hidden&&!game.result&&!document.hidden)
  requestAnimationFrame(frame)
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)updateAudio(false)
})
update();requestAnimationFrame(frame)
canvas.onpointerleave=()=>{if(!v.drag)v.pointer=null}
