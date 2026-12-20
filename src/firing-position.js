import {station} from './trench-line.js'
import {random,dist,walkable,cover,sight} from './world.js'
import {cornerSide,nearbyCorner,protection,wreckCover,occupiedBay} from './fieldcraft.js'

export function clearPath(p,q){
  if(!walkable(q)||!sight(p,q))return false
  const steps=Math.ceil(dist(p,q))
  for(let i=1;i<steps;i++){
    if(!walkable({x:p.x+(q.x-p.x)*i/steps,z:p.z+(q.z-p.z)*i/steps}))return false
  }
  return true
}

function room(p,q){
  let cost=0
  for(const m of p.unit.men){
    if(m===p||!m.hp)continue
    const d=Math.min(dist(m,q),dist(q,m.aid?.site||m.goal||m))
    cost+=Math.max(0,6-d)*4
  }
  return cost
}

// A squad can call out a contact to a rifleman whose own sight line
// is blocked. He still has to acquire his own target before firing.
function contact(p,range){
  if(p.unit.observe)return null
  if(p.target?.hp)return p.target
  for(const m of p.unit.men){
    const t=m.target
    if(m.hp&&t?.hp&&!t.unit?.carrier&&dist(t,p)<range+21&&sight(m,t))return t
  }
  return p.unit.target?.hp?p.unit.target:null
}

export function firingPosition(p,game,home,range){
  const u=p.unit,now=game.time
  if(u.dig||u.halt||u.moving||u.entering||p.aid||dist(p,u)>27)return home
  const target=contact(p,range)
  const fire=p.underFire>now
  const threat=fire&&p.lastThreat||target
  // The squad marker can reach a trench before the last man. Finish
  // entering the trench instead of stopping on the rear bank.
  if(u.bay&&threat&&(threat.x-u.bay.x)*u.bay.face>dist(threat,u.bay)*.43&&walkable(home)){
    p.firePlan=null
    return home
  }
  const risk=q=>protection({x:q.x,z:q.z,team:p.team,corner:cornerSide(q,threat)},threat,game)
  const old=p.firePlan
  if(old?.shelter&&old.moving&&now<old.until&&dist(p,old.post)>.55){
    if(!fire||risk(old.post)<1)return old.post
    p.firePlan=null
  }
  if(!threat){
    p.firePlan=null
    return home
  }
  const roll=p.positionRoll??=random(Math.imul(p.id+19,0x632be5ab))
  const plan=p.firePlan??={post:{x:p.x,z:p.z},next:now+.35+roll()*1.4,braced:p.watch.stance===2||p.slot===3}
  const canFire=q=>target&&dist(q,target)<=range&&sight(q,target)
  if(plan.moving){
    if(dist(p,plan.post)<=.55){
      plan.moving=false
      plan.braced=p.slot===3||p.watch.stance===3||!plan.braced
      plan.next=now+2.6+roll()*3+(p.slot===3?1.8:0)
    }else if(now<plan.until&&(!target||canFire(plan.post)||!canFire(p)))return plan.post
    else{
      plan.moving=false;plan.post={x:p.x,z:p.z};plan.next=now
    }
  }
  if(plan.review>now&&plan.threat===threat&&canFire(p))return plan.post
  plan.threat=threat;plan.review=Math.min(now+.85,plan.next)
  const here=risk(p),blind=target&&!canFire(p)
  const mates=u.men.filter(m=>m.hp&&!m.aid)
  // Leave a firing element in place, including when covering a rescue.
  const ready=target&&p.ammo&&!fire&&!p.prone&&!(p.shock>now)&&p.stress<.65
  const shift=ready&&(blind||now>=plan.next)&&!(u.nextShift>now)&&
    mates.filter(m=>m!==p&&m.firePlan?.moving).length<Math.max(1,Math.floor(mates.length/2))&&
    (!u.rescue||blind)&&!u.seeking
  let best=0,choice
  function consider(q){
    if(!q||dist(q,u)>26||dist(p,q)<3||!clearPath(p,q))return
    const safety=risk(q),line=canFire(q)
    if(target&&!line&&!fire&&p.stress<.5&&p.ammo)return
    if((safety>here&&!blind)||(safety===here&&!shift))return
    const d=dist(p,q)
    let score=65*(here-safety)-d*.32-room(p,q)-dist(home,q)*.14
    if(fire&&line)score+=9
    if(shift&&line){
      const forward=(target.x-p.x)*(q.x-p.x)+(target.z-p.z)*(q.z-p.z)
      const lateral=(target.x-p.x)*(q.z-p.z)-(target.z-p.z)*(q.x-p.x)
      const scale=dist(p,target)||1
      if(blind)score+=55
      // Favor a fresh lateral angle and a modest gain in range. Never
      // walk out of an effective trench merely to keep moving.
      if(here>.4&&d>=5&&d<=15){
        score+=Math.min(10,Math.abs(lateral)/scale)*1.25+Math.min(4,forward/scale)*.52+roll()*2
        if(plan.previous&&dist(q,plan.previous)<6)score-=12
      }
    }
    if(score>best){best=score;choice={x:q.x,z:q.z}}
  }
  consider(home)
  for(const b of game.bays)if(dist(u,b)<32)consider(station(b,(p.slot-2)*4.5))
  for(const q of wreckCover(u,threat,game,40)){
    const angle=Math.atan2(threat.z-q.z,threat.x-q.x)
    for(const side of [0,-5,5])consider({x:q.x-side*Math.sin(angle),z:q.z+side*Math.cos(angle)})
  }
  consider(nearbyCorner(p,threat))
  for(const r of [9,19])for(let i=0;i<8;i++){
    const a=i*Math.PI/4+p.drift
    const q={x:u.x+r*Math.cos(a),z:u.z+r*Math.sin(a)}
    if(cover(q))consider(q)
  }
  if(shift&&(blind||here===1||!occupiedBay(p,game.bays))){
    const angle=Math.atan2(target.z-p.z,target.x-p.x)
    for(const side of [-1,1])for(const offset of [.74,1.2,1.65,2.05]){
      const a=angle+side*offset,r=6+roll()*6
      consider({x:p.x+r*Math.cos(a),z:p.z+r*Math.sin(a)})
    }
  }
  plan.shelter=!!choice&&risk(choice)<1
  // With no reachable cover, get out of the beaten spot once, then
  // return fire prone. Do not keep drifting away from the squad.
  if(!choice&&here===1&&fire&&!plan.evaded){
    plan.evaded=true
    const away=Math.atan2(p.z-threat.z,p.x-threat.x)
    for(const side of [-1,1])for(const offset of [.55,1.17,1.65]){
      const a=away+side*offset,r=4+roll()*3
      const q={x:p.x+r*Math.cos(a),z:p.z+r*Math.sin(a)}
      if(dist(q,u)>25||!clearPath(p,q))continue
      const score=12-room(p,q)-dist(q,home)*.32+roll()*3
      if(score>best){choice=q;best=score}
    }
  }
  if(!choice&&here===1&&!fire&&p.stress>p.courage){
    const d=dist(u,threat)||1
    const q={x:u.x+(u.x-threat.x)*14/d,z:u.z+(u.z-threat.z)*14/d}
    if(dist(p,q)>3&&clearPath(p,q))choice=q
  }
  if(choice){
    plan.previous={x:p.x,z:p.z};plan.post=choice;plan.moving=true
    plan.until=now+1.6+dist(p,choice)/(fire?1.15:3)
    u.nextShift=now+.5+roll()*.65
  }else if(shift)plan.next=now+1+roll()
  return plan.post
}

// Reserve the new window immediately, then travel inside the building.
// Men on the blind side have first chance to join the firing line.
export function shiftWindow(p,game,range){
  const u=p.unit,now=game.time
  if(!u.windows||u.halt||u.observe||u.rescue||p.aid||!p.ammo||p.stress>.5||u.nextShift>now||
    u.men.some(m=>m.hp&&m.indoorPath?.length))return
  const target=contact(p,range)
  if(!target)return
  const roll=p.positionRoll??=random(Math.imul(p.id+19,0x632be5ab))
  p.windowAt??=now+4+roll()*4
  if(p.target&&now<p.windowAt)return
  let best=Infinity,choice
  for(const post of u.windows){
    if(u.men.some(m=>m.post===post))continue
    const d=dist(post,p)
    if(d<4||d>45||dist(post,target)>range||!sight({...post,post,unit:u},target))continue
    const cost=d+roll()*9+(post===p.lastWindow?20:0)
    if(cost<best){best=cost;choice=post}
  }
  if(!choice)return
  p.lastWindow=p.post;p.post=choice;p.indoorPath=[choice]
  p.target=null;p.aiming=false
  p.windowAt=now+7+roll()*6
  u.nextShift=now+1.7
}
