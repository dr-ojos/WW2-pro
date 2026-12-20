import * as T from 'three'
import {random,altitude,ruins} from './world.js'
import {wallDistance,nearRails} from './stalingrad-map.js'
import {block,masonryFinish} from './street-stone.js'
import {heapProfile,onFan,runout,spills,outlets,spread} from './street-collapse.js'

const clinker=[0x93452d,0xb45633,0x813923,0xaa6246,0x783921]
const rubble=[0x80614a,0xb9987a,0x9b8978,0xc6b7a0,0x615447,0xa99984,0x513b2f]
const joists=[0x4c3021,0x8c623f,0x322b26,0x61534a,0x382520]
const roofing=[0x645f58,0x57463c,0x504944,0x856242]

function fragments(f,stage,put,box,stone,chips){
  const r=random(f.seed+stage*89917),len=runout(f,stage)
  const nearby=ruins.filter(o=>Math.hypot(o.x-f.cx,o.z-f.cz)<f.kerb+32)
  const pick=a=>a[Math.floor(r()*a.length)]
  const tall=stage===2,byTrack=nearRails(f.cx,f.cz,58)||nearRails(f.x,f.z,47)
  function piece(d,u,y,w,h,depth,tint,roll,yaw,pitch,geo=stone,mat=chips){
    const {x,z}=onFan(f,d,u)
    if(byTrack&&nearRails(x,z,Math.max(5,w*.5)))return
    const clearance=f.kerb+f.r-2.8-d
    if(clearance<.23)return
    const small=nearby.some(o=>wallDistance(o,x,z)<1.8)
    const size=Math.min(1,2*clearance/Math.hypot(w,depth,h),small?.33:1)
    put(x,small?.09:y,z,w*size,h*size,depth*size,tint,pitch,yaw-f.angle,roll,geo,mat)
  }
  // Crushed masonry supports the leaning sections and broken roof sheets.
  // Keep the large shapes at the wall and form a second smaller bank at
  // the kerb. Individual fragments continue past it into the carriageway.
  for(let i=0;i<(tall?18:12);i++){
    const toe=i%3===1,d=toe?f.kerb-r()*2.4:1+r()*Math.min(f.kerb*.79,11)
    const u=(r()-.5)*f.half*1.37
    const h=heapProfile(f,d,u,stage)
    piece(d,u,h*.32,3.5+r()*4.2,Math.max(.72,h*1.59),3.7+r()*3.3,pick(rubble),r()*.48-.33,r()*6,r()*.42-.21)
  }
  // Broad avenues have long setbacks. Scatter broken slabs and beams
  // down them too, so the rubble still leads back to the missing storeys.
  for(let d=8;d<f.kerb-2;d+=2.8+r()*3.3){
    const u=(r()-.5)*f.half*(1+spread(f,d))
    for(let j=0;j<6;j++){
      const v=u+(r()-.5)*6,t=d+(r()-.5)*5
      piece(t,v,.28,2+r()*3.8,.61+r(),1.6+r()*2,pick(rubble),r()*.53-.24,r()*5,r()*.48-.22)
    }
    piece(d,u,.87,7+r()*6,.46,.67,pick(joists),.11,r()*2-.6,.15,box)
  }
  const count=Math.round((tall?102:71)+f.kerb*1.48)
  for(let i=0;i<count;i++){
    const k=r()
    const d=k<.27?r()**1.6*len:k<.78?f.kerb+(r()-.33)*Math.min(16,len-f.kerb+5):len*r()
    if(d<.15||d>len)continue
    const u=(r()-.5)*f.half*(1.46+d/len*.96)
    const h=heapProfile(f,d,u,stage)
    const size=.47+r()**1.43*(d>f.kerb?1.8:2.37)
    const tilt=r()-.5
    if(i%4===0){
      const s=.65+r()*.76
      piece(d,u,h*.58+.15,1.31*s,.54*s,.79*s,pick(clinker),tilt*.48,r()*6,r()-.5,block,masonryFinish)
    }else{
      piece(d,u,h*(.3+.51*r())+size*.115,size*1.52,size*(.38+r()*.63),size,i%3?pick(rubble):pick(clinker),tilt,r()*6,r()-.5)
    }
  }
  // Split joists, two or three still bonded courses, and a fallen sash.
  for(let j=0;j<(tall?11:7);j++){
    const d=j%2?f.kerb+r()*Math.min(6,f.r*.43):3+r()*(f.kerb-2)
    const u=(r()-.5)*f.half*1.37,h=heapProfile(f,d,u,stage)
    const l=4+r()*9
    piece(d,u,.22+h*.73,l,.31+r()*.41,.39+r()*.69,pick(joists),-.13+r()*.25,r()*3.14,r()*.35,box)
  }
  if(f.kerb>14){
    // Spalled plaster, boards and half-bricks between the heavier piles.
    // Vary the breadth from one breach to the next.
    const width=.73+r()*.86
    for(let i=0;i<f.kerb*2.1;i++){
      const d=5+r()*(len-5),u=(r()-.5)*f.half*(1.6+spread(f,d)*1.95)*width
      const h=heapProfile(f,d,u,stage)*.52
      const size=.45+1.36*r()**2
      if(i%11===0)piece(d,u,h+.23,4+r()*5,.3,.58,pick(joists),.05,r()*3,.2,box)
      else piece(d,u,h+.12,size*1.55,size*.67,size,i%3?pick(rubble):pick(clinker),r()-.5,r()*6,r()-.5)
    }
  }
  const base=Math.min(f.kerb*.64,6),yaw=r()*1.2-.6
  for(let j=0;j<3;j++)for(let i=0;i<6-j;i++){
    const u=(i+j*.48-2.55)*1.35
    const d=base+j*.38+u*Math.sin(yaw)
    piece(d,u*Math.cos(yaw),.45+heapProfile(f,d,u,stage)*.56+j*.47,.85,.58,1.36,pick(clinker),-.32,yaw,.04,block,masonryFinish)
  }
  const board=r()>.45
  const d=Math.max(2,f.kerb-3.3),theta=r()*2-.9
  const frame=(x,z,w,h,depth,color)=>{
    const v=d+x*Math.cos(theta)+z*Math.sin(theta),u=z*Math.cos(theta)-x*Math.sin(theta)
    piece(v,u,1.08-x*.18,w,h,depth,color,-.18,theta,0,box)
  }
  if(board){
    const roof=pick(roofing)
    for(let i=0;i<5;i++)frame(0,(i-2)*1.1,6.5-r()*.93,.21,1.08,roof)
    for(const z of [-2.58,0,2.58])frame(0,z,6.34,.38,.18,0x46372d)
  }else{
    for(const s of [-1,1]){
      frame(2.91*s,0,.38,.43,4.68,0x936744)
      frame(0,s*2.19,6.12,.42,.34,0x6b4936)
    }
    frame(-.48,0,.18,.35,4.16,0x937356)
    frame(0,0,5.7,.26,.23,0x67472e)
  }
}

export function streetFallout(scene,put,shadows,box,stone,chips){
  for(const f of spills){
    fragments(f,f.stage,put,box,stone,chips)
    const p=onFan(f,f.kerb,0)
    shadows.push([p.x,p.z,f.half*.94,null,.78],[f.x,f.z,f.half*1.19,null,.81])
  }
  // A new collapse uses the same footprint as a pre-existing one. Batch
  // by material per event. Only the first second needs matrix updates.
  const moving=new Set(),dummy=new T.Object3D()
  function fall(b,when){
    const groups=new Map()
    for(const f of outlets(b)){
      const r=random(f.seed+b.stage)
      fragments(f,b.stage,(x,y,z,w,h,d,col,rx,ry,rz,geo,mat)=>{
        const key=geo.id+':'+mat.id
        if(!groups.has(key))groups.set(key,{geo,mat,items:[]})
        const height=4+r()*Math.max(6,Math.min(b.eave,26)),time=Math.sqrt(height/33)
        groups.get(key).items.push({x,y:y+altitude(x,z),z,w,h,d,col,rx,ry,rz,height,
          ox:f.x+(x-f.x)*.09,oz:f.z+(z-f.z)*.09,spin:(r()-.5)*6,delay:r()*.24,time})
      },box,stone,chips)
    }
    for(const {geo,mat,items} of groups.values()){
      const mesh=new T.InstancedMesh(geo,mat,items.length)
      items.forEach((p,i)=>mesh.setColorAt(i,new T.Color(p.col)))
      mesh.castShadow=mesh.receiveShadow=true
      mesh.frustumCulled=false
      mesh.count=0
      scene.add(mesh)
      moving.add({mesh,items,when})
    }
  }
  function update(time){
    for(const group of moving){
      const {mesh,items,when}=group
      let settled=true
      mesh.count=items.length
      items.forEach((p,i)=>{
        const t=Math.min(1,Math.max(0,(time-when-p.delay)/p.time))
        if(t<1)settled=false
        const slide=1-(1-t)**1.52
        dummy.position.set(p.ox+(p.x-p.ox)*slide,p.y+p.height*(1-t*t),p.oz+(p.z-p.oz)*slide)
        dummy.rotation.set(p.rx+(1-t)*p.spin,p.ry,p.rz+(1-t)*p.spin*.36,'YXZ')
        dummy.scale.set(p.w,p.h,p.d);dummy.updateMatrix()
        mesh.setMatrixAt(i,dummy.matrix)
      })
      mesh.instanceMatrix.needsUpdate=true
      if(settled){mesh.computeBoundingSphere();mesh.frustumCulled=true;moving.delete(group)}
    }
  }
  return {fall,update}
}
