import {houses,dist,onFoot,route,sight} from './world.js'
import {local,worldPoint,windowCount,labels} from './stalingrad-map.js'
import {advanceStride} from './posture.js'

function opening(b,side,column,offset){
  const end=side%2,sign=side<2?1:-1
  const span=end?b.h:b.w,n=windowCount(b.kind,span)
  const u=sign*((Math.floor(n/2)+column+.5)*span/n-span/2)
  const v=sign*((end?b.w:b.h)/2+offset)
  return end?worldPoint(b,v,-u):worldPoint(b,u,v)
}
function station(b,side,column){
  const p=opening(b,side,column,-1.62),out=opening(b,side,column,-.62)
  return {...p,nx:out.x-p.x,nz:out.z-p.z}
}
export const inhabitable=b=>b.stage<2&&!['warehouse','hut','workshop'].includes(b.kind)
export function garrisons(game,report){
  game.blocks=houses.map(b=>({...b,hp:b.stage===2?0:b.stage?58:110}))
  game.cancelEntry=u=>{
    if(!u.entering)return
    u.entering.reserved=null;u.entering=null;u.path=[]
  }
  game.leave=u=>{
    game.cancelEntry(u)
    if(!u.garrison)return
    u.garrison.occupant=null;u.garrison=u.windows=null
    Object.assign(u,u.exit)
    for(const p of u.men){
      if(p.hp)Object.assign(p,u.exit,{fromX:u.x,fromZ:u.z})
      p.post=p.indoorPath=p.goal=p.target=p.path=null;p.think=0
    }
  }
  game.occupy=(units,b)=>{
    const u=units.filter(v=>v.men&&v.hp&&!v.team&&!v.boarding&&!v.carrier&&!v.transfer)
      .sort((a,c)=>dist(a,b)-dist(c,b))[0]
    if(!u||!inhabitable(b)||b.occupant||b.reserved){
      report(!u?'Selecciona infantería disponible':!inhabitable(b)?'Edificio inaccesible':'Edificio ocupado o reservado')
      return
    }
    const start=u.garrison?u.exit:u
    const doors=[0,1,2,3].filter(s=>!(b.shared&1<<s)).map(side=>{
      const entry=opening(b,side,0,0),outside=onFoot(opening(b,side,0,10))
      return {entry,outside}
    }).filter(d=>dist(d.entry,d.outside)<16&&sight({...d.entry,garrison:b},d.outside)).sort((a,c)=>dist(start,a.outside)-dist(start,c.outside))
    const door=doors.find(d=>route(start,d.outside).length)
    if(!door){report('Sin acceso a las puertas');return}
    game.order([u],door.outside)
    b.reserved=u;u.entering=b;u.exit=door.outside;u.entry=door.entry
    report(labels[b.kind]+' · Entrando')
    return u
  }
  game.arrive=u=>{
    const b=u.entering
    if(!b||u.path.length||dist(u,u.exit)>2)return
    game.cancelEntry(u)
    b.occupant=u;u.garrison=b;u.x=b.x;u.z=b.z;u.moving=false;u.bay=null
    const positions=[],obstructed=[]
    for(const column of [-1,1,-2,2,-3,3])for(const side of [0,2,3,1]){
      const n=windowCount(b.kind,side%2?b.h:b.w),j=Math.floor(n/2)+column
      if(j<0||j>=n||(b.shared&1<<side))continue
      const post=station(b,side,column)
      const outward={x:post.x+post.nx*22,z:post.z+post.nz*22}
      if(sight({...post,garrison:b},outward))positions.push(post)
      else obstructed.push(post)
    }
    u.windows=positions
    for(const p of u.men){
      p.lastWindow=p.windowAt=null
      p.post=positions[p.slot]||obstructed[p.slot-positions.length]
      p.indoorPath=[u.exit,u.entry,p.post];p.goal=p.path=p.target=null
      p.travel.order=p.travel.point=p.travel.station=null
    }
    report(labels[b.kind]+' · Clic derecho en la calle para salir')
  }
  game.damageBlocks=(pos,force)=>{
    const damage=[]
    for(const b of game.blocks){
      if(!b.hp||Math.abs(b.x-pos.x)>110||Math.abs(b.z-pos.z)>110)continue
      const p=local(b,pos.x,pos.z)
      const d=Math.hypot(Math.max(0,Math.abs(p.x)-b.w/2),Math.max(0,Math.abs(p.z)-b.h/2))
      if(d>=28)continue
      b.hp=Math.max(0,b.hp-force*(1-d/28))
      const stage=b.hp===0?2:b.hp<83?1:0
      if(stage===b.stage)continue
      b.stage=stage;damage.push(b.id)
      if(stage===2&&(b.occupant||b.reserved)){
        game.leave(b.occupant||b.reserved)
        report(labels[b.kind]+' · Derrumbe, posición abandonada')
      }
    }
    return damage
  }
}

export function moveInside(p,dt){
  const q=p.indoorPath[0],d=dist(p,q),step=Math.min(22*dt,d)
  p.state=p.lastWindow?'Cambia de ventana':'Entrando';p.aiming=false;p.moving=true;p.motion='run'
  p.heading=p.aim=Math.atan2(q.z-p.z,q.x-p.x)
  p.fromX=p.x;p.fromZ=p.z
  p.x+=step*Math.cos(p.heading);p.z+=step*Math.sin(p.heading)
  advanceStride(p,step,dt)
  if(step===d)p.indoorPath.shift()
}
