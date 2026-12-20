import {markUnit} from './silhouette.js'
import {suspension} from './suspension.js'
import {groundTracks} from './ground-contact.js'
import {metre} from './scale.js'
import {wheeled} from './operations.js'
import {squad} from './infantry.js'
import {vehicle,roll} from './armor.js'
import * as T from 'three'
import {surfaces} from './shot-contact.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {armor} from './terrain.js'
import {footing} from './world.js'
const charred=new T.MeshStandardMaterial({map:armor.map,color:0x5c4941,roughness:1,metalness:.19})
const solid=new T.MeshStandardMaterial({vertexColors:true,roughness:.81})
const painted=armor.clone();painted.vertexColors=true
// Break up the flat paint on exposed plates with weathering at two scales.
painted.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
    vec3 paint=texture2D(map,vMapUv).rgb;
    vec3 scratch=texture2D(map,vMapUv*3.).rgb;
    float stain=smoothstep(.055,.19,paint.g);
    vec3 tint=mix(vec3(.33,.29,.19),vec3(.71,.75,.62),stain);
    diffuseColor.rgb*=tint*(.59+scratch.g*2.7);
  `)
}
const cache=new Map()
function build(enemy,part){
  const key=enemy+part
  if(cache.has(key))return cache.get(key).clone()
  const geo=[[],[]]
  const tank=enemy?0xbbb7af:0xacb277,trim=enemy?0x716d65:0x60613e,black=0x252927
  function piece(g,c,x,y,z,rx=0,ry=0,rz=0,isMetal=false){
    const color=new T.Color(c)
    if(isMetal)color.multiplyScalar(2.3)
    g.rotateX(rx);g.rotateY(ry);g.rotateZ(rz);g.translate(x,y,z)
    const n=g.attributes.position.count,arr=new Float32Array(n*3)
    for(let j=0;j<n;j++)color.toArray(arr,j*3)
    g.setAttribute('color',new T.BufferAttribute(arr,3));geo[+isMetal].push(g)
  }
  const box=(c,x,y,z,w,h,d,rx=0,ry=0,rz=0,metal=false)=>piece(new T.BoxGeometry(w,h,d),c,x,y,z,rx,ry,rz,metal)
  const cyl=(c,x,y,z,r,h,rx=0,rz=0,r2=r,n=12,metal=false)=>piece(new T.CylinderGeometry(r,r2,h,n),c,x,y,z,rx,0,rz,metal)

  const half=Math.PI/2
  if(part==='hull'){
    box(trim,0,2.45,0,18,3.4,9)
    box(tank,-.85,4.46,0,16.5,2.2,9.4,0,0,0,true)
    box(tank,7.75,4.12,0,3.9,1.35,9.5,0,0,-.68,true)
    for(const s of [-1,1]){
      box(black,0,2.2,4.78*s,17,3.8,2.4)
      for(const x of [-8.3,8.3]){
        cyl(black,x,2.16,4.78*s,1.88,2.42,half)
        cyl(trim,x,2.16,6*s,1.59,.34,half)
      }
      for(let j=-4;j<=4;j++)cyl(0x847f65,j*2,4.45,s*5.67,.13,.1)
      box(0x393c28,1.7,5.61,s*3.75,6.9,.15,.28)
      for(const x of [-1.45,4.87])box(black,x,5.83,s*3.75,.34,.48,.66)
      box(0xb0a68a,-3.42,5.79,s*4.29,.8,.67,.44)
      box(trim,0,4.16,4.85*s,20,.47,2.8)
      for(let i=-3;i<=3;i++){
        cyl(black,i*2.67,2,6*s,1.39,.42,half)
        cyl(trim,i*2.67,2,6.25*s,1.14,.24,half)
        cyl(tank,i*2.67,2,6.4*s,.47,.23,half)
      }
      for(let j=-9;j<=9;j++){
        box(0x414039,j,.28,4.87*s,.82,.5,2.67)
        box(0x514b41,j,3.82,4.87*s,.85,.32,2.67)
      }
      cyl(0xf9dda1,8.55,5.04,s*3.75,.46,.5,0,half)
      box(0x514837,-6.5,5.89,s*3.69,3.5,1.1,1.7)
      box(0x94816a,-6.5,6.52,s*3.69,3.56,.19,1.72)
      for(const x of [-7.42,-5.7])box(black,x,6.08,3.69*s,.21,1.2,1.8)
    }
    for(let j=-8;j<=-4;j+=.55)box(black,j,5.6,0,.31,.22,4.8)
    box(0x2d3229,-9.17,4.5,0,1,1.65,5.2)
  }else if(part==='turret'){
    cyl(black,0,5.68,0,4.06,.37)
    if(enemy)box(tank,0,7.22,0,9.7,3.15,7.78,0,0,0,true)
    else cyl(tank,0,7.12,0,3.97,3.26,0,0,4.85,10,true)
    box(trim,-4.17,7.21,0,2.77,2.65,6.6)
    cyl(trim,-1.26,8.88,-1.45,1.76,.74)
    cyl(tank,-1.26,9.37,-1.45,1.49,.3)
    box(black,-.52,9.64,-1.48,.37,.3,1)
    cyl(trim,.5,8.87,2,1.16,.31)
    cyl(black,-3.7,12,2.94,.07,7.65)
    cyl(trim,4.37,7.13,0,1.57,3.18,half)
    for(let j=0;j<10;j++){
      const t=j*Math.PI/5
      cyl(0x343626,-1.26+Math.cos(t)*1.34,9.57,-1.45+Math.sin(t)*1.34,.11,.15)
    }
    box(black,1.19,9.11,1.91,.36,.5,1.1)
    box(0x53533d,-3.98,9.02,0,1.65,1.02,5.3)
    for(const z of [-1.9,1.9])box(black,-3.98,9.57,z,1.71,.18,.2)
    for(let i=0;i<3;i++)cyl(trim,5.67+i*.48,7.24,0,.74,.26,0,half)
    for(const side of [-1,1])for(let i=0;i<3;i++)cyl(0x494835,-2.76+i*.59,7.8,side*3.98,.25,1.55,side*.44,-.36)
    for(const s of [-1,1])box(enemy?0xbc5d3c:0xe4dabc,0,7.14,4.37*s,1.36,1.5,.15)
  }else if(part==='tube'){
    cyl(trim,10.2,7.24,0,.48,11.4,0,half,.63)
    cyl(black,16.11,7.24,0,.62,1.43,0,half)
    cyl(0x111412,16.88,7.24,0,.4,.13,0,half)
    cyl(0x30362c,10,7.24,0,.62,.28,0,half)
  }
  const group=new T.Group()
  geo.forEach((arr,i)=>{
    if(!arr.length)return
    const mesh=new T.Mesh(mergeGeometries(arr),i?painted:solid)
    mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh)
  })
  cache.set(key,group)
  return group.clone()
}
export function model(scene,u){
  const root=new T.Group()
  scene.add(root)
  const wheels=wheeled.includes(u.kind)
  let march,tracks,loads,ride,tube
  if(u.tank){
    surfaces.set(u,root)
    const proxy=new T.Group()
    proxy.scale.setScalar(metre/4.15)
    if(!wheels){
      tube=build(u.team,'tube')
      proxy.add(build(u.team,'hull'),build(u.team,'turret').add(tube))
      proxy.children[0].rotation.y=-Math.PI/2
    }
    root.add(vehicle(u.kind,u.id),proxy)
    tracks=groundTracks(root,!wheels)
    if(!wheels)ride=suspension(u,root.children[0])
    if(u.truck)loads=root.children[0].children[0].children.filter(o=>o.name.startsWith('cargo-'))
  }else march=squad(root,u)
  markUnit(root,u)
  return (time,k,near=true,alpha=1)=>{
    root.visible=(u.tank||near)&&u.visible&&(u.hp>0||u.tank)
    if(!root.visible)return
    root.position.set(u.x,footing(u.x,u.z),u.z)
    if(u.tank){
      const [full,proxy]=root.children
      full.visible=k>=1.12||wheels
      proxy.visible=!full.visible
      if(wheels){
        roll(full,u.kind,u.travel||0)
        loads?.forEach((row,i)=>row.visible=u.cargo*3>i*u.payload)
      }
      full.rotation.y=Math.PI/2-(u.kind==='stug'&&u.target?u.aim:u.yaw)
      const slide=ride?.(root,u.hp?alpha:1,near,time)
      if(proxy.visible){
        proxy.rotation.copy(full.rotation)
        proxy.children[1].rotation.y=-full.rotation.y-u.aim
        tube.position.x=-slide*metre/proxy.scale.x
      }
      if(!wheels)full.children[1].rotation.y=Math.PI/2-full.rotation.y-u.aim
      if(!u.hp){
        if(!root.userData.burned){
          root.userData.burned=true
          full.userData.dismiss()
          root.traverse(o=>{if(o.name==='tactical-number')o.visible=false;else if(o.isMesh&&o.name!=='track-shadow')o.material=charred})
        }
        full.children[1].rotation.x=.23;root.position.y-=.86
      }
      tracks?.()
      if(u.hp&&full.visible&&near)full.userData.crew(time,u,k)
    }else march(time,k,alpha)
  }
}
