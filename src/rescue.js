import {station,trenchX,inTrench} from './trench-line.js'
import {dist,walkable,sight,route,onFoot} from './world.js'
import {protection,wreckCover} from './fieldcraft.js'

function available(p,w,now){
  const u=p.unit
  if(!p.hp||!u.hp||u.carrier||u.boarding||u.entering||u.dig||!p.aid&&p.shock>now)return false
  if((u.garrison||null)!==(w.building||null)||u.garrison&&u!==w.owner)return false
  // A fresh march order takes precedence over returning for an old casualty.
  if(u.path.length&&u.orderedAt>w.fellAt)return false
  if(u.halt&&dist(w,u)>18)return false
  return p.stress < (p.aid ? .78 : .6)
}

// Sight checks walls, but monuments and rubble can also block a footstep.
function clear(a,b){
  if(!sight(a,b))return false
  const steps=Math.ceil(dist(a,b))
  for(let i=1;i<steps;i++){
    if(!walkable({x:a.x+(b.x-a.x)*i/steps,z:a.z+(b.z-a.z)*i/steps}))return false
  }
  return true
}

function approach(p,w,game){
  const d=dist(p,w)
  if(w.building){
    const f=Math.min(1,2.5/(d||1))
    return {site:{x:w.x+(p.x-w.x)*f,z:w.z+(p.z-w.z)*f},length:d}
  }
  if(!walkable(w))return
  // A street corner can block sight without cutting off access. Follow
  // the foot grid up to the last clear stretch, then kneel beside the man.
  const path=clear(p,w)?[]:[onFoot(p),...route(p,w)]
  while(path.length>1&&clear(path.at(-2),w))path.pop()
  let start=p,length=0
  for(const q of path){length+=dist(start,q);start=q}
  if(!clear(start,w)||length>85)return
  const threat=p.target||w.person.lastThreat
  let site=w,best=Infinity
  for(let i=0;i<8;i++){
    const a=Math.atan2(start.z-w.z,start.x-w.x)+i*Math.PI/4
    const q={x:w.x+2.6*Math.cos(a),z:w.z+2.6*Math.sin(a),team:p.team}
    if(!walkable(q)||!clear(q,w)||!clear(start,q))continue
    const cost=dist(start,q)+(threat?12*protection(q,threat,game):0)
    if(cost<best){best=cost;site=q}
  }
  return {site,path,length:length+dist(start,site)}
}

// Reserve space for both bodies. The helper walks ahead of the patient
// and turns around him at the open ends of a trench.
const reach=2.85
function refuge(w,p,game,plan){
  if(w.building||w.sheltered||w.progress)return
  const source=w.person.lastThreat
  const threat=source?.hp?source:p.target?.hp?p.target:w.owner.target||source
  if(!threat)return
  function risk(q){
    if(!sight(threat,q))return 0
    return protection({x:q.x,z:q.z,team:p.team},threat,game)
  }
  if(risk(w)<1)return
  const start=plan.path.at(-1)||p,away=Math.atan2(w.z-threat.z,w.x-threat.x)
  const budget=w.time-(p.slot===1?3:6)-plan.length/8-1
  const bays=game.bays.filter(b=>dist(b,w)<40)
  const wrecks=game.units.filter(v=>v.tank&&!v.hp&&dist(v,w)<45)
  function passage(a,b){
    if(!walkable(b)||!clear(a,b))return false
    const n=Math.ceil(dist(a,b))
    for(let i=1;i<=n;i++){
      const x=a.x+(b.x-a.x)*i/n,z=a.z+(b.z-a.z)*i/n
      if(bays.some(t=>inTrench(t,z)&&Math.abs(Math.abs(x-trenchX(t,z))-5)<2))return false
      if(wrecks.some(t=>Math.hypot(x-t.x,z-t.z)<6))return false
    }
    return true
  }
  let best=Infinity,trip
  function consider(q,via=[]){
    const d=dist(w,q)
    if(d<4||d>28||!walkable(q))return
    let prev=w,length=0,site,end
    for(const point of [...via,q]){
      const leg=dist(prev,point)
      if(leg<reach)return
      const dx=reach*(point.x-prev.x)/leg,dz=reach*(point.z-prev.z)/leg
      site??={x:w.x+dx,z:w.z+dz}
      end={x:point.x+dx,z:point.z+dz}
      if(!passage(prev,end))return
      length+=leg;prev=point
    }
    if(length/3.1+via.length*1.3>budget)return
    const danger=Math.max(risk(q),risk(end))
    const gain=dist(q,threat)-dist(w,threat)
    // In open ground, shorten the withdrawal and keep the shooters
    // between the wounded man and his attacker whenever possible.
    if(danger===1&&(!threat.hp||gain<5||d>10))return
    const cost=60*danger+length-.32*gain+.24*dist(site,start)
    if(cost>=best||!walkable(site)||!clear(start,site))return
    best=cost;trip={site,destination:q,via}
  }
  for(const b of bays)for(const side of [-1,1]){
    const q=station(b,side*9)
    consider(q)
    if(inTrench(b,b.z+side*16))continue
    const entry=station(b,side*((side<0?b.back:b.ahead)??15)+side*4)
    consider(q,[entry])
    const outer={x:b.x+Math.sign(w.x-b.x)*12,z:entry.z}
    consider(q,[outer,entry])
  }
  for(const q of wreckCover(w,threat,game,42))consider(q)
  for(const r of [7,12,18,24])for(let i=0;i<16;i++){
    const a=away+i*Math.PI/8
    consider({x:w.x+r*Math.cos(a),z:w.z+r*Math.sin(a)})
  }
  return trip
}

export function beginDrag(w){
  if(!w.destination||w.drag)return
  const p=w.helper
  w.drag={grip:.42}
  w.heading=Math.atan2(p.z-w.z,p.x-w.x)
  w.person.state='En traslado'
  p.travel.speed=0
  p.prone=p.aiming=p.peek=false
  p.target=null
}

// Both bodies advance by exactly the same displacement, even after a
// blast temporarily stops the pull. The patient's coordinates are real.
export function pull(p,dt,now){
  const w=p.aid
  w.fromX=w.x;w.fromZ=w.z
  p.fromX=p.x;p.fromZ=p.z;p.strideStep=0
  p.motion='drag';p.state='Arrastra';p.heading=w.heading;p.aim=w.heading+Math.PI
  p.moving=false;p.duck=true;p.reacting=p.shock>now
  if(p.reacting)return 0
  if(w.drag.grip>0){w.drag.grip-=dt;return 0}
  const target=w.via[0]||w.destination,remaining=dist(w,target)
  const dx=(target.x-w.x)/remaining,dz=(target.z-w.z)/remaining
  const turn=Math.atan2(dz,dx)-w.heading
  const angle=Math.atan2(Math.sin(turn),Math.cos(turn))
  if(Math.abs(angle)>.0001){
    const delta=Math.max(-dt*1.7,Math.min(dt*1.7,angle))
    w.heading+=delta
    const next={x:w.x+reach*Math.cos(w.heading),z:w.z+reach*Math.sin(w.heading)}
    if(!walkable(next)){release(w);return 0}
    Object.assign(p,next);p.moving=true;p.aim=w.heading+Math.PI
    return Math.abs(delta)*reach
  }
  const step=Math.min(remaining,dt*3.6*(1-.25*p.stress)*(1-.12*Math.cos(p.stride*4*Math.PI)))
  const q={x:w.x+dx*step,z:w.z+dz*step},next={x:p.x+dx*step,z:p.z+dz*step}
  if(!walkable(q)||!walkable(next)){
    release(w)
    return 0
  }
  Object.assign(w,q);Object.assign(w.person,q);Object.assign(p,next)
  p.moving=true
  if(step===remaining){
    if(w.via.length){w.via.shift();return step}
    w.drag=w.destination=null;w.sheltered=true
    w.site=next
  }
  return step
}

export function release(w){
  const p=w.helper
  if(!p)return
  if(p.unit.garrison&&p.post)p.indoorPath=[p.post]
  p.aid=p.path=p.goal=null;p.think=0
  if(w.owner.rescue===w)w.owner.rescue=null
  if(p.unit.rescue===w)p.unit.rescue=null
  if(p.unit.aid===w)p.unit.aid=null
  w.helper=w.drag=w.destination=null
  if(!w.done)w.person.state='Herido'
}

export function assign(w,game){
  if(w.helper&&!available(w.helper,w,game.time))release(w)
  if(w.helper||w.retryAt>game.time)return
  w.retryAt=game.time+.3
  let best=Infinity,plan,helper
  for(const u of game.units){
    if(!u.men||!u.hp||u.team!==w.owner.team||dist(u,w)>85)continue
    // Leave someone on watch when several men fall together under fire.
    const engaged=u.target?.hp||u.men.some(m=>m.hp&&(m.target?.hp||m.underFire>game.time))
    if(engaged&&u.men.some(m=>m.hp&&m.aid))continue
    for(const p of u.men){
      if(p.aid||p.indoorPath?.length||!available(p,w,game.time))continue
      const medic=p.slot===1,d=dist(p,w)
      if(d>(medic?57:32)||u.path.length&&u!==w.owner&&d>18)continue
      const cost=(medic?0:24)+(u===w.owner?0:6)+12*p.stress
      if(cost+d-3>=best)continue
      const trip=approach(p,w,game)
      if(!trip||trip.length+cost>=best)continue
      best=trip.length+cost;helper=p;plan=trip
    }
  }
  if(!helper)return
  const trip=refuge(w,helper,game,plan)
  w.helper=helper;w.site=trip?.site||plan.site;w.path=plan.path
  w.destination=trip?.destination;w.via=trip?.via
  helper.aid=w;helper.path=null;helper.aiming=false
  if(w.building)helper.indoorPath=[w.site]
  w.person.state='Auxilio en camino'
}

export function aidGoal(p){
  const w=p.aid
  while(w.path?.length&&dist(p,w.path[0])<.55)w.path.shift()
  return w.path?.[0]||w.site
}
export function treating(p){
  const w=p.aid
  return w&&!w.drag&&!p.indoorPath?.length&&!w.path?.length&&dist(p,w.site)<(w.destination ? .001 : .6)&&
    dist(p,w)<3.6&&(w.building||sight(p,w))
}
