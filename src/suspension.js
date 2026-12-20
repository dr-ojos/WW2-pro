import {runningGear} from './running-gear.js'
import {tankGun} from './tank-gun.js'
import {trackSurface,clamp,onBridge,road} from './world.js'
import {metre} from './scale.js'

const rides=new WeakMap()
export function stepRide(u,dt){
  return rides.get(u)?.advance(dt)
}
export function fireTank(u){
  return rides.get(u)?.fire()
}

// Fit the hull to the contact points of both tracks. Heights are in world
// units here, and are converted to model metres for each wheel below.
function contact(x,z,rough){
  // Smaller irregularities between terrain vertices stay fixed in the field.
  const grit=Math.sin(x*.84+z*.37)*Math.cos(z*.93-x*.21)+.46*Math.sin(x*1.42-z*.83)
  return trackSurface(x,z)+rough*grit
}
function spring(axis,target,hz,dt,limit){
  if(!dt){axis.value=target;axis.speed=0;return}
  const w=2*Math.PI*hz
  // Stable implicit damping at the simulation's fixed 30 Hz.
  axis.speed=(axis.speed+dt*w*w*(target-axis.value))/(1+dt*w*1.18+dt*dt*w*w)
  axis.value=clamp(axis.value+dt*axis.speed,target-limit,target+limit)
}
const lerp=(a,b,t)=>a+t*(b-a)
const yawOf=u=>u.kind==='stug'&&u.target?u.aim:u.yaw

export function suspension(u,model){
  const gun=tankGun(model,u.kind)
  const {rig,move}=runningGear(model,u.kind),{sides,half}=rig
  const span=half*metre
  const heavy=['tiger','is2','churchill'].includes(u.kind)
  const frequency=heavy?1.48:1.92
  const heave={},pitch={},bank={}
  const wheels=sides.map(({road})=>new Float64Array(road.length))
  const travel=sides.map(()=>0),lastTravel=travel.slice()
  const pose={x:u.x,z:u.z,yaw:yawOf(u),y:0,pitch:0,bank:0}
  const prev={...pose},roadWheels=sides[0].road
  const meanZ=roadWheels.reduce((s,w)=>s+w.z,0)*metre/roadWheels.length
  const moment=roadWheels.reduce((s,w)=>s+(w.z*metre-meanZ)**2,0)*2
  const old=wheels.map(a=>a.slice()),mixed=wheels[0].slice()
  let odometer=u.travel||0,speed=0,idle=0,changed=true
  let vent,elapsed=0
  function advance(dt){
    const yaw=yawOf(u)
    const turn=Math.atan2(Math.sin(yaw-pose.yaw),Math.cos(yaw-pose.yaw))
    const distance=(u.travel||0)-odometer
    if(!distance&&Math.abs(turn)<1e-6&&u.x===pose.x&&u.z===pose.z&&idle>1.2)return pose
    idle=distance||Math.abs(turn)>1e-6?0:idle+dt
    odometer=u.travel||0
    Object.assign(prev,pose)
    pose.x=u.x;pose.z=u.z;pose.yaw=prev.yaw+turn
    const c=Math.cos(yaw),s=Math.sin(yaw)
    const stride=Math.cos(prev.pitch)
    const rough=onBridge(u.x,u.z)?0:road(u.x,u.z)?.033:.088
    let sum=0,longitudinal=0,lateral=0
    for(let i=0;i<2;i++){
      const side=sides[i],right=side.sign*span
      lastTravel[i]=travel[i]
      travel[i]+=(distance+right*turn)/metre
      old[i].set(wheels[i])
      for(let j=0;j<side.road.length;j++){
        const f=side.road[j].z*metre
        const y=contact(u.x+f*c*stride+right*s,u.z+f*s*stride-right*c,rough)
        wheels[i][j]=y
        sum+=y;longitudinal+=y*(f-meanZ);lateral+=side.sign*y
      }
    }
    const grade=longitudinal/(moment*stride),points=roadWheels.length*2
    // The physical run up a grade is longer than the map displacement.
    for(let i=0;i<2;i++)travel[i]+=distance*(Math.hypot(1,grade)-1)/metre
    const velocity=dt?distance/dt:0
    const target=sum/points-grade*meanZ*stride
    // Transfer weight aft when pulling away and forward on braking.
    pitch.speed=(pitch.speed||0)-.017*(velocity-speed)
    speed=velocity
    spring(heave,target,frequency*1.42,dt,.13)
    spring(pitch,-Math.atan(grade),frequency,dt,.034)
    spring(bank,Math.atan(lateral/(points*span)),frequency*1.14,dt,.034)
    pose.y=heave.value;pose.pitch=pitch.value;pose.bank=bank.value
    let high=0,low=0
    for(let i=0;i<2;i++){
      const side=sides[i]
      for(let j=0;j<side.road.length;j++){
        const f=side.road[j].z*metre
        const base=pose.y-f*Math.sin(pose.pitch)+span*side.sign*Math.sin(pose.bank)*Math.cos(pose.pitch)
        const dy=(wheels[i][j]-base)/metre
        wheels[i][j]=dy
        high=Math.max(high,dy);low=Math.min(low,dy)
      }
    }
    // Transfer load to the hull as the suspension reaches its bump stops.
    const bump=Math.max(0,Math.min(high-.105,low+.165))
    pose.y+=bump*metre
    for(const side of wheels)for(let j=0;j<side.length;j++)side[j]=clamp(side[j]-bump,-.165,.165)
    // Sample residual smoke at the recoiling muzzle, including movement
    // between shots. Once emitted each wisp drifts independently.
    if(vent){
      elapsed+=dt
      if(elapsed>=(vent.length+1)*.065)vent.push(gun.muzzle(pose,u.aim,elapsed))
      if(vent.length===7)vent=null
    }
    changed=true
    return pose
  }
  advance(0);Object.assign(prev,pose)
  old.forEach((a,i)=>a.set(wheels[i]))
  function fire(){
    const angle=u.kind==='stug'?0:u.aim-pose.yaw
    // The gun sits above the suspension. A broadside loads the opposite
    // track, while a forward shot briefly unloads the front road wheels.
    pitch.speed-=.73*gun.power*Math.cos(angle)
    bank.speed-=.80*gun.power*Math.sin(angle)
    idle=0
    vent=[];elapsed=0
    return {...gun.muzzle(pose,u.aim),vent,mouth:gun.mouth}
  }
  rides.set(u,{advance,fire})
  let lastAlpha=-1
  return (root,alpha,near,time=0)=>{
    const t=clamp(alpha,0,1)
    root.position.set(lerp(prev.x,pose.x,t),lerp(prev.y,pose.y,t),lerp(prev.z,pose.z,t))
    model.rotation.set(lerp(prev.pitch,pose.pitch,t),Math.PI/2-lerp(prev.yaw,pose.yaw,t),lerp(prev.bank,pose.bank,t),'YXZ')
    const age=time-(u.firedAt??-Infinity)+t/30
    const slide=gun.recoil(age)
    if(!model.visible||!near||(!changed&&(lastAlpha===t||idle>1.2)))return slide
    for(let i=0;i<2;i++){
      for(let j=0;j<mixed.length;j++)mixed[j]=lerp(old[i][j],wheels[i][j],t)
      move(sides[i],lerp(lastTravel[i],travel[i],t),mixed)
    }
    lastAlpha=t;changed=false
    return slide
  }
}
