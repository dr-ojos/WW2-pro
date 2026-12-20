import {wear} from './patina.js'
import {lumber,oxide} from './farm.js'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {random,altitude,onBridge} from './world.js'
import {figure} from './infantry.js'
import mud from '../assets/mud.jpg'
import canvas from '../assets/dirt.jpg'

const cache=new Map()
function material(url){
  if(!cache.has(url)){
    const map=new T.TextureLoader().load(url)
    map.colorSpace=T.SRGBColorSpace
    cache.set(url,new T.MeshStandardMaterial({map,roughness:1}))
  }
  return cache.get(url)
}
const box=new T.BoxGeometry(),lump=new T.IcosahedronGeometry(.5,1),log=new T.CylinderGeometry(.42,.51,1,10),nail=new T.SphereGeometry(.5,6,5)
const bag=new RoundedBoxGeometry(1,1,1,2,.31)
const verts=bag.attributes.position
for(let i=0;i<verts.count;i++){
  const x=verts.getX(i),z=verts.getZ(i)
  verts.setY(i,verts.getY(i)*(1-.8*z*z-.53*x*x)+.026*Math.sin(x*31+z*7))
}
bag.computeVertexNormals()
const plain=new T.MeshStandardMaterial({roughness:.95}),burlap=material(canvas)
const soil=material(mud)
soil.bumpMap=wear;soil.bumpScale=.62
soil.onBeforeCompile=shader=>{
  shader.uniforms.soilGrain={value:wear}
  shader.vertexShader='varying vec3 earthP;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    earthP=(instanceMatrix*vec4(position,1.)).xyz;
  `)
  shader.fragmentShader='uniform sampler2D soilGrain; varying vec3 earthP;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
    vec2 field=earthP.xz+earthP.y*vec2(.35,.55);
    vec3 mudColor=texture2D(map,field*.155).rgb;
    vec3 gravel=texture2D(soilGrain,field*.124).rgb;
    float grass=smoothstep(.54,.67,gravel.r+.09*gravel.b);
    diffuseColor.rgb*=mix(mudColor*1.27,vec3(.23,.263,.098),grass*.64)*(.1+1.41*gravel.b);
  `)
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
    batches.get(key).items.push([matrix.matrix.clone(),new T.Color(c).multiplyScalar(.8+r()*.36)])
  }
  const plank=(...a)=>put(box,lumber,...a)
  // Uneven, continuous berm rising from the surrounding terrain.
  const bank=new T.PlaneGeometry(1,1,12,42)
  const pos=bank.attributes.position
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getY(i)
    const edge=Math.min(1,(.5-Math.abs(z))*13)
    const y=Math.max(0,1-Math.abs(x+.14)*1.73)*edge*(.81+r()*.28)
    pos.setXYZ(i,x+(r()-.5)*.09,y-.13,z+(r()-.5)*.027)
  }
  // Flip the winding of the heightfield to face upward.
  const ix=bank.index.array
  for(let j=0;j<ix.length;j+=3)[ix[j+1],ix[j+2]]=[ix[j+2],ix[j+1]]
  bank.computeVertexNormals()
  for(const side of [-1,1])put(bank,soil,0xc9b597,side*7.22,-.04,0,9,side===1?4.4:2.65,31,side*f===1?0:Math.PI)
  // Slatted floor between the banks.
  put(box,soil,0x604331,0,.08,0,9,.42,30)
  for(let j=-14;j<=14;j++){
    plank(0xf8d9ac,r()*.65,.33+r()*.11,j,4+r(),.31,.78+r()*.13,r()*.18-.09)
    for(const side of [-1,1])put(nail,oxide,0x8f8673,1.52*side,.58,j,.16,.09,.16)
  }
  for(const s of [-1,1]){
    for(let j=-14;j<=14;j+=2){
      const h=s>0?4.3:2.3
      put(lump,soil,0xad8b69,s*(6.5+r()),.41,j,5,h*.51+r(),5.1,r()*.42)
      for(let i=0;i<12;i++){
        const q=.38+r()*.83
        put(lump,soil,r()>.5?0xa59277:0xc59f78,s*(5+r()*3),h*.54+r()*.28,j+r()*2,q*1.45,q,q*1.3,r()*6)
      }
      for(let i=0;i<8;i++){
        const q=r()*1.12+.23
        put(lump,soil,0xd8b084,s*(8+r()*5),.18,j+r()*2,q*1.5,q,q*1.2,r()*6)
      }
      if(j%4===0){
        put(log,lumber,0xffe5c2,s*3.1,h*.27,j,.74,h*.86,.79,0,r()*.17-.085)
        for(const y of [.62,h*.53])put(nail,oxide,0xd7cab1,s*2.74,y,j,.23,.23,.23)
      }
    }
    for(let i=0;i<(s>0?4:2);i++)for(let j=-12;j<=12;j+=6){
      plank(0xffe4bf,s*3.68,.34+i*.71,j,.44,.68,6.05,0,0,(r()-.5)*.064)
    }
    for(let j=-13;j<=13;j++){
      put(log,lumber,0xc5b092,s*4.23,s>0?1.5:.73,j,.98,s>0?3.56:2.02,.98,0,.09*r())
    }
  }
  // Overlap the courses by half a sandbag and leave gaps in the top row.
  for(let j=0;j<4;j++)for(let i=0;i<17;i++){
    if(j===3&&i%5===0)continue
    const x=4.3+j*.13+r()*.14,z=-13.7+i*1.64+j%2*.82
    put(bag,burlap,0xfcecc8,x,2.94+j*.51+r()*.09,z,1.3,.71,1.79,r()*.26-.13,.05,r()*.16)
  }
  // Reinforced ammunition cases.
  for(const z of [-13,-10.9]){
    plank(0xc7bb7e,-1.97,1.1,z,1.8,1.2,1.99)
    for(let j=0;j<5;j++)plank(0xffdb9d,-1.97,1.73,z+(j-2)*.39,1.89,.11,.36)
    for(const dx of [-1,1])plank(0xf6ce9a,-1.97+dx*.65,1.87,z,.24,.15,1.99)
    for(const d of [-1,1])put(box,plain,0x393a2b,-1.97,1.1,z+d*.7,1.88,1.27,.15)
  }
  // Timber step and a ladder at the access end.
  for(const dz of [-1.4,1.4])plank(0xfde3b3,-3.1,1.5,11+dz,.32,4,.32,0,.41)
  for(let i=0;i<5;i++)plank(0xecce9c,-2.45-i*.28,.56+i*.65,11,.29,.26,3.13)
  for(const p of previous){
    if(p.face!==f||Math.abs(b.z-p.z)!==30||Math.abs(b.x-p.x)>12)continue
    const dx=(p.x-b.x)*f,z=(p.z-b.z)/2
    put(box,soil,0x76503b,dx/2,.18,z,Math.abs(dx)+7,.42,5)
    for(let i=0;i<Math.abs(dx);i++)plank(0xa27f59,Math.sign(dx)*i,.46,z,.85,.2,4.5)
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
          scene.remove(m);m.material.dispose();m.customDepthMaterial.dispose();casualties.delete(w)
        }
        continue
      }
      if(!casualties.has(w)){
        const m=figure(w.owner.team+2)
        m.userData.update(0,1,false,false)
        m.rotation.set(-1.48,w.owner.id*7,.08,'YXZ')
        m.position.set(w.x,(onBridge(w.x,w.z)?1.1:altitude(w.x,w.z))+.47,w.z)
        casualties.set(w,m);scene.add(m)
      }
      casualties.get(w).visible=w.owner.visible
    }
  }
}
