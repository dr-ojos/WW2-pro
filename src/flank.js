import {dist,sight} from './world.js'
import {cornerSide,nearbyCorner,occupiedBay,protection,wreckCover} from './fieldcraft.js'
import {station} from './trench-line.js'
import {clearPath} from './firing-position.js'

const armed=p=>p.hp&&p.ammo&&!p.aid&&!p.throwing&&!p.indoorPath?.length
const able=(p,now)=>armed(p)&&p.morale>=.24&&!(p.shock>now)
const risk=(q,u,target,game)=>protection({x:q.x,z:q.z,team:u.team,corner:cornerSide(q,target)},target,game)

// Lay out both wings relative to the contact, not the camera or the road.
// A pair uses the same side but never the same firing position.
function wing(u,game,target,men,side,c,s,count){
  const forward=q=>(q.x-u.x)*c+(q.z-u.z)*s
  const across=q=>side*((q.z-u.z)*c-(q.x-u.x)*s)
  const candidates=[]
  function consider(q){
    if(!q)return
    const bay=occupiedBay(q,game.bays)
    if(bay)q=station(bay,Math.max(-11,Math.min(11,q.z-bay.z)))
    if(across(q)<10||forward(q)<2||dist(u,q)>25||!sight(q,target))return
    const safety=risk(q,u,target,game)
    const score=64*(1-safety)+.56*across(q)+.42*forward(q)
    candidates.push({x:q.x,z:q.z,safety,score})
  }
  for(const b of game.bays)if(dist(b,u)<34){
    for(const dz of [-9,-4.5,0,4.5,9])consider(station(b,dz))
  }
  for(const q of wreckCover(u,target,game,40)){
    for(const offset of [-5,0,5])consider({x:q.x-s*offset,z:q.z+c*offset})
  }
  for(const p of men)consider(nearbyCorner(p,target))
  for(const lateral of [12,17,22])for(const advance of [6,11,16,20]){
    consider({x:u.x+c*advance-s*side*lateral,z:u.z+s*advance+c*side*lateral})
  }
  const posts=new Map()
  let score=0
  // Prefer nearby riflemen so the sniper can cover the first crossing
  // and the medic stays within reach of both groups.
  const priority=p=>across(p)-(p.slot===1?16:p.slot===3?9:0)
  const ordered=men.slice().sort((a,b)=>priority(b)-priority(a))
  for(const p of ordered){
    if(posts.size>=count)break
    const here=risk(p,u,target,game)
    let best=-Infinity,post
    for(const q of candidates){
      const d=dist(p,q)
      if(d<4||d>32||q.safety>here&&!u.moving||dist(q,target)>(p.slot===3?228:164))continue
      if(u.men.some(m=>m!==p&&m.hp&&dist(posts.get(m)||m,q)<4.25))continue
      const value=q.score-d*.37-(p.slot===1?across(q)*.95:0)
      if(value<=best)continue
      // Check both legs separately. A wall may block the direct diagonal
      // while leaving a clear route around its corner.
      const lateral=across(q)-across(p),advance=forward(q)-forward(p)
      let turn
      if(lateral>7&&advance>6){
        const via={x:p.x+c*advance*.28-s*side*lateral*.68,z:p.z+s*advance*.28+c*side*lateral*.68}
        if(clearPath(p,via)&&clearPath(via,q)&&!u.men.some(m=>m!==p&&m.hp&&dist(m,via)<3))turn=via
      }
      if(!turn&&!clearPath(p,q))continue
      post={...q,turn};best=value
    }
    if(!post)continue
    posts.set(p,post);score+=best
  }
  return {posts,side,score,sheltered:posts.size>0&&[...posts.values()].every(q=>q.safety<1)}
}

function choose(u,game,target,men,first){
  const d=dist(u,target),c=(target.x-u.x)/d,s=(target.z-u.z)/d
  const count=first?Math.min(u.moving?3:2,men.length):Math.min(2,men.length-1)
  const left=wing(u,game,target,men,-1,c,s,count)
  const right=wing(u,game,target,men,1,c,s,count)
  // When both approaches are open, spread the second group to the
  // opposite side. A protected approach still beats an exposed one.
  if(first)(first.side>0?left:right).score+=12
  else (u.id%2?right:left).score+=.5
  if(!left.posts.size)return right
  if(!right.posts.size)return left
  return left.score>right.score?left:right
}

function finish(u,now,complete=false){
  for(const p of u.flank.men){
    p.travel.holding=false;p.travel.wait=0;p.travel.point=null
    p.firePlan=null;p.think=0
    // The last covering rifle gets first choice of a new position.
    if(complete&&!u.moving&&!u.flank.first.has(p)&&!u.flank.posts.has(p))
      p.firePlan={post:{x:p.x,z:p.z},next:now,braced:true}
  }
  u.flank=null
  u.flankAfter=now+(u.moving?.6:6)
}

export function coordinate(u,game){
  const now=game.time,t=u.target
  const plan=u.flank
  const d=t?.hp?dist(u,t):0
  const marching=u.moving&&u.path.length>0
  const dest=marching&&u.path.at(-1)
  const retreat=dest&&t&&((dest.x-u.x)*(t.x-u.x)+(dest.z-u.z)*(t.z-u.z)<.4*d*dist(u,dest))
  if(!t?.hp||t.carrier||d<32||d>165||retreat||u.halt||u.observe||u.seeking||u.garrison||
    u.entering||u.dig||u.rescue||u.aid||u.boarding||u.thrower||u.bay&&!u.moving||
    (plan&&(plan.target!==t||plan.order!==u.path||plan.march!==marching||dist(plan.contact,t)>25))){
    if(plan)finish(u,now)
    return
  }
  if(!plan){
    if(u.flankAfter>now)return
    u.flankAfter=now+1
    const men=u.men.filter(p=>able(p,now)&&dist(p,u)<24)
    if(men.length<3||men.some(p=>p.firePlan?.moving))return
    // When the whole squad can shelter immediately on its current line,
    // keep the existing emergency response instead of splitting it up.
    if(!u.moving&&game.bays.some(b=>dist(u,b)<23&&Math.abs((b.z-u.z)*(t.x-u.x)-(b.x-u.x)*(t.z-u.z))<9*d&&risk(b,u,t,game)<1))return
    const wing=choose(u,game,t,men)
    if(!wing.posts.size||!men.some(p=>!wing.posts.has(p)&&sight(p,t)&&dist(p,t)<=(p.slot===3?228:164)))return
    u.flank={...wing,men,target:t,order:u.path,contact:{x:t.x,z:t.z},march:marching,
      start:now,phase:1,fire:-Infinity,relief:-Infinity}
    for(const p of men){p.firePlan=null;p.think=0;p.watch.point=null}
    return
  }
  const live=plan.men.filter(armed)
  const movers=live.filter(p=>plan.posts.has(p))
  const support=live.filter(p=>!plan.posts.has(p))
  if(!movers.length||!support.some(p=>able(p,now))||now-plan.start>16||
     now-Math.max(plan.start,plan.fire)>2.8||plan.men.some(p=>p.hp&&dist(p,u)>26)){
    finish(u,now)
    return
  }
  if(now-plan.relief>1.7||!movers.every(p=>dist(p,plan.posts.get(p))<=.55))return
  if(plan.phase===2){finish(u,now,true);return}
  const next=choose(u,game,t,support,plan)
  if(!next.posts.size){finish(u,now);return}
  Object.assign(plan,next,{first:plan.posts,phase:2,start:now,fire:plan.relief,relief:-Infinity})
}

export function flankGoal(p,now){
  const f=p.unit.flank
  if(!f||!f.men.includes(p)||!armed(p))return
  const post=f.posts.get(p)
  if(post?.turn&&dist(p,post.turn)<.8&&clearPath(p,post))post.turn=null
  const move=post&&now-f.fire<1.7&&now-f.start>p.travel.reaction&&dist(p,post)>.55
  p.travel.holding=!move
  p.travel.wait=move?0:now+.1
  p.travel.alert=true
  return move?post.turn||post:p
}

// A real shot, rather than a timer or an aim animation, releases the
// first group. A shot from the new position releases the second.
export function coverShot(p,target,now){
  const f=p.unit.flank
  if(!f||!f.men.includes(p)||(target.unit||target)!==f.target)return false
  const post=f.posts.get(p)
  if(!post)f.fire=now
  else if(dist(p,post)<=.55)f.relief=now
  return !post
}
