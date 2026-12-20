import assert from 'node:assert/strict'
import {battle} from './src/battle.js'
import {houses,dist,sight,walkable} from './src/world.js'
import {worldPoint,wallDistance} from './src/stalingrad-map.js'
import {protection} from './src/fieldcraft.js'
import {inhabitable} from './src/garrison.js'
const g=battle(),advance=t=>{for(let i=0;i<t*30;i++)g.step(1/30)}
const [tank,,friend,u]=g.units.filter(u=>!u.team&&u.group===1)
const b=g.blocks[7]
assert(!g.occupy([tank],b))
assert(!g.occupy([u],g.blocks[11]))
assert.equal(g.occupy([u],b),u)
assert(!g.occupy([friend],b))
g.cancelEntry(u)
assert(!b.reserved&&!u.path.length)
g.setObserve([u],true)
g.occupy([u],b)
advance(12)
assert.equal(b.occupant?.id,u.id)
assert(u.garrison===b&&u.observe&&!g.dig([u]))
for(const p of u.men){
  assert(dist(p,p.post)<.01&&wallDistance(b,p.x,p.z)<0)
  assert(protection(p,tank,g)<.4)
  const {nx,nz}=p.post
  assert(sight(p,{x:p.x+nx*22,z:p.z+nz*22}))
  assert(!sight(p,{x:p.x-nx*22,z:p.z-nz*22}))
}
const enemy=g.units.find(v=>v.team&&v.tank)
Object.assign(enemy,worldPoint(b,0,-65),{observe:true})
for(const v of g.units)if(v!==u)v.observe=true
const fired=()=>u.men.filter(p=>p.ammo<p.capacity)
advance(2)
assert(!fired().length)
g.order([u],enemy,enemy)
advance(4)
assert(u.garrison===b&&!u.path.length)
assert(fired().length>0&&fired().every(p=>sight(p,enemy)))
g.order([u],{x:-380,z:20})
advance(6)
assert(!b.occupant&&!u.garrison&&walkable(u)&&u.men.every(p=>!p.post))
const damaged=g.blocks[8]
assert(g.occupy([u],damaged))
advance(20)
assert(u.garrison===damaged)
g.shells.push({...worldPoint(damaged,0,0),delay:0,force:1})
advance(.1)
assert(!u.garrison&&walkable(u)&&!inhabitable(damaged)&&!damaged.occupant)
assert.equal(houses[8].stage,1)
assert.equal(battle().blocks[8].stage,1)
assert(g.blocks.filter(inhabitable).length>200)
console.log('Puertas, reserva, fuego desde ventanas, observación, salida y derrumbe verificados')
