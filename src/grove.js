import * as T from 'three'
import {Tree} from '../vendor/ez-tree/lib/tree.js'
import {loadPreset} from '../vendor/ez-tree/lib/presets/index.js'
import oak from '../assets/oak.png'
import pine from '../assets/pine.png'
import ash from '../assets/ash.png'
import bark from '../assets/Bark001_1K-JPG_Color.jpg'
import barkNormal from '../assets/Bark001_1K-JPG_NormalGL.jpg'
import {altitude,dist,clamp,random,road,river,houses,lane} from './world.js'
import {front,desert,winter} from './theaters.js'
import {deadwood} from './deadwood.js'
import {wear} from './patina.js'
import {deepenShade} from './shade.js'
import {sway} from './wind.js'

const loader=new T.TextureLoader()
function map(url,linear=false){
  const texture=loader.load(url)
  if(!linear)texture.colorSpace=T.SRGBColorSpace
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.anisotropy=4
  return texture
}
const timber=new T.MeshStandardMaterial({map:map(bark),normalMap:map(barkNormal,true),roughness:.98,vertexColors:true})
timber.onBeforeCompile=s=>{
  deepenShade(s,.68)
  s.uniforms.weather={value:wear}
  // The same bark can be scorched on impact without rebuilding the batch.
  s.vertexShader='varying float charLevel;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    charLevel=0.;
    #ifdef USE_INSTANCING_COLOR
      charLevel=1.-smoothstep(.16,.46,instanceColor.r);
    #endif
  `)
  s.fragmentShader='varying float charLevel; uniform sampler2D weather;\n'+s.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    vec3 barkStain=texture2D(weather,vMapUv*vec2(.87,.39)).rgb;
    diffuseColor.rgb*=.53+.76*barkStain.g;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.052,.054,.024)*(.41+barkStain.b),
      .68*smoothstep(.54,.72,barkStain.r));
    float scaleFlakes=smoothstep(.5,.73,barkStain.r*.51+barkStain.g*.49);
    vec3 charcoal=vec3(.059,.057,.054)*(.48+barkStain.b)+vec3(.42,.38,.32)*scaleFlakes;
    diffuseColor.rgb=mix(diffuseColor.rgb,charcoal,charLevel);
    // Use the smooth trunk normal, before the bark relief breaks up the rim.
    float facing=abs(normalize(vNormal).z);
    diffuseColor.rgb*=mix(.21,1.06,smoothstep(.04,.52,facing));
  `)
}

// Leaf normals describe the volume of a branch, so both sides of a cutout
// must see the same sky. Otherwise random back faces light up inside the crown.
function leafMaterial(texture){
  // Keep the fine sprays in the coarser mip levels of the sun's depth pass.
  const mat=new T.MeshLambertMaterial({map:texture,side:T.DoubleSide,alphaTest:.255,vertexColors:true})
  mat.onBeforeCompile=s=>{
    deepenShade(s,.64)
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      normal*=faceDirection;
    `).replace('#include <map_fragment>',`
      vec4 leaf=texture2D(map,vMapUv);
      // The cutout's coverage gradient follows each leaf and needle, never
      // the edges of the supporting quad. Limit its width at distant zoom.
      float feather=clamp(fwidth(leaf.a)*.78,.08,.42);
      float margin=smoothstep(alphaTest,alphaTest+feather,leaf.a);
      float value=dot(leaf.rgb,vec3(.26,.62,.12));
      leaf.rgb=mix(leaf.rgb,vec3(1.02,.95,.72)*value,.42);
      diffuseColor*=leaf;
    `).replace('#include <opaque_fragment>',`
      // Separate overlapping crowns with a taper on the silhouette and
      // catch the sunlight just inside it, where a branch faces the sky.
      float facing=abs(normal.z);
      float contour=1.-smoothstep(.015,.29,facing);
      // A little cool sky bounce along the upper shoulders keeps the
      // shaded crown legible against darker foliage further behind it.
      float shoulder=smoothstep(.1,.44,facing)*(1.-smoothstep(.45,.91,facing));
      float sky=smoothstep(-.28,.65,normal.y);
      outgoingLight+=reflectedLight.indirectDiffuse*vec3(.48,.72,1.06)*shoulder*sky;
      outgoingLight*=mix(vec3(.14,.18,.15),vec3(1.),margin)*(1.-.74*contour);
      #if NUM_DIR_LIGHTS == 1
        float lit=smoothstep(.08,.7,dot(normal,directLight.direction));
        outgoingLight*=1.+.43*lit*visibility*margin;
      #endif
      #include <opaque_fragment>
    `)
  }
  return mat
}
const foliage=[oak,pine,ash].map(url=>leafMaterial(map(url)))
// Arching sprays rooted in a common base. Each tuft has an uneven outline
// and a darker core, even when seen from the far side of the hedge.
function shrub(open,far){
  const r=random(open?1521:865),positions=[],uv=[],normals=[],colors=[],indices=[]
  const count=open?42:64
  for(let j=0;j<count;j++){
    const angle=j*2.4,dx=Math.sin(angle),dz=Math.cos(angle),reach=Math.sqrt(r())
    const sweep=.17*Math.sin(3*angle+.41)+.1*Math.cos(5*angle)
    const h=(.89-.46*reach+sweep)*(.75+r()*.54),w=(.076+r()*.095)*(far?1.48:1)
    const shade=.52+r()*.62
    const age=.5+.5*Math.sin(angle*1.6+reach*4.7)
    if(far&&j%2)continue
    if(open&&dx>.38&&reach>.5)continue
    for(let k=0;k<=2;k++)for(const side of [-1,1]){
      const u=k/2,d=reach*(.08+(.48+sweep*.35)*u*u),y=h*(u+.16*Math.sin(u*Math.PI))
      const x=dx*d+side*w*dz+(open?-.14:.06)*u*u,z=dz*d-side*w*dx
      positions.push(x,y,z)
      uv.push((side+1)/2,u)
      const n=new T.Vector3(x,y-.23,z).normalize()
      normals.push(n.x,n.y,n.z)
      const light=(.043+.86*u*u)*shade*(.69+.39*age)
      colors.push(light*(.74+.61*age),light,light*(1.12-.49*age))
      const v=positions.length/3-1
      if(k&&side===1)indices.push(v-3,v-2,v,v-3,v,v-1)
    }
  }
  const mesh=new T.BufferGeometry()
  for(const [key,data] of Object.entries({position:positions,uv,normal:normals,color:colors})){
    mesh.setAttribute(key,new T.Float32BufferAttribute(data,key==='uv'?2:3))
  }
  mesh.setIndex(indices)
  return mesh
}
const prototypes=new Map()
function species(index,detail,open=false,torn=false){
  const key=3*index+detail+(open?9:0)+(torn?18:0)
  if(prototypes.has(key))return prototypes.get(key)
  const tree=new Tree(),p=loadPreset(['Oak Medium','Pine Medium','Ash Medium'][index])
  p.branch.radius[0]*=1.23
  if(torn){
    p.seed+=1371
    p.branch.gnarliness[0]+=.12
    p.branch.start[1]-=.12
    p.branch.angle[1]+=14
  }else if(open){
    p.seed+=761
    p.branch.start[1]+=.13
    p.branch.angle[1]+=index===1?-13:12
    p.branch.length[1]*=index===1?.88:1.13
    p.branch.gnarliness[0]+=.085
  }
  if(!detail){
    p.branch.sections={0:8,1:2,2:2,3:1}
    p.branch.segments={0:6,1:4,2:3,3:3}
    p.branch.children[0]=index===1?17:5
    p.branch.children[1]=2
    p.branch.children[2]=2
    p.leaves.count=4
    p.leaves.size*=index===1?6.2:3.85
    p.leaves.billboard='single'
  }else p.leaves.size*=index===1?2.18:1.48
  if(open){
    p.branch.children[0]=Math.ceil(p.branch.children[0]*.73)
    p.leaves.size*=.85
  }
  tree.options.copy(p)
  const {branches,leaves}=tree.createGeometry(detail===1?
    {sectionStride:3,segmentFactor:.55,leafStride:3,leafScale:1.58}:{})
  const pair=[branches,leaves]
  const bounds=new T.Box3()
  for(const geo of pair)bounds.union(new T.Box3().setFromBufferAttribute(geo.attributes.position))
  for(const geo of pair)geo.scale(1/bounds.max.y,1/bounds.max.y,1/bounds.max.y)
  const barkColors=[],wood=branches.attributes.position
  for(let i=0;i<wood.count;i++){
    const light=.14+.51*clamp(wood.getY(i)*3,0,1)
    barkColors.push(light,light*.81,light*.58)
  }
  branches.setAttribute('color',new T.Float32BufferAttribute(barkColors,3))
  const pos=leaves.attributes.position,norm=leaves.attributes.normal,colors=[]
  if(torn){
    // Strip whole sprays on the exposed side. Leave the branch skeleton
    // intact so sunlight and the shadow pass go through the same holes.
    const kept=[],idx=leaves.index.array
    for(let i=0;i<idx.length;i+=6){
      const v=idx[i],x=pos.getX(v),z=pos.getZ(v),y=pos.getY(v)
      if(x+.07*Math.sin(z*22+y*13)>.035||y>.9+.09*Math.cos(18*z))continue
      for(let j=i;j<i+6;j++)kept.push(idx[j])
    }
    leaves.setIndex(kept)
  }
  const rnd=random(p.seed),n=new T.Vector3()
  let sun=1,dry=0
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    if(i%4===0){
      sun=.74+rnd()*.46
      dry=clamp(.28+.28*Math.sin(19*x+11*y)*Math.cos(13*z-7*y)+rnd()*.38,0,1)
    }
    n.set(x+.055*Math.cos(24*z),y-.48+.073*Math.sin(x*21),z+.05*Math.sin(y*26)).normalize()
    norm.setXYZ(i,n.x,n.y,n.z)
    const outer=clamp(Math.hypot(x,z)*(index===1?4.2:2.65)+(y-.54)*1.63,0,1)
    const cluster=.5+.5*Math.sin(x*15.1+z*9.2)*Math.cos(y*21.3-z*11.7)
    const light=(.18+1.1*outer)*(.62+.62*cluster)*sun
    colors.push(light*(.81+.74*dry),light*(1.11-.34*dry),light*(1.02-.47*dry))
  }
  leaves.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  prototypes.set(key,pair)
  return pair
}
const names=['Roble','Pino','Fresno']
export function specimen(i){
  const group=new T.Group();group.name=names[i]
  species(i,2).forEach((geo,j)=>{
    const m=new T.Mesh(geo,j?foliage[i]:timber)
    m.castShadow=m.receiveShadow=true;group.add(m)
  })
  group.scale.setScalar(22)
  return group
}
// Scatter a few clumps in the lee of trees, leaving openings between them.
// Only sample the original stems, never the new seedlings.
export function understory(plants,bays){
  const count=plants.length,r=random(3768)
  for(let i=0;i<count;i++){
    const t=plants[i]
    if(t.size<14||r()>(desert?.14:.57))continue
    const a=r()*6.28,d=2+t.size*r()*.29
    const n=1+Math.floor(r()*3)
    for(let j=0;j<n;j++){
      const x=t.x+d*Math.sin(a)+(r()-.5)*7,z=t.z+d*Math.cos(a)+(r()-.5)*7
      if(road(x,z)||Math.abs(x-river(z))<54||bays.some(b=>Math.abs(b.x-x)<14&&Math.abs(b.z-z)<18))continue
      const size=2.6+r()*4.2
      plants.push({type:3,x,z,size,width:size*(1.15+r()*.6),h:size*(.46+r()*.36),
        color:r()>.5?0xa5a775:0xb5b89a,spin:r()*6.28})
    }
  }
}

// Use an independent seed per plant. A new silhouette must not move roads,
// houses, trenches or any other item sharing the terrain generator's RNG.
export function plant(t,bays,shadows,craters){
  const {x,z,size,type}=t
  const r=random(Math.floor(x*9137+z*431+front.seed))
  const small=size<11,exposed=Math.abs(z-lane(z).z)<155
  // The blast strips foliage further out than it burns the wood.
  let blast=0
  if(exposed)for(const c of craters){
    const reach=c.r*2.25+9
    if(Math.abs(c.x-x)<reach&&Math.abs(c.z-z)<reach)
      blast=Math.max(blast,1-Math.hypot(c.x-x,c.z-z)/reach)
  }
  const stress=desert?.46:winter&&type!==1?.61:exposed?.24:.15
  t.open=r()<.42
  const damage=r()
  t.y=altitude(x,z)
  t.shrub=type===3||small&&r()<.7
  if(type!==3)t.spin=r()*Math.PI*2
  t.lean=(r()-.5)*(t.open?.42:.21)
  t.width??=size*(t.shrub?1.04+r()*.49:1.06+r()*.73)
  t.depth=t.width*(.61+r()*.65)
  t.h*=t.shrub?.66+r()*.57:1.02+r()*.36
  t.variant=r()<.5?0:1
  t.burn=!!t.burn||blast>.46+r()*.28||exposed&&damage<.047
  if(t.shrub){
    if(t.burn||damage<stress*.49)t.dead='brush'
    if(t.burn)t.h*=.45+r()*.53
  }else if(t.burn||damage<stress*(small?.45:1)+blast*.26){
    t.dead=r()<(t.burn?.45:.28)?'snag':'bare'
    if(!small&&!t.burn&&damage<stress*.38){
      // Look for a clear landing on the hillside. Keep wreckage out of
      // paths and trench bays, and avoid bridging a hollow in the terrain.
      const length=t.h*.92
      for(let j=0;j<5;j++){
        const angle=t.spin+j*2.4,dx=Math.sin(angle)*length,dz=Math.cos(angle)*length
        const rise=altitude(x+dx,z+dz)-t.y
        let clear=true
        for(let k=1;k<=6&&clear;k++){
          const u=k/6,px=x+dx*u,pz=z+dz*u
          clear=!road(px,pz)&&Math.abs(px-river(pz))>54&&
            Math.abs(altitude(px,pz)-t.y-rise*u)<size*.043&&
            !houses.some(b=>Math.abs(px-b.x)<b.w/2+4&&Math.abs(pz-b.z)<b.h/2+4)&&
            !bays.some(b=>Math.abs(px-b.x)<12&&Math.abs(pz-b.z)<17)
        }
        if(!clear)continue
        t.dead='log';t.spin=angle;t.lean=Math.atan2(length,rise)
        t.y+=size*.038
        for(let k=1;k<=8;k++)shadows.push([x+dx*k/9,z+dz*k/9,size*.18,'#321e0e61',.45])
        break
      }
    }
  }
  t.torn=!t.shrub&&!t.dead&&(blast>.21||r()<(exposed?.23:.12))
  if(t.torn)t.open=false
  const drought=.5+.5*Math.sin(.036*x+.022*z)*Math.cos(.041*z-.012*x)
  t.dry=desert||t.burn||r()<(type===1?.05:winter?.88:.05+.36*drought)+blast*.53
  const tint=new T.Color(t.color)
  if(t.dry)tint.multiply(r()<.54?new T.Color(1.58,.68,.39):new T.Color(1.43,.92,.61))
  else if(type===1)tint.multiply(new T.Color(.78,1.05,1.27))
  else tint.multiply(r()<.48?new T.Color(.79,1.01,.9):new T.Color(1.16,1.08,.68))
  tint.multiplyScalar(.73+r()*.61)
  if(t.shrub&&!t.dead){
    // Dark evergreens, olive, sage and copper. Keep small patches related
    // without giving every neighbour in a hedge the same colour.
    const patch=Math.sin(.098*x+.052*z)*Math.cos(.083*z-.04*x)
    const tone=r()+.21*patch
    if(t.dry){
      tint.multiply(tone<.46?new T.Color(.54,.42,.36):new T.Color(1.12,.84,.56))
    }else{
      tint.multiply(tone<.30?new T.Color(.27,.41,.44):
        tone<.61?new T.Color(.51,.63,.39):tone<.85?new T.Color(.84,.87,1.15):new T.Color(1.21,.91,.54))
    }
  }
  t.color=tint
  // A tight root shadow and a wider, softer patch of lost skylight.
  const radius=t.dead?size*.26:t.width*(t.torn?.43:.66)
  shadows.push([x,z,radius,t.dead?'#572b08a6':'#17200ba1',t.dead?.73:t.shrub?.92:.77])
  if(size>5)shadows.push([x,z,size*.29,null,.91])
  return t
}

export function woods(scene,trees){
  const dummy=new T.Object3D(),tint=new T.Color(),axis=new T.Vector3(),fall=new T.Quaternion()
  const groups=[],crowns=[]
  function batch(geo,material,count,kind){
    const m=new T.InstancedMesh(geo,material,count)
    if(kind)sway(m,kind)
    m.count=0;m.frustumCulled=false
    m.castShadow=m.receiveShadow=true
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(m)
    return m
  }
  for(let type=0;type<names.length;type++)for(const [open,torn] of [[false,false],[true,false],[false,true]]){
    const set=trees.filter(t=>!t.dead&&!t.shrub&&t.type===type&&t.open===open&&t.torn===torn)
    if(!set.length)continue
    const lod=[0,1,2].map(level=>species(type,level,open,torn).map((geo,j)=>
      batch(geo,j?foliage[type]:timber,set.length,'tree')))
    groups.push({set,lod})
  }
  const brush=[true,false].map(far=>deadwood('brush',far))
  for(const open of [false,true]){
    const set=trees.filter(t=>t.shrub&&!t.dead&&t.open===open)
    const lod=brush.map((stem,i)=>[batch(stem,timber,set.length,'shrub'),batch(shrub(open,!i),foliage[open?2:0],set.length,'shrub')])
    groups.push({set,lod})
  }
  for(const kind of ['snag','bare','log','brush'])for(const variant of [0,1]){
    if(kind==='brush'&&variant)continue
    const set=trees.filter(t=>t.dead===kind&&(kind==='brush'||t.variant===variant))
    if(!set.length)continue
    const wind=kind==='bare'?'bare':undefined
    const lod=[true,false].map((far,i)=>[batch(kind==='brush'?brush[i]:deadwood(kind,far,variant),timber,set.length,wind)])
    groups.push({set,lod})
  }
  let cached=null,lastFall=-10
  function fell(t,when,direction,crushed=true){
    if(t.down!==undefined||t.dead==='log')return
    lastFall=when;cached=null
    t.down=when;t.direction=direction;t.crushed=crushed
    const length=t.h*(t.dead==='snag'?.31+.204*t.variant:.87)
    const rise=altitude(t.x+length*Math.sin(direction),t.z+length*Math.cos(direction))-t.y
    t.angle=Math.atan2(length,rise)-.035
  }
  return {
    fell,
    crowns,
    tint:color=>foliage.forEach(m=>m.color.set(color)),
    impact(e){
      for(const t of trees)if(t.down===undefined&&dist(t,e)<e.force*.31){
        if(dist(t,e)<e.force*.21)t.burn=true
        fell(t,e.when,Math.atan2(t.x-e.x,t.z-e.z),false)
      }
    },
    update(time,center,w,d,k){
      const key=[center.x,center.z,w,d,k].join()
      if(cached===key&&time-lastFall>2)return
      cached=key
      crowns.length=0
      const level=k>6?2:k>2.15?1:0
      for(const {set,lod} of groups){
        for(const pair of lod)for(const m of pair)m.count=0
        const active=lod[Math.min(level,lod.length-1)]
        const [trunk,leaves]=active
        for(const t of set){
          if(Math.abs(t.x-center.x)>w*.5+80||Math.abs(t.z-center.z)>d*.5+90)continue
          const p=t.down===undefined?0:clamp((time-t.down)/(t.crushed?.48:1.27),0,1)
          dummy.position.set(t.x,t.y-(t.dead==='log'?0:t.shrub?.09:.27)+p*t.size*.029,t.z)
          dummy.rotation.set(t.lean*(1-p),t.spin,0,'YXZ')
          if(p){
            axis.set(Math.cos(t.direction),0,-Math.sin(t.direction))
            dummy.quaternion.premultiply(fall.setFromAxisAngle(axis,(t.crushed?1-(1-p)**3:p*p)*t.angle))
          }
          dummy.scale.set(t.width,t.h,t.depth)
          dummy.updateMatrix()
          trunk.setMatrixAt(trunk.count,dummy.matrix)
          if(t.burn)tint.setScalar(.13+.05*Math.sin(t.spin))
          else tint.set(t.dead?0xffedd5:0xffffff).multiplyScalar((.8+.2*Math.sin(t.spin))*(1-.28*p))
          trunk.setColorAt(trunk.count++,tint)
          if(leaves&&p<.82){
            if(!t.shrub&&t.type!==1&&t.down===undefined){
              t.crown=leaves;t.slot=leaves.count
              crowns.push(t)
            }
            leaves.setMatrixAt(leaves.count,dummy.matrix)
            tint.copy(t.color).multiplyScalar(1-p)
            leaves.setColorAt(leaves.count++,tint)
          }
        }
        for(const b of active)if(b.count){
          for(const attr of [b.instanceMatrix,b.instanceColor]){
            attr.clearUpdateRanges()
            attr.addUpdateRange(0,b.count*attr.itemSize)
            attr.needsUpdate=true
          }
        }
      }
    }
  }
}
