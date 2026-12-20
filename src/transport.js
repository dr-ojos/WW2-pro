import {dist,walkable,sight,dry} from './world.js'
import {metre} from './scale.js'

export const seats={jeep:3,truck:5,zis5:5}
// Seat centre and landing point in metres. Use the same stations for
// walking up to the vehicle and for the final step over its side.
export const riderPhase=(kind,id,i)=>(id*7+i*3+(kind==='zis5'?13:6))*2.39996
export function station(kind,i){
  if(kind==='jeep'){
    if(i===1)return {x:-.35,y:.909,z:-.302,side:-1,out:-1.24,landing:.02}
    const side=i===0?1:-1
    return {x:side*.345,y:.956,z:-1.216,side,out:side*1.29,landing:-1.38}
  }
  const side=i%2?-1:1,z=-1.04-i*.381
  return {x:side*.758,y:1.513,z,side,out:side*1.71,landing:z}
}
function exits(v){
  const c=Math.cos(v.yaw),s=Math.sin(v.yaw)
  return Array.from({length:v.seats},(_,i)=>{
    const {out,landing}=station(v.kind,i)
    return {x:v.x+metre*(s*out+c*landing),z:v.z+metre*(-c*out+s*landing)}
  })
}
const living=u=>u.men.filter(p=>p.hp)
const duration=v=>1.32+(v.passengers-1)*.18
export function transit(v,i,time){
  if(!v.transfer)return 0
  const t=Math.min(1,Math.max(0,(time-v.transfer.start-i*.18)/1.32))
  return v.transfer.board?1-t:t
}

export function transport(game,spawn,report){
  function stop(u){
    Object.assign(u,{dig:0,seeking:false,moving:false,halt:true,attackMove:false,target:null,focus:null,path:[]})
  }
  function cancel(v){
    if(!v.pickup)return
    for(const p of v.pickup.men)p.pickup=null
    v.pickup.boarding=null
    v.pickup=null
  }
  game.cancelPickup=u=>cancel(u.boarding||u)
  function enter(v,squad){
    cancel(v)
    v.squad=squad
    const people=living(squad)
    v.passengers=people.length
    v.aboard=people
    v.mounts.forEach((w,i)=>{w.rider=people[i]})
    squad.carrier=v
    squad.visible=false
    stop(squad)
    for(const p of squad.men)if(p.hp){
      Object.assign(p,{target:null,aid:null,moving:false,state:'A bordo',goal:null,path:null})
    }
    v.transfer={start:game.time,board:true}
  }
  function deploy(v){
    const points=exits(v)
    if(!v.squad){
      const squad=spawn(v.team,v.group,false,v.x,v.z)
      squad.men.length=v.seats
      squad.men.forEach((p,i)=>p.drift=riderPhase(v.kind,v.id,i))
      squad.max=squad.hp=v.seats*squad.men[0].max
      v.mounts.forEach((w,i)=>Object.assign(squad.men[i],w.rider))
      v.squad=squad
    }
    const u=v.squad
    stop(u)
    u.observe=v.observe
    const people=living(u)
    for(const [i,p] of people.entries()){
      const q=walkable(points[i])?points[i]:dry(points[i])
      Object.assign(p,q,{fromX:q.x,fromZ:q.z,aim:v.yaw,think:0,goal:null,path:null,
        moving:false,state:'Vigila',motion:'idle',aiming:false,prone:false})
    }
    // Rally clear of the rear wheels, then resume normal infantry orders.
    const q={x:v.x-15*Math.cos(v.yaw),z:v.z-15*Math.sin(v.yaw)}
    Object.assign(u,walkable(q)?q:dry(q),{carrier:null,visible:true,group:v.group,yaw:v.yaw,aim:v.yaw,bay:null})
    v.lastSquad=u
    v.passengers=0
    for(const w of v.mounts)w.rider=null
    v.transfer=v.squad=null
    report(people.length+' soldados en tierra')
  }
  game.transport=(v,chosen)=>{
    const fail=msg=>{report(msg);return false}
    if(!v?.seats||!v.hp||!game.units.includes(v)||v.team||game.result||v.transfer||v.pickup)return false
    if(v.moving||v.path.length)return fail('Detén el vehículo con S')
    const points=exits(v)
    if(points.some(p=>!walkable(p)))return fail('Busca un lugar con espacio a ambos lados')
    if(v.passengers){
      v.transfer={start:game.time,board:false}
      report('Desembarcando · '+v.passengers+' soldados')
      return true
    }
    const eligible=u=>u?.men&&!u.garrison&&!u.entering&&u.hp&&!u.team&&!u.carrier&&!u.boarding&&living(u).length<=v.seats&&
      dist(v,u)<=55&&sight(u,v)&&!game.wounded.some(w=>!w.done&&w.owner===u)
    const squad=chosen||[v.lastSquad,...game.units.filter(eligible).sort((a,b)=>dist(a,v)-dist(b,v))].find(eligible)
    if(!eligible(squad)||!game.units.includes(squad))return fail('Acerca una escuadra de hasta '+v.seats+' soldados sin heridos pendientes')
    stop(squad)
    v.pickup=squad
    squad.boarding=v
    v.deadline=game.time+8
    for(const [i,p] of living(squad).entries())p.pickup=points[i]
    report('Reuniendo a la escuadra')
    return true
  }
  return v=>{
    if(!v.hp){
      cancel(v)
      if(v.passengers)deploy(v)
      return
    }
    if(v.pickup){
      const u=v.pickup
      if(!u.hp||game.time>v.deadline||game.wounded.some(w=>!w.done&&w.owner===u)){
        cancel(v);report('Embarque interrumpido')
      }else if(living(u).every(p=>dist(p,p.pickup)<.75))enter(v,u)
    }
    if(v.squad){
      v.squad.x=v.x;v.squad.z=v.z
      for(const p of v.squad.men){p.x=v.x;p.z=v.z}
    }
    if(!v.transfer||game.time-v.transfer.start<duration(v))return
    if(v.transfer.board){
      v.transfer=null
      report(v.passengers+' soldados a bordo')
    }else deploy(v)
  }
}
