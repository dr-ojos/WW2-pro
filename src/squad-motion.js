import {station} from './trench-line.js'
import {random,clamp,dist,walkable,sight} from './world.js'
import {protection,nearbyCorner,cornerSide,wreckCover} from './fieldcraft.js'
import {aidGoal} from './rescue.js'
import {metre} from './scale.js'

// Design speeds in visual metres per second, at normal game speed.
export const cruisingSpeed=3.35*metre
export const contactSpeed=cruisingSpeed*.66
const sprint=4.65*metre,boundTime=1.65
export const offsets=[[5,-1],[.4,-6],[-1,6],[-7,-3],[-8,8]]
// Give each runner a lane. Both groups have a rifle on either flank.
const lanes=[0,-11,5.5,-5.5,11],groups=[0,1,0,0,1]
const slowPace={walk:1.62,sneak:1.27,limp:1.56,crawl:.79,drop:.32,rise:.62,flinch:.38}

export function movement(id,slot){
  // Keep movement decisions independent of the firing and damage rolls.
  const roll=random(Math.imul(0x85ebca6b,id+17))
  const [forward,side]=offsets[slot]
  return {roll,forward:forward+roll()*5-2.5,side:side*(.84+roll()*.5)+roll()*3-1.5,
    reaction:(slot===0?.02:.12)+roll()*.39,speed:0,effort:0,next:0,wait:0,alertUntil:0}
}

export function formation(p){
  const u=p.unit
  if(u.bay&&!u.moving)return station(u.bay,(p.slot-2)*4.5,Math.sin(p.drift))
  if(!u.moving&&!u.dig&&p.travel.station&&dist(u,p.travel.station)<19)return p.travel.station
  const {forward,side}=p.travel,c=Math.cos(u.yaw),s=Math.sin(u.yaw)
  const q={x:u.x+forward*c-side*s,z:u.z+forward*s+side*c}
  return walkable(q)?q:{x:u.x,z:u.z}
}

// The command marker leads the group but must not outrun most of its men.
export function squadPace(u,pace,now){
  let n=0,behind=0,threat=u.target?.hp?u.target:null
  for(const p of u.men){
    p.travel.support=false
    if(!p.hp||p.aid)continue
    n++
    if(dist(p,u)>21)behind++
    threat ||= p.target?.hp?p.target:p.underFire>now&&p.lastThreat
  }
  if(threat&&!u.contact)u.contactAt=now
  u.contact=!!threat
  u.contactThreat=threat
  if(u.flank&&u.flank.order===u.path&&!u.seeking){
    // The marker must wait for the supporting group to join the bound.
    const spread=Math.max(...u.flank.men.map(p=>p.hp?dist(p,u):0))
    return pace*.52*clamp((24-spread)/5,0,1)
  }
  if(!u.seeking&&!u.entering&&threat){
    pace*=contactSpeed/cruisingSpeed
    // Alternate short bounds. Rebuild pairs from the available men so
    // casualties and medics never leave the whole squad waiting.
    if(n>=2&&!u.boarding){
      const phase=Math.floor((now-u.contactAt)/boundTime)
      let index=0
      for(const p of u.men){
        if(!p.hp||p.aid)continue
        const holding=groups[index]!==phase%2
        index++
        // Once he breaks cover to catch up, let him finish this bound.
        const until=u.contactAt+(phase+1)*boundTime
        if(dist(p,u)>=16)p.travel.catchUntil=until
        if(holding&&p.ammo&&p.travel.catchUntil!==until){
          p.travel.support=true
          p.travel.until=until
        }
      }
      pace*=.83
    }
  }
  if(n&&behind*2>=n){
    pace*=.52
    if(u.men.some(p=>p.hp&&p.prone&&dist(p,u)>21))pace=Math.min(1.2,pace)
  }
  return pace
}

function clearance(p,q,alert){
  let cost=0
  for(const other of p.unit.men){
    if(other===p||!other.hp)continue
    const d=Math.min(dist(other,q),dist(other.travel.point||other,q))
    cost+=Math.max(0,5.5-d)*2.4
    if(!alert)continue
    // Leave room along the stretch too, especially for a kneeling ally.
    const dx=q.x-p.x,dz=q.z-p.z
    const f=clamp(((other.x-p.x)*dx+(other.z-p.z)*dz)/(dx*dx+dz*dz||1),0,1)
    const gap=Math.hypot(other.x-p.x-dx*f,other.z-p.z-dz*f)
    cost+=Math.max(0,4.5-gap)*5
  }
  return cost
}

// Plan a short stretch of travel in world space. Keep the chosen point
// until the next decision instead of dragging a rigid slot along every tick.
function nextPoint(p,game,threat){
  const u=p.unit,t=p.travel,c=Math.cos(u.yaw),s=Math.sin(u.yaw)
  const origin=formation(p)
  const horizon=1.25+t.roll()*1.05
  const remaining=dist(u,u.path[0]||u)
  const lead=Math.min(remaining,u.travelSpeed*horizon)
  const ahead=lead+(t.roll()-.5)*5
  const lateral=t.alert?lanes[p.slot]-t.side+(t.roll()-.5)*2:(t.roll()-.5)*5
  const dest={x:origin.x+ahead*c-lateral*s,z:origin.z+ahead*s+lateral*c}
  let best=Infinity,point
  function consider(q){
    if(!walkable(q)||!sight(p,q))return
    const risk=threat?protection({...q,team:u.team,corner:cornerSide(q,threat)},threat,game):1
    const score=dist(dest,q)+clearance(p,q,t.alert)+risk*26
    if(score<best){best=score;point=q}
  }
  consider(dest)
  for(const offset of [-4,4,-8,8]){
    consider({x:dest.x-offset*s,z:dest.z+offset*c})
  }
  if(threat){
    for(const bay of game.bays)if(dist(bay,dest)<13)consider(station(bay,(p.slot-2)*4))
    for(const q of wreckCover(dest,threat,game,30))if(dist(q,dest)<15)consider(q)
    const corner=nearbyCorner(p,threat)
    if(corner&&dist(corner,dest)<14)consider(corner)
  }
  t.next=game.time+horizon*.8
  t.point=point||origin
  t.contact=t.alert
  t.yaw=u.yaw
  t.variation=.91+t.roll()*.18
}

export function travelGoal(p,game,threat){
  const u=p.unit,t=p.travel,now=game.time
  if(!u.moving||p.aid||u.dig||u.boarding){
    // Stop where the man actually arrived, unless he needs to regroup or
    // occupy a specific trench. Never send him back to an obsolete waypoint.
    if(t.order&&!u.moving&&!p.aid){
      t.station={x:p.x,z:p.z}
      p.goal=formation(p)
    }
    t.order=t.point=null;t.wait=t.alertUntil=0;t.alert=t.holding=false
    return p.aid?aidGoal(p):(u.halt||u.dig?formation(p):p.goal)
  }
  if(t.order!==u.path){
    t.order=u.path;t.next=0;t.point=t.station=null
    t.wait=now+(u.seeking?0:t.reaction)
    t.holding=false
  }
  if(u.contact&&now>=u.contactAt+t.reaction)t.alertUntil=now+.25+2*t.reaction
  t.alert=now<t.alertUntil||!!threat
  if(u.seeking&&u.path.length===1){
    const goal=u.path[0]
    const bay=game.bays.find(b=>dist(goal,b)<7)
    if(bay){
      const post=station(bay,(p.slot-2)*4.5,Math.sin(p.drift))
      if(walkable(post)&&sight(p,post))return post
    }
  }
  const distance=dist(p,u),far=distance>20
  t.catching=distance>(t.catching?13:18)
  const turn=t.point&&Math.cos(u.yaw-t.yaw)<.65
  if(t.support&&!turn&&now>=u.contactAt+t.reaction&&!p.reacting&&!p.prone){
    t.holding=true;t.wait=t.until;t.point=null
    return p
  }
  if(t.holding||far||turn||u.seeking){t.holding=false;t.wait=0}
  if(now<t.wait)return p
  if(!t.point||turn||t.contact!==t.alert||now>=t.next||dist(p,t.point)<1.45){
    nextPoint(p,game,threat)
  }
  // A teammate can stop or change lanes after the waypoint was chosen.
  // Steer around him without increasing stride speed or pushing him aside.
  if(t.alert&&dist(p,t.point)>4){
    const c=Math.cos(u.yaw),s=Math.sin(u.yaw)
    let offset=0
    for(const m of u.men){
      if(m===p||!m.hp)continue
      const dx=m.x-p.x,dz=m.z-p.z,along=dx*c+dz*s,across=dz*c-dx*s
      if(along<-1||along>6||Math.abs(across)>4)continue
      const side=Math.abs(across)>.4?-Math.sign(across):Math.sign(lanes[p.slot]-lanes[m.slot])
      offset+=side*(4-Math.abs(across))*(1-along/7)
    }
    if(Math.abs(offset)>.1){
      const shift=clamp(offset/4,-1,1)*dist(p,t.point)
      const q={x:t.point.x-shift*s,z:t.point.z+shift*c}
      if(walkable(q)&&sight(p,q))return q
    }
  }
  return t.point
}

export function travelSpeed(p,goal,dt){
  const u=p.unit,t=p.travel
  const running=p.motion==='run'||p.motion==='low'
  const urgent=u.moving&&(t.catching||u.contact)||p.aid||u.seeking||u.boarding
  const tired=1-.14*t.effort
  const limit=p.motion==='low'?3.55*metre:sprint
  let speed
  if(running){
    const pace=u.moving?u.travelSpeed:cruisingSpeed
    const correction=clamp((dist(p,goal)-pace*1.25)*.23,-pace*.16,2.3)
    speed=urgent?limit:Math.min(limit,(pace+correction)*p.pace*(t.variation??1))
    speed*=tired*(1-p.stress*.2)
  }else{
    speed=(slowPace[p.motion]??1.5)*metre*p.pace
    if(p.motion==='limp')speed*=1+.23*Math.sin(p.stride*Math.PI*2)
  }
  const brake=Math.sqrt(2*6*metre*dist(p,goal))
  const target=Math.min(speed,brake)
  if(p.prone)t.speed=Math.min(t.speed,target)
  t.speed=clamp(target,t.speed-7*metre*dt,t.speed+4.5*metre*dt)
  return t.speed
}
