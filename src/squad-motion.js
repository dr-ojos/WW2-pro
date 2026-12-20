import {random,clamp,dist,walkable,sight} from './world.js'
import {protection,nearbyCorner,cornerSide} from './fieldcraft.js'
import {metre} from './scale.js'

// Design speeds in visual metres per second, at normal game speed.
export const cruisingSpeed=3.35*metre
export const contactSpeed=cruisingSpeed*.66
const sprint=4.65*metre
export const offsets=[[5,-1],[.4,-6],[-1,6],[-7,-3],[-8,8]]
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
  if(u.bay&&!u.moving)return {x:u.bay.x+Math.sin(p.drift),z:u.bay.z+(p.slot-2)*4.5}
  if(!u.moving&&!u.dig&&p.travel.station&&dist(u,p.travel.station)<19)return p.travel.station
  const {forward,side}=p.travel,c=Math.cos(u.yaw),s=Math.sin(u.yaw)
  const q={x:u.x+forward*c-side*s,z:u.z+forward*s+side*c}
  return walkable(q)?q:{x:u.x,z:u.z}
}

// The command marker leads the group but must not outrun most of its men.
export function squadPace(u,pace,now){
  let n=0,behind=0,contact=!!u.target
  for(const p of u.men){
    if(!p.hp||p.aid)continue
    n++
    if(dist(p,u)>21)behind++
    if(p.underFire>now||p.target?.hp)contact=true
  }
  if(contact&&!u.contact)u.contactAt=now
  u.contact=contact
  if(!u.seeking&&contact)pace*=contactSpeed/cruisingSpeed
  if(n&&behind*2>=n)pace*=.52
  return pace
}

function clearance(p,q){
  let cost=0
  for(const other of p.unit.men){
    if(other===p||!other.hp)continue
    const d=Math.min(dist(other,q),dist(other.travel.point||other,q))
    cost+=Math.max(0,5.5-d)*2.4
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
  const spread=t.alert?1.48:1
  const ahead=lead+(t.roll()-.5)*5
  const lateral=t.side*(spread-1)+(t.roll()-.5)*(t.alert?8:5)
  const dest={x:origin.x+ahead*c-lateral*s,z:origin.z+ahead*s+lateral*c}
  let best=Infinity,point
  function consider(q){
    if(!walkable(q)||!sight(p,q))return
    const risk=threat?protection({...q,team:u.team,corner:cornerSide(q,threat)},threat,game):1
    const score=dist(dest,q)+clearance(p,q)+risk*14
    if(score<best){best=score;point=q}
  }
  consider(dest)
  for(const offset of [-4,4,-8,8]){
    consider({x:dest.x-offset*s,z:dest.z+offset*c})
  }
  if(threat){
    for(const bay of game.bays)if(dist(bay,dest)<13)consider({x:bay.x,z:bay.z+(p.slot-2)*4})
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
    t.order=t.point=null;t.wait=t.alertUntil=0;t.alert=false
    return p.aid||(u.halt||u.dig?formation(p):p.goal)
  }
  if(t.order!==u.path){
    t.order=u.path;t.next=0;t.point=t.station=null
    t.wait=now+(u.seeking?0:t.reaction)
    t.pauseAfter=now+t.reaction*3
  }
  if(u.contact&&now>=u.contactAt+t.reaction)t.alertUntil=now+.25+2*t.reaction
  t.alert=now<t.alertUntil||!!threat
  const distance=dist(p,u),far=distance>20
  t.catching=distance>(t.catching?13:18)
  const turn=t.point&&Math.cos(u.yaw-t.yaw)<.65
  if(far||turn||u.seeking)t.wait=0
  if(now<t.wait)return p
  if(!t.point||turn||t.contact!==t.alert||now>=t.next||dist(p,t.point)<1.45){
    // Brief stops to observe or fire. Do not park everyone, or interrupt
    // an explicit move to safety. A lagging soldier rejoins immediately.
    if(threat&&!u.seeking&&!far&&now>=t.pauseAfter&&!p.prone&&!p.reacting){
      const protectedHere=protection(p,threat,game)<1
      const others=u.men.filter(m=>m!==p&&m.hp&&!m.aid)
      const waiting=others.filter(m=>m.travel.wait>now||m.prone).length
      const ready=p.target?.hp&&p.ammo&&p.cd<.55
      const chance=(protectedHere?.85:.38)+p.stress*.35+(p.slot===3?.22:0)+(ready?.26:0)
      if(waiting<Math.ceil(others.length/2)&&t.roll()<chance){
        t.wait=now+.41+t.roll()*.68+(protectedHere?.42:0)
        t.pauseAfter=t.wait+1.1+t.roll()*1.7
        t.point=null
        return p
      }
    }
    nextPoint(p,game,threat)
  }
  return t.point
}

export function travelSpeed(p,goal,dt){
  const u=p.unit,t=p.travel
  const running=p.motion==='run'||p.motion==='low'
  const urgent=u.moving&&t.catching||p.aid||u.seeking||u.boarding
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
  t.speed=clamp(target,t.speed-7*metre*dt,t.speed+4.5*metre*dt)
  return t.speed
}
