import * as T from 'three'
import {front} from './theaters.js'

// The same workshop palette is illuminated differently on dark soil, snow
// and sand. Preserve the stored colours and the separate model preview.
const climates={
  stalingrado:{height:33,direct:3.1,fill:1.22,sky:0xcad9ed,bounce:0xa99383,softness:.32},
  normandia:{height:34,direct:3.26,fill:1.21,sky:0xc5d3df,bounce:0x9e9380,softness:.38},
  ardenas:  {height:28,direct:2.36,fill:1.01,sky:0xc1d4ff,bounce:0xc9d4ef,softness:.13},
  este:     {height:32,direct:3.47,fill:1.16,sky:0xbdd4f7,bounce:0xb29b80,softness:.13},
  africa:   {height:49,direct:1.86,fill:1.04,sky:0xc5dcff,bounce:0xe7bc8c,softness:.095}
}

export const sunBearing=new T.Vector3(-.4,0,-.917).normalize()

export const sunSlope=Math.tan(T.MathUtils.degToRad(climates[front.id].height))

export const daylightTime={value:0}

export function daylight(scene){
  const profile=climates[front.id]
  const sun=new T.DirectionalLight()
  const sky=new T.HemisphereLight(profile.sky,profile.bounce)
  scene.add(sky,sun,sun.target)
  sun.castShadow=true
  const shadow=sun.shadow,cam=shadow.camera
  shadow.mapSize.set(2048,2048)
  cam.near=1;cam.far=5000
  // A low sun from screen upper left separates each cast shadow from its
  // owner. Snap in the two axes of the light, independent of camera motion.
  const direction=sunBearing.clone().setY(sunSlope).normalize()
  const right=new T.Vector3().crossVectors(cam.up,direction).normalize()
  const up=new T.Vector3().crossVectors(direction,right)
  const overcast=new T.Color(0xd9e5f5)
  function apply(art){
    sun.color.set(art.light).lerp(overcast,front.id==='normandia'?.31:0)
    // Roll off bright workshop presets before the snow and roads clip.
    const power=art.power*profile.direct
    sun.intensity=power-.68*Math.max(0,power-8)
    sky.intensity=art.ambient*profile.fill
  }
  function update(center,layout,time=0){
    daylightTime.value=time
    // Half diagonal covers the ground rectangle at any aspect ratio.
    // Leave space for sloping ground and elevated receivers at the edges.
    const radius=.5*Math.hypot(layout.span,layout.depth)+42
    const texel=2*radius/shadow.mapSize.x
    const target=sun.target.position
    target.set(center.x,layout.elevation,center.z)
    for(const axis of [right,up]){
      const distance=target.dot(axis)
      target.addScaledVector(axis,Math.round(distance/texel)*texel-distance)
    }
    sun.position.copy(target).addScaledVector(direction,2500)
    shadow.radius=T.MathUtils.clamp(profile.softness/texel,.85,4)
    if(cam.right===radius)return
    shadow.bias=-Math.min(.32,texel*.34)/(cam.far-cam.near)
    shadow.normalBias=Math.min(.29,texel*.55)
    Object.assign(cam,{left:-radius,right:radius,top:radius,bottom:-radius})
    cam.updateProjectionMatrix()
  }
  return {sun,apply,update}
}
