import assert from 'node:assert/strict'
import {battle} from './src/battle.js'
import {altitude,houses,dist,route,walkable} from './src/world.js'
import {rails,crossings,streets,segments,gap,wallDistance} from './src/stalingrad-map.js'
import {inhabitable} from './src/garrison.js'

const g=battle(),squad=g.units.find(u=>!u.team&&u.men&&u.group===1)
const start={x:squad.x,z:squad.z},yards=houses.filter(b=>b.yard)
assert(houses.length>1000&&houses.filter(b=>b.shared).length>houses.length*.68)
assert(yards.length>65)
for(const {yard} of yards){
  const path=route(start,yard)
  assert(walkable(yard)&&path.length&&dist(path.at(-1),yard)<4)
}
let accessible=0
for(const b of g.blocks.filter(inhabitable)){
  // Verify the actual garrison order from Bravo and all five assignments.
  Object.assign(squad,start)
  assert(g.occupy([squad],b)===squad,'No entry '+b.id)
  assert(squad.path.every(walkable))
  Object.assign(squad,squad.path.at(-1));squad.path=[]
  g.arrive(squad)
  assert(b.occupant===squad)
  const windows=new Set()
  for(const p of squad.men){
    const w=p.post
    assert(Math.abs(wallDistance(b,w.x,w.z)+1.62)<.001,'Bad window '+b.id)
    windows.add([w.x,w.z].join())
    assert(!houses.some(o=>o!==b&&Math.abs(o.x-w.x)<90&&Math.abs(o.z-w.z)<90&&
      wallDistance(o,w.x+3*w.nx,w.z+3*w.nz)<0),'Party wall '+b.id)
  }
  assert.equal(windows.size,5)
  g.leave(squad)
  accessible++
}
const roads=streets.flatMap(s=>segments(s.points).map(l=>({...l,r:s.width/2})))
const used=new Set()
for(const l of rails)for(let t=0;t<l.length;t+=1.5){
  const x=l.x+l.dx*t,z=l.z+l.dz*t
  assert(Math.abs(altitude(x+1,z)-altitude(x,z))<.05)
  assert(Math.abs(altitude(x,z+1)-altitude(x,z))<.09)
  if(!roads.some(o=>gap(x,z,o)<0))continue
  const i=crossings.findIndex(c=>Math.abs((x-c.x)*c.dx+(z-c.z)*c.dz)<c.half+3&&
    Math.abs((x-c.x)*c.dz-(z-c.z)*c.dx)<c.r+5)
  assert(i>=0,'Unmarked crossing at '+x+', '+z)
  used.add(i)
}
assert.equal(used.size,crossings.length)
console.log(houses.length,'edificios,',accessible,'entradas,',yards.length,'patios accesibles y',used.size,'pasos a nivel')
