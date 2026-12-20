import {wallDistance} from './stalingrad-map.js'
import {desert,winter} from './theaters.js'
import {deepenShade} from './shade.js'
import {sway} from './wind.js'
import {shore} from './stalingrad-map.js'
import * as T from 'three'
import {bocage,cover,W,H,bend,random,sites,river,altitude,road,houses} from './world.js'

// Keep a dark foot on each spray and a fine edge on the wider blades.
// Subpixel stems keep their tip colour when the camera pulls back.
function bladeFinish(s){
  deepenShade(s,.77,true)
  s.vertexShader='varying vec2 blade;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    int corner=gl_VertexID%3;
    blade=vec2(corner==0?-1.:corner==1?1.:0.,position.y);
  `)
  s.fragmentShader='varying vec2 blade;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float width=fwidth(blade.x);
    float edge=smoothstep(.52,.94,abs(blade.x))*(1.-smoothstep(.45,1.35,width));
    diffuseColor.rgb*=mix(.39,1.04,smoothstep(.0,.83,blade.y))*(1.-.78*edge);
  `)
}

// Bent blades, with darker bases and pale seed heads. Shared across blocks
// so that only visible sections of the verge need to be drawn.
export function verges(scene,bays,plants){
  const r=random(9911),blade=random(420),vertices=[],colors=[],anchors=[]
  for(let j=0;j<62;j++){
    const a=r()*6.28,d=Math.sqrt(r())*2.3,x=Math.sin(a)*d,z=Math.cos(a)*d
    const h=(2.5-d*.61)*(.32+r()*.73),w=.027+r()*.069
    const angle=blade()*Math.PI,wx=w*Math.cos(angle),wz=w*Math.sin(angle)
    const lean=.21+blade()*.91,shade=.54+blade()*.68
    vertices.push(x-wx,0,z-wz, x+wx,0,z+wz, x+lean+x*.27,h,z+.24*z)
    colors.push(.13,.14,.09, .19,.18,.11, 1.04*shade,shade,.73*shade)
    if(j%5===0){
      // Broken stalks with a heavy, drooping seed head.
      const tx=x+lean+x*.27,tz=z+.24*z
      vertices.push(tx-wx,h-.12,tz-wz, tx+wx,h-.12,tz+wz, tx+.19,h+.09,tz+.07)
      colors.push(.67,.48,.28, .74,.56,.35, .99,.88,.57)
    }
    while(anchors.length<vertices.length)anchors.push(x,h,z)
  }
  const tuft=new T.BufferGeometry()
  tuft.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  tuft.setAttribute('bladeAnchor',new T.Float32BufferAttribute(anchors,3))
  tuft.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  tuft.computeVertexNormals()
  const mat=new T.MeshLambertMaterial({color:winter?0x9c9787:desert?0xecab69:0xc6c6ac,vertexColors:true,side:T.DoubleSide})
  mat.onBeforeCompile=bladeFinish
  const twigs=mat.clone()
  twigs.onBeforeCompile=s=>deepenShade(s,.71)
  const model=new T.Object3D(),color=new T.Color(),blocks=new T.Group()
  const damage=random(519)
  const palette=[0xb29a68,0x838452,0x736940,0x686c3d,0xd4ba85,0x958157]
  for(const site of sites)for(let i=-1800;i<1800;i+=180){
    const m=new T.InstancedMesh(tuft,mat,480)
    m.count=0;m.castShadow=m.receiveShadow=true
    for(let j=0;j<(desert?10:72);j++){
      const x=i+r()*180,z=site.z+bend(x,site)+(r()<.5?-1:1)*(j<40?12+r()*8:21+r()*96)
      if(x>=shore(z)-10)continue
      if(road(x,z)||houses.some(b=>wallDistance(b,x,z)<2))continue
      const tint=palette[Math.floor(r()*palette.length)]
      const height=damage()<.42 ? .18+damage()*.38 : .65+damage()*.47
      for(let k=0;k<6;k++){
        const px=x+r()*8,pz=z+r()*4-2,h=.34+r()*1.06
        color.set(tint).multiplyScalar(.6+damage()*.76)
        const angle=r()*6.28
        if(bocage&&bocage.edge(px,pz)<.5)continue
        model.position.set(px,altitude(px,pz)-.05,pz)
        model.scale.set(h,h*height,h);model.rotation.y=angle;model.updateMatrix()
        m.setMatrixAt(m.count,model.matrix);m.setColorAt(m.count++,color)
      }
    }
    blocks.add(m)
  }
  // Sparse undergrowth gathers at roots and along the sides of fallen
  // logs. Reuse the grass batches so that digging still clears each patch.
  const edge=random(1462),patches=new Map(),sticks=windfall()
  for(const t of plants){
    if(t.size<3||!t.dead&&edge()>(t.shrub?.23:.54))continue
    const log=t.dead==='log'
    const count=log?12:t.shrub?2:t.dead?7:4
    for(let j=0;j<count;j++){
      const d=log?t.h*edge()*.92:0,a=edge()*6.28,radius=1+edge()*Math.min(t.size*.39,9)
      const x=t.x+Math.sin(t.spin)*d+Math.sin(a)*radius,z=t.z+Math.cos(t.spin)*d+Math.cos(a)*radius
      if(road(x,z)||x>=shore(z)-10)continue
      const branch=!t.shrub&&(t.dead||t.torn)&&j%3===0
      const id=Math.floor(x/180)+64*Math.floor(z/180)+(branch?2048:0)
      if(!patches.has(id))patches.set(id,[])
      patches.get(id).push({x,z,dry:t.dry||!!t.dead,burn:t.burn,branch})
    }
  }
  for(const patch of patches.values()){
    const m=new T.InstancedMesh(patch[0].branch?sticks:tuft,patch[0].branch?twigs:mat,patch.length)
    m.castShadow=m.receiveShadow=true
    patch.forEach(({x,z,dry,burn,branch},i)=>{
      const w=.52+edge()*.87
      const angle=edge()*6.28
      model.position.set(x,altitude(x,z)-(branch?0:.09),z)
      if(branch){
        // Align the long axis to the hillside so the snapped end rests on it.
        const dx=Math.cos(angle)*w*2,dz=-Math.sin(angle)*w*2
        const slope=Math.atan2(altitude(x+dx,z+dz)-altitude(x-dx,z-dz),4*w)
        model.rotation.set(0,angle,slope,'YXZ')
        model.scale.set(w,1,w)
      }else{
        model.scale.set(w,w*(burn?.14+edge()*.24:.43+edge()*.82),w*.83)
        model.rotation.set(0,angle,0)
      }
      model.updateMatrix()
      color.set(burn?0x473b32:branch?0x8b725b:dry?0xab854c:0x6d793c).multiplyScalar(.52+edge()*.68)
      m.setMatrixAt(i,model.matrix);m.setColorAt(i,color)
    })
    m.computeBoundingSphere()
    blocks.add(m)
  }
  model.rotation.set(0,0,0)
  if(bocage)grain(blocks,tuft,model,color)
  for(const mesh of blocks.children)if(mesh.geometry===tuft)sway(mesh,'grass')
  // Scorch and flatten the existing stems inside an impact. No new meshes.
  blocks.impact=({x,z,force})=>{
    const radius=force*.18,center=new T.Vector3(x,altitude(x,z),z)
    for(const m of blocks.children){
      if(m.boundingSphere&&m.boundingSphere.center.distanceTo(center)>m.boundingSphere.radius+radius+2)continue
      const a=m.instanceMatrix.array
      let changed=false
      for(let i=0;i<m.count;i++){
        const k=i*16,d=Math.hypot(a[k+12]-x,a[k+14]-z)/radius
        if(d>=1)continue
        color.set(d<.57?0x38322a:0x755531).multiplyScalar(.42+d*.55)
        m.setColorAt(i,color)
        if(m.geometry!==sticks)a[k+5]*=.12+.74*d*d
        changed=true
      }
      if(changed)m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true
    }
  }
  // Remove tufts by swapping in the last live instance, also when troops dig.
  let cleared=0
  blocks.clearTrenches=()=>{
    while(cleared<bays.length){
      const b=bays[cleared++]
      const center=new T.Vector3(b.x,altitude(b.x,b.z),b.z)
      for(const m of blocks.children){
        if(m.boundingSphere&&m.boundingSphere.center.distanceToSquared(center)>(m.boundingSphere.radius+35)**2)continue
        const before=m.count
        for(let i=m.count-1;i>=0;i--){
          const p=m.instanceMatrix.array,offset=i*16
          if(Math.abs(p[offset+12]-b.x)>13||Math.abs(p[offset+14]-b.z)>16)continue
          m.getMatrixAt(--m.count,model.matrix)
          m.getColorAt(m.count,color)
          m.setMatrixAt(i,model.matrix);m.setColorAt(i,color)
        }
        if(before!==m.count)m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true
      }
    }
  }
  scene.add(blocks)
  return blocks
}

function windfall(){
  const pieces=[],tints=[]
  function limb(x,z,dx,dz,w){
    const len=Math.hypot(dx,dz)
    const g=new T.CylinderGeometry(w*.46,w,len,5).toNonIndexed()
    g.rotateZ(-Math.PI/2).rotateY(-Math.atan2(dz,dx)).translate(x+dx/2,w*.73,z+dz/2)
    const p=g.attributes.position
    for(let i=0;i<p.count;i++){
      pieces.push(p.getX(i),p.getY(i),p.getZ(i))
      const c=i>=30?1.94:.42+3*p.getY(i)
      tints.push(c,c*.95,c*.88)
    }
    g.dispose()
  }
  limb(-2,0,2.4,.07,.21)
  limb(.3,.07,1.7,-.44,.14)
  limb(-.5,0,1.4,1.1,.09)
  limb(.34,.7,.22,.61,.065)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pieces,3))
  g.setAttribute('color',new T.Float32BufferAttribute(tints,3))
  g.computeVertexNormals()
  return g
}

// Only fields inside the camera frustum submit stalks. Keep their roots in
// world coordinates so the trench clearing pass can use the same instances.
function grain(blocks,tuft,model,color){
  const r=random(447),mat=new T.MeshLambertMaterial({color:0xe5c98b,side:T.DoubleSide,vertexColors:true})
  mat.onBeforeCompile=bladeFinish
  for(const {crop,corners,center:[cx,cz],angle} of bocage.fields){
    if(crop!=='grain')continue
    const c=Math.cos(angle),s=Math.sin(angle)
    const poly=corners.map(([x,z])=>[(x-cx)*c+(z-cz)*s,(z-cz)*c-(x-cx)*s])
    const local=houses.filter(h=>Math.abs(h.x-cx)<310&&Math.abs(h.z-cz)<310)
    const seeds=[]
    const spacing=4.2+r()*1.4
    for(let v=Math.min(...poly.map(p=>p[1]))+6;v<245;v+=spacing){
      const ends=[]
      for(let i=0;i<4;i++){
        const [x,z]=poly[i],[a,b]=poly[(i+1)%4]
        if((z>v)!==(b>v))ends.push(x+(a-x)*(v-z)/(b-z))
      }
      if(ends.length!==2)continue
      const end=Math.max(...ends)-5
      for(let u=Math.min(...ends)+5;u<end;u+=3+r()*1.5){
        const x=cx+c*u-s*v+r(),z=cz+s*u+c*v+r()
        if(Math.abs(x)>W/2||Math.abs(z)>H/2||Math.abs(x-river(z))<118||
          cover({x,z})||bocage.edge(x,z)<7||local.some(h=>(h.x-x)**2+(h.z-z)**2<38**2))continue
        seeds.push([x,z])
      }
    }
    if(!seeds.length)continue
    const mesh=new T.InstancedMesh(tuft,mat,seeds.length)
    mesh.receiveShadow=true
    seeds.forEach(([x,z],i)=>{
      const growth=.72+.22*Math.sin(.091*x+.057*z)+r()*.26
      model.position.set(x,altitude(x,z)-.16,z)
      model.scale.set(1.48,growth*1.15,1.34)
      model.rotation.y=r()*6.28;model.updateMatrix()
      mesh.setMatrixAt(i,model.matrix)
      mesh.setColorAt(i,color.set(0xdac778).multiplyScalar(.75+r()*.48))
    })
    mesh.computeBoundingSphere()
    blocks.add(mesh)
  }
}
