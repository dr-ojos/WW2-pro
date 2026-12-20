import {trenchWood} from './trench-wood.js'
import {wear} from './patina.js'
import {lumber,oxide} from './farm.js'
import * as T from 'three'
import {sandbags} from './sandbags.js'
import {random,altitude,footing} from './world.js'
import {figure} from './infantry.js'
import {soldierScale} from './posture.js'
import mud from '../assets/mud.jpg'

const plain=new T.MeshStandardMaterial({roughness:.95})
const box=new T.BoxGeometry(),nail=new T.SphereGeometry(.5,6,5)
const soil=new T.MeshStandardMaterial({map:new T.TextureLoader().load(mud),roughness:1})
soil.map.colorSpace=T.SRGBColorSpace
soil.map.wrapS=soil.map.wrapT=T.RepeatWrapping
soil.map.anisotropy=4
soil.vertexColors=true
soil.bumpMap=wear;soil.bumpScale=2.1
soil.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
    vec3 dirt=texture2D(map,vMapUv).rgb;
    vec3 grain=texture2D(bumpMap,vBumpMapUv).rgb;
    float damp=smoothstep(.35,.62,texture2D(bumpMap,vMapUv*.49).r+.34*(grain.g-.5));
    vec3 clay=mix(vec3(.75,.59,.47),vec3(.17,.138,.127),damp);
    diffuseColor.rgb*=dirt*clay*(.24+1.46*grain.b);
  `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=mix(.99,.78,damp);
  `)
}
// A single cut through the slope, from the rear spoil heap across the
// duckboards to the firing parapet. Each side has its own slips and gullies.
function banks(b,originY){
  const r=random(Math.round(b.x*317+b.z*59)),rows=80,steps=22
  const mesh=new T.PlaneGeometry(1,1,steps*2+2,rows).rotateX(-Math.PI/2)
  const pos=mesh.attributes.position,colors=[],stride=steps*2+3
  // World coordinates keep the mud continuous across adjoining bays.
  const point=(i,x,z,h,tint)=>{
    const y=altitude(b.x+x,b.z+z)+h
    pos.setXYZ(i,x,y-originY,z)
    mesh.attributes.uv.setXY(i,(b.x+x+.18*y)*.085,(b.z+z+.24*y)*.085)
    colors[3*i]=tint;colors[3*i+1]=tint*.94;colors[3*i+2]=tint*.86
  }
  for(let j=0;j<=rows;j++){
    const z=31*(j/rows-.5),mid=j*stride+steps+1
    const end=T.MathUtils.smoothstep(15.5-Math.abs(z),0,2.3)
    point(mid,0,z,.15*end-.05,.31)
    for(const side of [-1,1])point(mid+side,side*3.56,z,.17*end-.06,.39)
  }
  for(const side of [-1,1]){
    const front=side===b.face,phase=r()*30
    // Local slides break up the crest and leave tongues of soil at its foot.
    const slides=Array.from({length:37},()=>({
      z:r()*31-15.5,u:r(),width:.13+r()*.38,length:.42+r()*2.07,
      height:(r()-.43)*1.2,skew:r()*5-2.5
    }))
    for(let j=0;j<=rows;j++){
      const z=31*(j/rows-.5),t=z+phase
      const slip=Math.sin(t*.89)+.62*Math.sin(t*1.81)+.46*Math.sin(t*3.62)
      const crest=5.58+.39*Math.sin(t*.45)+.18*slip
      const width=(front?7.6:6.2)+1.23*Math.sin(t*.52)+.75*slip+r()*.78
      const height=(front?2.34:1.32)*(.94+.084*slip+.081*Math.sin(t*.53))
      for(let k=1;k<=steps;k++){
        const u=(k+(r()-.5)*.58-5)/(steps-5)
        const dx=u<0?T.MathUtils.lerp(4,crest,1+u):crest+u*width
        const dz=z+(r()-.5)*.31
        const lip=T.MathUtils.smoothstep(15.5-Math.abs(dz),0,1.8+Math.max(0,u)*2.6)
        let slide=0
        for(const patch of slides){
          const d=u-patch.u
          const distanceSq=(d/patch.width)**2+((dz-patch.z+d*patch.skew)/patch.length)**2
          if(distanceSq<1)slide+=patch.height*(1-distanceSq)
        }
        const profile=u<0?1-.75*u*u:Math.pow(Math.max(0,1-u),1.65)
        const broken=slide+(r()-.5)*.53
        const h=(height*profile+broken+.13)*lip-.14-1.14*Math.max(0,u)**7
        const tint=.78+.095*slip+.59*(r()-.5)+broken*.59
        point(j*stride+steps+1+side*(k+1),side*dx,dz,h,Math.max(.28,tint))
      }
    }
  }
  mesh.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  mesh.computeVertexNormals()
  const bank=new T.Mesh(mesh,soil)
  bank.castShadow=bank.receiveShadow=true
  return bank
}
const matrix=new T.Object3D()
function earthwork(b,previous){
  const r=random(Math.round(b.x*223+b.z*11)),group=new T.Group()
  group.position.set(b.x,altitude(b.x,b.z),b.z)
  const batches=new Map(),f=b.face
  function put(geo,mat,c,x,y,z,w,h,d,ry=0,rz=0,rx=0){
    const key=geo.id+'-'+mat.id
    if(!batches.has(key))batches.set(key,{geo,mat,items:[]})
    matrix.position.set(x*f,y*.74+altitude(b.x+x*f,b.z+z)-group.position.y,z);matrix.rotation.set(rx,ry*f,rz*f,'YXZ')
    matrix.scale.set(w,h*.74,d);matrix.updateMatrix()
    // The ammunition cases sit in the shade of the retaining wall.
    const exposure=mat===lumber ? .53+.39*T.MathUtils.smoothstep(y,0,3.2) : 1
    const color=new T.Color(c).multiplyScalar(exposure*(.76+r()*.44))
    batches.get(key).items.push([matrix.matrix.clone(),color])
  }
  const plank=(...a)=>put(box,lumber,...a)
  group.add(banks(b,group.position.y))
  trenchWood(group,b,previous,(x,y,z,d)=>put(nail,oxide,0xa38464,x*f,y/.74,z,d,d*.84,d))
  group.add(sandbags(b,group.position.y))
  // Reinforced ammunition cases.
  for(const z of [-13,-10.9]){
    plank(0xc7bb7e,-1.97,1.1,z,1.8,1.2,1.99)
    for(let j=0;j<5;j++)plank(0xffdb9d,-1.97,1.73,z+(j-2)*.39,1.89,.11,.36)
    for(const dx of [-1,1])plank(0xf6ce9a,-1.97+dx*.65,1.87,z,.24,.15,1.99)
    for(const d of [-1,1])put(box,plain,0x393a2b,-1.97,1.1,z+d*.7,1.88,1.27,.15)
  }
  for(const {geo,mat,items} of batches.values()){
    const mesh=new T.InstancedMesh(geo,mat,items.length)
    items.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)})
    mesh.castShadow=mesh.receiveShadow=true
    group.add(mesh)
  }
  return group
}
export function positions(scene,game){
  let count=0
  const casualties=new Map()
  return ()=>{
    while(count<game.bays.length){
      scene.add(earthwork(game.bays[count],game.bays.slice(0,count)))
      count++
    }
    for(const w of game.wounded){
      if(w.done){
        if(casualties.has(w)){
          const m=casualties.get(w)
          scene.remove(m);m.userData.dispose();casualties.delete(w)
        }
        continue
      }
      if(!casualties.has(w)){
        const m=figure(w.owner.team+(w.person.slot?2:0))
        m.scale.setScalar(soldierScale(w.person))
        m.rotation.y=m.userData.pose.update(game.time,{...w.person,prone:true,motion:'prone',moving:false,
          downAt:-Infinity,aiming:false,reacting:false,corner:0,fired:-Infinity})
        m.position.set(w.x,footing(w.x,w.z),w.z)
        casualties.set(w,m);scene.add(m)
      }
      casualties.get(w).visible=w.owner.visible
    }
  }
}
