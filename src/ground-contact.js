import * as T from 'three'
import {metre} from './scale.js'
import {hullRotation} from './exhaust.js'
import {onBridge,altitude,deckHeight,lane} from './world.js'

const footprints={bunker:[12.5,9],hospital:[11,7.5],barracks:[11,7.5],depot:[11,9],workshop:[16,10]}
const contact=new T.ShaderMaterial({
  transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
  vertexShader:`varying vec2 edge;
    void main(){
      edge=uv;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader:`varying vec2 edge;
    void main(){
      float d=max(abs(edge.x),abs(edge.y));
      gl_FragColor=vec4(.04,.028,.016,.62*(1.-smoothstep(.86,1.39,d)));
    }`
})

// Stay flush with the terrain triangles while the structure rises into place.
export function postContact(scene,site){
  const half=footprints[site.kind]
  if(!half)return
  const {x,z}=site
  const g=new T.PlaneGeometry(60,60,10,10).rotateX(-Math.PI/2)
  const {position,uv}=g.attributes
  const shadow=new T.Mesh(g,contact)
  shadow.position.set(6*Math.round(x/6),0,6*Math.round(z/6))
  for(let i=0;i<position.count;i++){
    position.setY(i,altitude(shadow.position.x+position.getX(i),shadow.position.z+position.getZ(i))+.014)
  }
  scene.add(shadow)
  let last
  return angle=>{
    shadow.visible=site.hp>0
    if(last===angle)return
    last=angle
    const c=Math.cos(angle),s=Math.sin(angle)
    for(let i=0;i<position.count;i++){
      const dx=position.getX(i)+shadow.position.x-x,dz=position.getZ(i)+shadow.position.z-z
      uv.setXY(i,(dx*c-dz*s)/half[0],(dx*s+dz*c-(site.kind==='depot'?2:0))/half[1])
    }
    uv.needsUpdate=true
  }
}

// Drape the footprint over the same 6-unit triangles as terrain.js.
// Keep the decal separate from the turret, wreck material and distance LOD.
export function groundTracks(root,sprung=false){
  const full=root.children[0],shadow=full.getObjectByName('track-shadow')
  const plane=shadow.geometry
  plane.computeBoundingBox()
  const {min,max}=plane.boundingBox
  const g=new T.PlaneGeometry(36,36,6,6).rotateX(-Math.PI/2)
  shadow.geometry=g
  root.add(shadow)
  const {position,uv}=g.attributes
  let lastX,lastZ,lastAngle,lastY
  return ()=>{
    const {x,y,z}=root.position,angle=full.rotation.y
    if(lastX===x&&lastZ===z&&lastAngle===angle&&lastY===y)return
    lastX=x;lastZ=z;lastAngle=angle;lastY=y
    const c=Math.cos(angle),s=Math.sin(angle),bridge=onBridge(x,z)?lane(z):null
    if(!sprung)hullRotation(full.rotation,x,z,angle)
    const ox=6*Math.round(x/6)-x,oz=6*Math.round(z/6)-z
    for(let i=0;i<position.count;i++){
      const dx=ox+6*(i%7-3),dz=oz+6*(Math.floor(i/7)-3)
      const ground=bridge?deckHeight(bridge,x+dx,z+dz):altitude(x+dx,z+dz)
      position.setXYZ(i,dx,ground+.014-y,dz)
      const right=(dx*c-dz*s)/metre,forward=(dx*s+dz*c)/metre
      uv.setXY(i,(right-min.x)/(max.x-min.x),(max.z-forward)/(max.z-min.z))
    }
    position.needsUpdate=uv.needsUpdate=true
    g.computeBoundingSphere()
  }
}
