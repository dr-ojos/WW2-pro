import {surface,carriageway,altitude,lane,bocage,clamp,W,H} from './world.js'

// Orthographic basis shared by the 3D camera, map footprint and pointer picking.
export const tilt=.635, sin=Math.sin(tilt),cos=Math.cos(tilt)
const yaw=-.62,c=Math.cos(yaw),s=Math.sin(yaw)
export function offset(right,down){
  return {x:c*right+s*down,z:-s*right+c*down}
}
export function frame(center,span,w,h){
  const ratio=h/(w*sin)
  const extentX=c-s*ratio,extentZ=c*ratio-s
  span=clamp(span,46,Math.min(W/extentX,H/extentZ))
  const depth=span*ratio,k=w/span,widthX=extentX*span,widthZ=extentZ*span
  const limX=(W-widthX)/2,limZ=(H-widthZ)/2
  center.x=clamp(center.x,-limX,limX)
  center.z=clamp(center.z,-limZ,limZ)
  const site=lane(center.z)
  const focus=clamp((48-Math.abs(center.z-site.z))/28,0,1)
  const elevation=altitude(center.x,center.z)+(bocage?focus*carriageway(site,center.x-site.bridge,0)*clamp((98-Math.abs(center.x-site.bridge))/4,0,1):0)
  function project(p){
    const x=p.x-center.x,z=p.z-center.z
    return {x:w/2+(x*c-z*s)*k,y:h/2+((x*s+z*c)*sin-(surface(p.x,p.z)-elevation)*cos)*k}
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
  return {project,ground,elevation,depth,span,k,widthX,widthZ}
}
