import assert from 'node:assert/strict'
import {battle} from './src/battle.js'
import {rounds} from './src/mounted-fire.js'

function encounter(kind){
  const g=battle()
  if(kind==='jeep'||kind==='truck'||kind==='zis5')assert(g.request(kind))
  const u=g.units.find(v=>!v.team&&v.kind===kind)
  const enemy=g.units.find(v=>v.team&&v.men)
  for(const v of g.units)if(v!==u&&v!==enemy&&v.team)v.hp=0
  Object.assign(u,{x:-845,z:5,yaw:0,aim:0,cd:0})
  Object.assign(enemy,{x:-775,z:5,halt:true})
  for(const v of [u,enemy])for(const p of v.men||[]){
    Object.assign(p,{x:v.x,z:v.z})
    if(v.team)p.ammo=0
  }
  const step=n=>{for(let i=0;i<n;i++)g.step(1/30)}
  const ammo=()=>u.men?u.men.reduce((s,p)=>s+p.ammo,0):u.seats?rounds(u):u.ammo
  return {g,u,enemy,step,ammo}
}
for(const kind of ['sherman','infantry','jeep','truck','zis5']){
  const {g,u,enemy,step,ammo}=encounter(kind)
  const full=ammo()
  assert.equal(u.observe,false)
  g.setObserve([u],true)
  step(90)
  assert(enemy.visible)
  assert.equal(ammo(),full)
  assert(!u.target)
  g.setObserve([u],false)
  step(65)
  assert(ammo()<full,kind)
  const left=ammo()
  g.setObserve([u],true)
  step(75)
  assert.equal(ammo(),left)
  g.order([u],{x:-855,z:5})
  assert(u.observe)
  assert.equal(g.order([u],enemy,enemy),1)
  assert(!u.observe&&u.focus===enemy)
  g.setObserve([u],true)
  assert(!u.path.length&&!u.focus)
  console.log(kind,'detección, silencio, reanudación y ataque')
}
{
  const {g,u,enemy,step}=encounter('sherman')
  g.setObserve([u],true)
  g.order([u],{x:-710,z:5},null,true)
  step(5)
  assert(!u.observe&&!u.moving&&u.path.length&&u.ammo<u.capacity)
  enemy.hp=0
  step(15)
  assert(u.moving&&u.x>-845)
  console.log('Avance, contacto y reanudación de marcha')
}
