import {surface,altitude,clamp,W,H} from './world.js'

// Orthographic basis shared by the 3D camera, map footprint and pointer picking.
export const tilt=.635, sin=Math.sin(tilt),cos=Math.cos(tilt)
export const initialYaw=-.62
// Screen-aligned effects use the same axes as the current battlefield view.
export const right={},down={}
export function orient(yaw){
  right.x=down.z=Math.cos(yaw)
  down.x=Math.sin(yaw);right.z=-down.x
}
orient(initialYaw)
export function frame(center,span,w,h,yaw=initialYaw){
  const c=Math.cos(yaw),s=Math.sin(yaw)
  const offset=(right,down)=>({x:c*right+s*down,z:-s*right+c*down})
  const ratio=h/(w*sin)
  const extentX=Math.abs(c)+Math.abs(s)*ratio,extentZ=Math.abs(c)*ratio+Math.abs(s)
  span=clamp(span,46,Math.min(W/extentX,H/extentZ))
  const depth=span*ratio,k=w/span,widthX=extentX*span,widthZ=extentZ*span
  const limX=(W-widthX)/2,limZ=(H-widthZ)/2
  center.x=clamp(center.x,-limX,limX)
  center.z=clamp(center.z,-limZ,limZ)
  const elevation=altitude(center.x,center.z)
  function project(p,height=surface(p.x,p.z)){
    const x=p.x-center.x,z=p.z-center.z
    return {x:w/2+(x*c-z*s)*k,y:h/2+((x*s+z*c)*sin-(height-elevation)*cos)*k}
  }
  function ground(x,y){
    const plane=offset((x-w/2)/k,((y-h/2)/k-elevation*cos)/sin)
    const px=center.x+plane.x,pz=center.z+plane.z
    const point=t=>({x:px+s*t,z:pz+c*t})
    // Find the first visible hillside where the viewing ray meets the ground.
    const above=t=>{const p=point(t);return t*sin/cos>surface(p.x,p.z)}
    let hi=100
    while(hi>-15&&above(hi-3))hi-=3
    let lo=hi-3
    for(let i=0;i<12;i++){
      const middle=(lo+hi)/2
      if(above(middle))hi=middle
      else lo=middle
    }
    return point((lo+hi)/2)
  }
  return {project,ground,offset,yaw,elevation,depth,span,k,widthX,widthZ}
}
