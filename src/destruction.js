import * as T from 'three'
import {altitude,clamp,onBridge,random,river} from './world.js'

// Fragment density for smoke, embers and impact marks. The same texture is reused
// for every puff, with a different rotation and an independent ballistic path.
function noiseMap(crater){
  const n=192,bytes=new Uint8Array(n*n*4),r=random(925)
  const maps=[4,9,18,39,89,165].map(m=>({m,data:Array.from({length:m*m},r)}))
  function cloud(x,y){
    let sum=0
    for(const [i,{m,data}] of maps.entries()){
      const X=x*(m-1),Y=y*(m-1),a=Math.floor(X),b=Math.floor(Y)
      const f=X-a,h=Y-b
      const s=f*f*(3-2*f),t=h*h*(3-2*h),k=a+b*m
      sum+=((data[k]*(1-s)+data[k+1]*s)*(1-t)+(data[k+m]*(1-s)+data[k+m+1]*s)*t-.5)*Math.pow(.66,i)
    }
    return sum
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=(y*n+x)*4,u=x/n,v=y/n,c=cloud(u,v),d=Math.hypot(u-.5,v-.5)*2
    const rim=Math.exp(-Math.pow((d+c*.2-.56)*7,2))
    const value=crater?.022+rim*(.105+.125*c)+.04*c:.57+.42*c+.22*(1-v)
    for(let j=0;j<3;j++)bytes[i+j]=255*clamp(value*(crater?[1,.69,.4][j]:1),0,1)
    bytes[i+3]=255*clamp((1-d)*1.35+c*.71,0,1)*clamp((1-d)*6,0,1)
  }
  const tex=new T.DataTexture(bytes,n,n)
  tex.minFilter=T.LinearMipMapLinearFilter;tex.magFilter=T.LinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true
  return tex
}

export function destruction(scene,landscape){
  const smoke=noiseMap(false),char=noiseMap(true)
  const events=[],seen=new WeakSet(),scars=[]
  const bit=new T.InstancedMesh(new T.DodecahedronGeometry(.5),new T.MeshStandardMaterial({roughness:.94}),1400)
  const spark=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({color:0xffbd49}),940)
  const matrix=new T.Object3D(),color=new T.Color()
  const cloud=[],flames=[]
  for(const m of [bit,spark]){m.frustumCulled=false;m.count=0;scene.add(m)}
  bit.castShadow=true
  const light=new T.PointLight(0xff9835,0,85,1.56)
  scene.add(light)
  const decal=new T.MeshBasicMaterial({opacity:.78,map:char,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2})
  function mark(x,z,r){
    const g=new T.PlaneGeometry(2*r,2*r,12,12).rotateX(-Math.PI/2).rotateY(x*z)
    const p=g.attributes.position
    for(let i=0;i<p.count;i++){
      const xx=x+p.getX(i),zz=z+p.getZ(i)
      p.setY(i,onBridge(xx,zz)?1.17:altitude(xx,zz)+.21)
    }
    const m=new T.Mesh(g,decal)
    m.position.set(x,0,z);m.renderOrder=1;scene.add(m);scars.push(m)
    if(scars.length>140){const old=scars.shift();scene.remove(old);old.geometry.dispose()}
  }
  function spawn(e,time){
    const {x,z,type}=e
    const water=!onBridge(x,z)&&Math.abs(x-river(z))<42
    const force=type==='wreck'?81:type==='shell'?104:type==='blast'?27:0
    const y=onBridge(x,z)?1.2:altitude(x,z)
    const when=time-(e.total-e.life)
    const burning=type==='wreck',small=type==='dust'
    const seed=Math.floor((x*431+z*13+time*509))
    if(force&&!water){
      const event={x,z,force,when}
      landscape.grove.impact(event)
      const hit=landscape.village.impact(event)
      if(hit)events.push({x:hit.x,y:hit.root.position.y,z:hit.z,when,seed:seed+937,life:13,burning:true,collapse:true,size:1.4})
      mark(x,z,force*.126+3)
    }
    events.push({x,y:y+(burning?6:1.2),z,when,seed,water,burning,small,life:small?1.6:burning?17:water?2.4:type==='shell'?6:3,size:small?.28:type==='blast'?.6:1})
  }
  let clouds=0,fires=0
  function puff(pool,x,y,z,w,h,opacity,tint,rot){
    if(opacity<.015)return
    const fire=pool===flames,i=fire?fires++:clouds++
    let o=pool[i]
    if(!o){
      o=new T.Sprite(new T.SpriteMaterial({map:smoke,depthWrite:false,transparent:true,
        blending:fire?T.AdditiveBlending:T.NormalBlending}))
      o.renderOrder=fire?4:3;pool.push(o);scene.add(o)
    }
    o.visible=true;o.position.set(x,y,z);o.scale.set(w,h,1)
    o.material.color.set(tint);o.material.rotation=rot;o.material.opacity=opacity
  }
  function fragment(mesh,x,y,z,w,h,d,rx,ry,rz,col){
    if(mesh.count>=mesh.instanceMatrix.count)return
    matrix.position.set(x,y,z);matrix.scale.set(w,h,d);matrix.rotation.set(rx,ry,rz);matrix.updateMatrix()
    if(col)mesh.setColorAt(mesh.count,color.set(col))
    mesh.setMatrixAt(mesh.count++,matrix.matrix)
  }
  function render(e,t){
    const {x,y,z,size:s,water,burning,small,collapse}=e
    const r=random(e.seed)
    const end=Math.min(1,(e.life-t)/1.3)
    if(small){
      puff(cloud,x+t*2,y+t*2,z,6+t*7,4+t*5,.45*end,0xbda071,e.seed+t)
      return
    }
    const peak=burning?1.3:.78
    if(t<peak&&!water){
      const l=1-t/peak,R=s*(11+Math.sqrt(t)*30)
      puff(flames,x,y+5+t*13,z,R,R,l*1.4,0xff881a,1+t)
      puff(flames,x,y+6+t*13,z,R*.64,R*.75,l*1.6,0xffd26b,.8-t)
      if(l*2200>light.intensity){light.position.set(x,y+10,z);light.intensity=l*2200}
    }
    if(t<2.8){
      const count=collapse?86:water?18:34
      for(let j=0;j<count;j++){
        const a=r()*6.28,v=(8+r()*24)*s,vy=(12+r()*32)*s,len=r()+.3
        const dx=Math.sin(a)*v,dz=Math.cos(a)*v
        const height=t*(vy-25*t)
        if(height<0)continue
        const px=x+dx*t,py=y+height,pz=z+dz*t
        if(j%3===0&&!water)fragment(spark,px,py,pz,.13,1.65,.15,t*9,a,a)
        else fragment(bit,px,py,pz,len*1.45,len,len*(collapse?4:1.3),t*6,a+t*4,t*11,water?0xc7e2dd:j%2?0x544030:0x272120)
      }
    }
    for(let j=0;j<(burning?26:15);j++){
      const angle=r()*6.28,spread=r(),phase=r(),wind=r()
      const age=burning?(t+phase*4)%4:t*.86+phase*.14
      if(age>t+.18||age>4)continue
      const rad=s*(3+spread*12)*(burning?1:1-Math.exp(-age*3))
      const yy=water?28*Math.sin(Math.min(Math.PI,age*1.8)):age*(burning?16:7+wind*7)
      const width=(10+age*10)*s*(.68+spread*.6)
      puff(cloud,x+Math.cos(angle)*rad+age*age*1.58,y+yy,z+rad*Math.sin(angle),width,width*(water?1.7:1),
        (.7-age*.16)*end,water?0xd3eeeb:burning?(j%2?0x292828:0x53504b):(j%2?0x8e8070:0x695849),angle+age*.37)
    }
    if(burning)for(let j=0;j<13;j++){
      const a=r()*6.28,v=(t*1.45+r())%1,R=s*(2+r()*7),h=(1-v)*15
      puff(flames,x+Math.sin(a)*R+v*4,y+v*17,z+Math.cos(a)*R,h,h*1.65,(1-v)*end*1.15,v<.24?0xffcd59:0xff6415,v*.7-.4)
    }
  }
  return (game,center,span,depth)=>{
    for(const e of game.effects)if(!seen.has(e)&&['dust','blast','wreck','shell'].includes(e.type)){
      seen.add(e);spawn(e,game.time)
    }
    clouds=fires=bit.count=spark.count=light.intensity=0
    for(let i=events.length-1;i>=0;i--){
      const e=events[i],t=game.time-e.when
      if(t>e.life){events.splice(i,1);continue}
      if(Math.abs(e.x-center.x)<span/2+100&&Math.abs(e.z-center.z)<depth/2+100)render(e,t)
    }
    for(let j=clouds;j<cloud.length;j++)cloud[j].visible=false
    for(let j=fires;j<flames.length;j++)flames[j].visible=false
    for(const m of [bit,spark]){
      m.instanceMatrix.needsUpdate=true
      if(m.instanceColor)m.instanceColor.needsUpdate=true
    }
  }
}
