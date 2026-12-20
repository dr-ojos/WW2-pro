import {connectTrenches,planTrench,lineFor,mouthRise,mouthWidth} from './src/trench-line.js'
import {injure} from './src/soldiers.js'
import assert from 'node:assert/strict'
import {battle} from './src/battle.js'
import {frame} from './src/camera.js'
import {dist,W,H,walkable,road} from './src/world.js'
import {protection,seekCover,occupiedBay,defensiveLines} from './src/fieldcraft.js'

const advance=(game,n)=>{for(let i=0;i<n;i++)game.step(1/30)}
for(const [w,h] of [[1280,720],[1520,960],[2560,1080]]){
  for(let i=0;i<16;i++){
    const yaw=i*Math.PI/8
    const view=frame({x:-305,z:0},330,w,h,yaw)
    for(const p of [{x:-315,z:25},{x:-375,z:-35},{x:-220,z:75}]){
      const {x,y}=view.project(p)
      assert(dist(p,view.ground(x,y))<.01)
    }
    for(const x of [-W,W])for(const z of [-H,H]){
      const center={x,z},edge=frame(center,5000,w,h,yaw)
      for(const dx of [-1,1])for(const dz of [-1,1]){
        const d=edge.offset(dx*edge.span/2,dz*edge.depth/2)
        assert(Math.abs(center.x+d.x)<=W/2+.001)
        assert(Math.abs(center.z+d.z)<=H/2+.001)
      }
    }
  }
}
// Sample the actual cut, including the middle of every dogleg, in both
// directions. Only exposed ends flare out and settle back into the ground.
{
  const bays=defensiveLines(),lines=connectTrenches(bays)
  assert(lines.some(l=>l.members.length>=3))
  for(const line of lines){
    for(const side of [-1,1]){
      assert(mouthRise(line,side*line.end)<.03)
      assert(mouthWidth(line,side,side*line.end)>1)
    }
    for(let z=line.start;z<=line.stop;z+=.5){
      const x=line.xAt(z)
      assert(walkable({x,z})&&!road(x,z)&&!road(x-5,z)&&!road(x+5,z))
      if(z<line.start+1||z>line.stop-1)continue
      assert.equal(lineFor(occupiedBay({x,z},bays)),line)
      assert.equal(protection({x,z},{x:x+40*line.face,z},{units:[],bays}),.34)
    }
    for(const [i,b] of line.members.entries()){
      if(i===0)continue
      const join=(b.z+line.members[i-1].z)/2-line.z
      assert.equal(mouthRise(line,join),1)
      assert.equal(mouthWidth(line,line.face,join),0)
    }
  }
  const triple=lines.find(l=>l.members.length===3).members.map(b=>({...b}))
  const [first,middle,last]=triple
  assert.equal(connectTrenches([last,first]).length,2)
  assert.equal(connectTrenches([last,first,middle]).length,1)
  assert.equal(connectTrenches([first,{...middle,face:-first.face}]).length,2)
  const u={x:-375,z:-35,aim:0,target:{x:-440,hp:10,visible:true}}
  const bay=planTrench(u,[])
  assert.equal(bay.face,-1)
  assert(!planTrench({...u,z:0},[]))
  assert(!planTrench(u,[bay]))
  assert(!planTrench(u,[],[{x:u.x,z:u.z,hp:10}]))
  const extra=planTrench({x:-383,z:-64,aim:0},[bay])
  assert.equal(extra.face,bay.face)
  assert.equal(connectTrenches([extra,bay]).length,1)
  console.log('Trazado, uniones, accesos y cobertura continua en',lines.length,'trincheras')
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
assert.equal(wound.helper.motion,'crawl')
assert.equal(wound.progress,0)
// An exposed medic must crawl to the casualty before treatment starts.
for(let i=0;i<150&&!wound.progress;i++)advance(c,1)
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
