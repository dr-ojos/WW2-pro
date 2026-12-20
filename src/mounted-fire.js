import {clamp,dist,sight,random} from './world.js'
import {metre} from './scale.js'
import {station} from './transport.js'
import {loadout,smallShot} from './soldiers.js'
import {nearMiss} from './posture.js'

const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const bearing=(v,p)=>wrap(v.yaw-Math.atan2(p.z-v.z,p.x-v.x))
export const pivot={x:.055,y:1.813,z:-.171}

export function armTransport(v){
  const mg=!v.truck
  v.mounts=Array.from({length:mg?1:v.seats},(_,i)=>{
    const {side,z}=station(v.kind,i)
    const rng=random(3019+v.id*37+i*73)
    return {side,z,rng,rider:loadout(i),cd:rng()*.6,burst:0,raised:0,shotAt:-Infinity,
      yaw:mg?0:side*Math.PI/2,pitch:0}
  })
  if(mg)v.belt=105
}
export function rounds(v){
  if(!v.passengers||v.transfer)return 0
  return v.truck?v.mounts.reduce((n,w,i)=>n+(i<v.passengers?w.rider.ammo:0),0):v.belt
}
export function supplyMounts(v){
  if(!v.truck){
    if(v.belt===105)return false
    v.belt=Math.min(105,v.belt+21)
    return true
  }
  let used=false
  for(let i=0;i<v.passengers;i++){
    const p=v.mounts[i].rider
    if(p.ammo<p.capacity){p.ammo=Math.min(p.capacity,p.ammo+5);used=true}
  }
  return used
}

// The gunner traverses above the windscreen. A rifle can only cover the
// open side of its own bench, never the cab or the opposite row.
export function mountedFire(v,dt,game,hit,fx,sound){
  const mg=!v.truck,t=v.target
  const active=!v.observe&&rounds(v)>0
  const canFace=active&&t?.hp&&t.men&&!t.carrier&&!v.moving&&v.fuel&&sight(v,t)
  if(canFace){
    const a=bearing(v,t)
    const near=Math.sign(a)||1
    const side=v.mounts.some((w,i)=>i<v.passengers&&w.rider.ammo&&w.side===near)?near:-near
    const delta=mg?a:wrap(a-side*Math.PI/2)
    if(Math.abs(delta)>(mg?.31:.84))v.yaw-=clamp(delta,-1.35*dt,1.35*dt)
  }
  const eligible=active?game.units.filter(u=>u.men&&u.hp&&u.team!==v.team&&!u.carrier&&(v.team||u.visible)&&dist(v,u)<=v.range+32):[]
  const c=Math.cos(v.yaw),s=Math.sin(v.yaw)
  for(const [i,w] of v.mounts.entries()){
    w.cd-=dt
    const base=mg?0:w.side*Math.PI/2
    const x=mg?pivot.x:w.side*.28,z=mg?pivot.z:w.z
    const origin={x:v.x+metre*(s*x+c*z),z:v.z+metre*(-c*x+s*z),yaw:v.yaw}
    let best=Infinity,victim=null,angle=base,distance
    if(active&&i<v.passengers&&(mg||w.rider.ammo)){
      for(const u of eligible){
        for(const p of u.men){
          if(!p.hp)continue
          const d=dist(origin,p),a=bearing(origin,p)
          if(d>v.range||d<4||Math.abs(wrap(a-base))>(mg?.5:1.05))continue
          const score=d-(u===v.focus?500:0)-(p===w.victim?14:0)
          if(score>=best||!sight(origin,p))continue
          best=score;victim=p;angle=a;distance=d
        }
      }
    }
    w.victim=victim
    w.yaw+=clamp(angle-w.yaw,-dt*2.8,dt*2.8)
    const pitch=victim?Math.min(mg?.115:.39,Math.atan2((mg?.81:1.15)*metre,distance)):0
    w.pitch+=clamp(pitch-w.pitch,-dt,dt)
    w.raised=clamp(w.raised+dt*(victim?1.38+.08*i:-1.7),0,1)
    if(!victim){w.burst=0;continue}
    if(w.raised<1||w.cd>0||Math.abs(w.yaw-angle)>.05||Math.abs(w.pitch-pitch)>.05)continue
    const p=w.rider,r=w.rng
    if(mg){
      v.belt--
      if(!w.burst){
        w.burst=4+Math.floor(r()*4)
        sound('heavy',origin,Math.min(w.burst,v.belt+1))
      }
      w.burst--
      w.cd=w.burst>0?.115:.82+r()*.58
    }else{
      p.ammo--
      sound('shot',origin)
      w.cd=(p.slot===3?2.65:1.05)+r()*.56
    }
    w.shotAt=game.time
    const chance=(mg?.59:.78)+Math.min(.1,p.xp*.003)-.18*distance/v.range-(v.moving?.21:0)
    const success=r()<chance*(victim.prone?.72:1)
    smallShot(fx,origin,w,victim,success,mg,game.time)
    if(success){
      hit(victim.unit,(mg?5.8:p.slot===3?9:3.65)*(.9+.2*r()),v,victim)
      p.xp+=victim.hp?1:5
    }else{
      victim.stress=Math.min(1,victim.stress+.1)
      nearMiss(victim,v,game.time)
    }
  }
}
