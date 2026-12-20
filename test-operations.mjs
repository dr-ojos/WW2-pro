import assert from 'node:assert/strict'
import {battle} from './src/battle.js'
import {vehicles,air} from './src/operations.js'
import {frame} from './src/camera.js'
import {protection} from './src/fieldcraft.js'
const advance=(g,t)=>{for(let i=0;i<t*30;i++)g.step(1/30)}
const g=battle()
const camera=frame({x:-305,z:2},330,1520,960)
const start=g.stock
assert.equal(g.request('t34'),false)
assert.equal(g.request('infantry'),false)
assert.equal(g.stock,start)
for(const [kind,x,y] of [['pak',600,210],['hospital',440,235],['workshop',696,623],['barracks',280,235],['depot',360,300]]){
  const p=camera.ground(x,y)
  assert(g.request(kind,p),kind)
  assert(!g.request(kind,p))
}
assert(!g.request('infantry'))
advance(g,11)
assert(g.posts.every(p=>p.left===0))
g.stock=999
for(const kind of ['infantry','truck','sherman','churchill','t34']){
  assert(g.request(kind))
  const u=g.units.at(-1)
  assert.equal(u.kind,kind)
  if(u.tank)assert.equal(u.max,vehicles[kind][1])
  else assert.equal(u.men.length,5)
}
const tank=g.units.at(-1),truck=g.units.at(-4)
tank.hp-=66
advance(g,2)
assert(tank.hp>tank.max-66)
tank.fuel=6;tank.ammo=1
Object.assign(tank,{x:-830,z:20});Object.assign(truck,{x:-840,z:10})
advance(g,2)
assert(tank.fuel>6&&tank.ammo>1&&truck.cargo<100)
const depot=g.posts.at(-1)
Object.assign(truck,{x:depot.x,z:depot.z})
advance(g,2)
assert.equal(truck.cargo,100)
for(const id of air){
  const battleAir=battle(),victim=battleAir.units[13]
  const {hp}=victim
  assert(battleAir.request(id,victim))
  assert(!battleAir.request(id,victim))
  advance(battleAir,8)
  assert(victim.hp<hp&&battleAir.flights.length===0,id)
}
for(const id of ['mine','wire','bunker','pak']){
  const sim=battle()
  const p=camera.ground(696,623)
  assert(sim.request(id,p))
  advance(sim,11)
  if(id==='bunker')assert.equal(protection(p,{x:100,z:0},sim),.25)
  const enemy=sim.units[id==='wire'?14:13]
  Object.assign(enemy,{x:p.x,z:p.z})
  const hp=enemy.hp
  advance(sim,1.3)
  if(id==='wire')assert(enemy.slow)
  else assert(enemy.hp<hp)
  if(id==='mine')assert(!sim.posts[0].hp)
}
const firefight=battle(),squad=firefight.units[10]
Object.assign(firefight.units[13],{x:-245,z:-28,cd:10})
advance(firefight,2)
assert(squad.men.some(p=>p.ammo<p.capacity&&p.xp>0))
assert(new Set(squad.men.map(p=>p.cd)).size===5)
assert(new Set(squad.men.map(p=>p.morale)).size>1)
console.log('Construcción, refuerzos, logística, aviación, defensas y decisiones individuales correctas')
