import * as T from 'three'
import {metre} from './scale.js'
import {altitude,onBridge,deckHeight,footing,lane} from './world.js'

// Outlet centres in the hull's local metres, before scaling. +Z is forward.
// Sherman exhaust is deflected downwards. Panther and Tiger have tall stacks.
const pair=(x,y,z)=>[[-x,y,z],[x,y,z]]
export const outlets={
  cromwell:pair(.46,.93,-3.145),is2:pair(.95,1.40,-3.24),
  sherman:pair(.52,.77,-2.78),
  churchill:pair(.88,1.176,-3.38),
  t34:pair(.58,1.083,-2.996),
  panzer:[[.40,.60,-2.907]],
  stug:[[.43,.58,-2.74]],
  panther:pair(.42,2.42,-3.356),
  tiger:pair(.4,1.816,-2.956)
}

// Use the same slope for the chassis and the exhaust at the instant of emission.
export function hullRotation(rotation,x,z,angle){
  const c=Math.cos(angle),s=Math.sin(angle),bridge=onBridge(x,z)
  const site=lane(z)
  const y=(u,v)=>bridge?deckHeight(site,u,v):altitude(u,v)
  const slope=(dx,dz)=>Math.atan((y(x+dx,z+dz)-y(x-dx,z-dz))/(2*Math.hypot(dx,dz)))
  return rotation.set(-slope(5*s,5*c),angle,slope(3*c,-3*s),'YXZ')
}

const rotation=new T.Euler(),point=new T.Vector3()
export function plume(e,puff){
  const {x,z,kind,yaw,boost,seed}=e
  const t=e.total-e.life,f=t/e.total
  const stack=kind==='panther'||kind==='tiger'
  const base=e.rideY??footing(x,z)
  const ports=outlets[kind]
  if(e.rideY!==undefined)rotation.set(e.pitch,Math.PI/2-yaw,e.bank,'YXZ')
  else hullRotation(rotation,x,z,Math.PI/2-yaw)
  for(let j=0;j<ports.length;j++){
    const phase=seed+j*4.1
    const jet=1-Math.exp(-t*12)
    point.fromArray(ports[j]).multiplyScalar(metre)
    point.z-=jet*(stack?.26:.86)
    point.y+=jet*(stack?.83:kind==='t34'?-.08:-.38)
    point.applyEuler(rotation)
    const size=(1.4+t*6.8)*(1+boost*.32)*(.96+.12*Math.sin(phase))
    const alpha=(.34+.29*boost)*(1-f)**1.26*(.9+.1*Math.cos(phase))*(ports.length===1?1.2:1)
    puff(x+point.x+t*(1.15+.57*Math.sin(phase)),base+point.y+t*(3.8+boost+t),
      z+point.z+t*.8*Math.cos(phase),size,alpha,boost>.35?0xb7b6b4:0xa5a7a8,phase+t*.74)
  }
}
