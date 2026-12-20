import {cover,dist,random,walkable} from './world.js'
import {occupiedBay} from './fieldcraft.js'

// The watch runs on simulation time. Pausing, zooming or skipping a
// distant figure in the renderer must not affect the next decision.
export function watch(id,stance){
  const roll=random(Math.imul(0x517cc1b7,id+53))
  return {roll,stance,previous:stance,changed:-Infinity,duration:1,
    changeIn:2+roll()*5,stepIn:8+roll()*10,point:null}
}

function changePose(p,now){
  const w=p.watch
  const choices=[]
  for(let i=0;i<5;i++){
    if(i===w.stance||i===w.previous)continue
    const count=p.unit.men.filter(m=>m!==p&&m.hp&&m.watch.stance===i).length
    if(count<2)choices.push(i)
  }
  w.previous=w.stance
  w.stance=choices[Math.floor(w.roll()*choices.length)]
  w.changed=now
  w.duration=.85+w.roll()*.58
  w.changeIn=3.8+w.roll()*4.2
}

// Sample around the assigned station, never around the last wandering
// point. Keep a trench, window or explicit hold order exactly in place.
export function watchGoal(p,goal,game,dt){
  const u=p.unit,w=p.watch
  if(p.firePlan||u.moving||u.dig||u.rescue||u.entering||p.aid||p.prone||p.stress>.25||
    p.underFire>game.time||p.target||u.target||u.men.some(m=>m.hp&&m.target?.hp)){
    if(w.point&&!p.firePlan&&!u.moving&&!u.dig&&!p.aid&&!u.halt){
      // Stay at the spot where contact was made until the next decision.
      p.think=0
      goal={x:p.x,z:p.z}
    }
    w.point=null
    return goal
  }
  if(u.halt||u.garrison||u.bay||u.path.length||dist(p,goal)>5)w.point=null
  const here=w.point||goal
  if(dist(p,here)>.55)return here
  w.changeIn-=dt
  if(w.changeIn<=0&&!(u.nextPose>game.time)){
    changePose(p,game.time)
    u.nextPose=game.time+.55
  }
  if(u.halt||u.garrison||u.bay||u.path.length||cover(p)||occupiedBay(p,game.bays))return here
  w.stepIn-=dt
  if(w.stepIn>0||w.stance===2||game.time-w.changed<w.duration||u.nextStep>game.time)return here
  w.stepIn=9+w.roll()*12
  for(let i=0;i<6;i++){
    const a=w.roll()*Math.PI*2,r=2.2+1.8*w.roll()
    const q={x:goal.x+r*Math.cos(a),z:goal.z+r*Math.sin(a)}
    if(dist(q,p)<2||dist(q,p)>4.6||!walkable(q)||cover(q)||occupiedBay(q,game.bays))continue
    if(!walkable({x:(p.x+q.x)/2,z:(p.z+q.z)/2}))continue
    if(u.men.some(m=>m!==p&&m.hp&&dist(m,q)<4.5))continue
    w.point=q;u.nextStep=game.time+1.6
    break
  }
  return w.point||goal
}
