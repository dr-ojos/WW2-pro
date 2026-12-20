import {injure} from './src/soldiers.js'
import assert from 'node:assert/strict'
import {battle} from './src/battle.js'
import {frame} from './src/camera.js'
import {dist} from './src/world.js'
import {protection,seekCover} from './src/fieldcraft.js'

const advance=(game,n)=>{for(let i=0;i<n;i++)game.step(1/30)}
for(const [w,h] of [[1280,720],[1520,960],[2560,1080]]){
  const view=frame({x:-305,z:0},330,w,h)
  for(const p of [{x:-315,z:25},{x:-375,z:-35},{x:-220,z:75}]){
    const {x,y}=view.project(p)
    assert(dist(p,view.ground(x,y))<.01)
  }
}
const a=battle()
const bravo=a.units.filter(u=>u.group===1&&!u.team)
const troop=bravo[2]
const start=a.bays.length
assert.equal(a.dig(bravo),2)
assert.equal(a.dig(bravo),0)
a.order([bravo[4]],{x:-270,z:0})
advance(a,239)
assert.equal(a.bays.length,start)
advance(a,1)
assert.equal(a.bays.length,start+1)
assert(troop.bay)
assert.equal(protection(troop,{x:-290,z:-35},a),.34)
assert.equal(protection(troop,{x:-375,z:-100},a),1)
assert.equal(protection(troop,{x:-410,z:-35},a),1)
assert.equal(protection(bravo[0],troop,a),1)
const b=battle(),u=b.units.find(v=>!v.team&&!v.tank&&v.group===1)
for(const p of u.men){p.x+=-250-u.x;p.z+=-35-u.z}
Object.assign(u,{x:-250,z:-35})
seekCover(u,{x:-85,z:-35},b)
assert(u.seeking&&u.path.length)
// Allow the actual travel time to the refuge at the new squad pace.
const refuge=u.path.at(-1)
advance(b,Math.ceil(30*dist(u,refuge)/u.speed)+30)
assert(u.bay&&!u.seeking)
const c=battle()
const patient=c.units[10],person=patient.men[4]
injure(c,patient,36,{x:patient.x+25,z:patient.z},()=>{},person)
const wound=c.wounded[0]
assert.equal(wound.person,person)
assert.equal(person.hp,0)
advance(c,60)
assert.equal(wound.helper.role,'Sanitario')
assert(wound.progress>0&&wound.progress<6)
const savedProgress=wound.progress
for(const unit of c.units)if(unit.men&&!unit.team)unit.dig=5
advance(c,30)
assert.equal(wound.progress,savedProgress)
for(const unit of c.units)unit.dig=0
advance(c,120)
assert(wound.done&&person.revived&&person.hp>0)
assert.equal(patient.hp,patient.men.reduce((n,m)=>n+m.hp,0))
const sim=battle()
sim.bases.forEach((p,i)=>sim.order(sim.units.filter(u=>!u.team&&u.group===i),p))
advance(sim,300*30)
assert.equal(sim.result,'Victoria')
console.log('Proyección, excavación, interrupción, flanqueo, refugio, auxilio y victoria correctos')
