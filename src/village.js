import {coatWall} from './facade.js'
import {chimney} from './chimney.js'
import {roofing} from './roof.js'
import {attic,opening,cutWall,casement,glass} from './windows.js'
import {entryOpening,entryFrame,entrance} from './doors.js'
import {orientation,timberMaps} from './farm.js'
import {weatherBuildings} from './patina.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import tiles from '../assets/roof.jpg'
import roofRelief from '../assets/roof_tiles-normal.jpg'
import plaster from '../assets/plaster.jpg'
import plasterRelief from '../assets/damaged_plaster-normal.jpg'
import brick from '../assets/brick.jpg'
import brickRelief from '../assets/worn_brick_wall-normal.jpg'
import wood from '../assets/wood.jpg'
import {houses,random,altitude,dist} from './world.js'

function layer(url,normals){
  const load=(url,srgb)=>{
    const tex=new T.TextureLoader().load(url)
    tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4
    if(srgb)tex.colorSpace=T.SRGBColorSpace
    return tex
  }
  return new T.MeshStandardMaterial({map:url?load(url,true):null,normalMap:normals?load(normals,false):null,
    vertexColors:true,roughness:.88,normalScale:new T.Vector2(.84,.84)})
}
const mats=[layer(),layer(plaster,plasterRelief),layer(brick,brickRelief),layer(tiles,roofRelief),layer(wood)]
Object.assign(mats[4],timberMaps)
weatherBuildings(mats)
const cache=new Map(),unitBox=new T.BoxGeometry()
// Sample the settlement along the decking too. A single quad spanning the
// slope would cut through the tiles at the lowest point of each dip.
const decking=new T.BoxGeometry(1,1,1,2,1,12)
// Keep the shell cache independent of door position and facade width.
function hasEntry(type,stage,side){
  return stage===0||stage===1&&(side<0||type!==2)
}
export function cottage(type,stage=0,variant=[1,0,1,3,2,0][type],scale=1){
  const model=shell(type,stage).clone()
  if(stage<2&&type!==2)model.add(chimney(type,stage,variant,model.userData.peak,model.userData.slope))
  for(const side of [-1,1])if(hasEntry(type,stage,side))model.add(entrance(type,stage,side,variant,scale))
  return model
}
const eaves=[11,18,13,12,18,14]
function shell(type,stage){
  const key=type*3+stage
  if(cache.has(key))return cache.get(key)
  const scars=random(1265+type*932),rng=random(931+type),buckets=mats.map(()=>[])
  const high=eaves[type],barn=type===2,timber=type===3||type===4
  const wall=[0xffe9c0,0xd9d6c9,0xe0bbb3,0xd3bea2,0xffebbd,0xe9d0ad][type]
  const roof=[0xf9c69d,0x7492ad,0xb8896d,0xc3a586,0x8c909b,0xafa29b][type]
  const tileset=roofing(type,roof)
  const shutter=[0x4f6555,0x405661,0x553c2d,0x6e4733,0x414c41,0x496469][type]
  const beam=0x4d3829,ash=0x312620
  function box(mat,col,x,y,z,w,h,d,rx=0,ry=0,rz=0,shape=unitBox){
    const framing=mat===0&&[beam,ash,shutter,0x7c7060,0x968676,0xc6bf9b].includes(col)
    if(framing)mat=4
    const g=shape.clone(),color=new T.Color(col)
    if(framing)color.set(col===shutter?0x9cc4af:col===beam?0xb19980:0xeadbb5).multiplyScalar(1.32)
    else if(mat===4)color.multiplyScalar(1.19)
    const {uv,normal}=g.attributes
    if(mat===0||mat===4)g.setAttribute('faceCoord',uv.clone())
    const repeat=mat===4?6:13
    const c=[]
    for(let i=0;i<uv.count;i++){
      const side=Math.abs(normal.getX(i)),top=Math.abs(normal.getY(i))
      const u=side?-z*normal.getX(i):normal.getZ(i)<0?-x:x
      uv.setXY(i,((uv.getX(i)-.5)*(side?d:w)+u)/repeat,((uv.getY(i)-.5)*(top?d:h)+y)/repeat)
      if(framing){
        const p=g.attributes.position
        const len=h>w?p.getY(i)*h:p.getX(i)*w
        const side=h>w?p.getX(i):p.getY(i)
        uv.setXY(i,.117+.111*(Math.abs(Math.floor(x*9+y*3))%8)+side*.084,len*.112)
      }
      c.push(color.r,color.g,color.b)
    }
    g.setAttribute('color',new T.Float32BufferAttribute(c,3))
    g.scale(w,h,d).rotateX(rx).rotateZ(rz).rotateY(ry).translate(x,y,z)
    buckets[mat].push(g)
    return g
  }
  box(2,0xab9782,0,-1.48,0,32.6,4.2,20.8)
  box(4,0x7f6654,0,.7,0,32,.26,20)
  const panes=[]
  const slope=type===4?.86:type===2?.48:.67
  const pitch=Math.atan(slope)
  for(const s of [-1,1]){
    const front=[],gable=[]
    if(stage!==2){
      for(const x of [-11,-5,1,7,12.39]){
        if((stage===1&&s>0&&x>0)||(barn&&Math.abs(x)<9))continue
        for(const y of high>16?[4.9,13.2]:[5.7]){
          if(x!==1||y>6)front.push({...opening,x,y})
        }
      }
      for(const x of [-5.95,5.95])gable.push({...opening,x,y:5})
    }
    const door=hasEntry(type,stage,s)?entryOpening(barn):null
    const cuts=door?[...front,door]:front
    for(let j=-7;j<=7;j++){
      const x=j*2.12
      const breach=stage===2||stage===1&&j>1&&s===1
      const height=breach?1.7+Math.pow(Math.abs(j)/7,3)*5+rng()*3:high
      cutWall(x-1.0625,x+1.0625,0,height,cuts,(u,w,b,t)=>{
        const g=box(1,breach?0x837665:wall,u,(b+t)/2,s*9.65,w,t-b,.83)
        coatWall(g,2,s,barn,buckets[1])
      })
      // Preserve the shutter and ivy sequence previously used after wall marks.
      if(!breach&&scars()<.6)for(let n=0;n<32;n++)scars()
      if(breach)box(2,0x564037,x,height,s*9.65,2.14,.5,.95,0,0,rng()*.36-.18)
    }
    for(let j=-5;j<=5;j++){
      const height=stage===2?1.8+4*rng()+(s<0?1.8:0):high+(5-Math.abs(j))*1.84*slope
      cutWall(j*1.8-.905,j*1.8+.905,0,height,gable,(u,w,b,t)=>{
        const g=box(1,stage===2?0x998673:wall,15.57*s,(b+t)/2,u,.91,t-b,w)
        if(stage!==2&&t===height){
          const p=g.attributes.position
          for(let n=0;n<p.count;n++)if(p.getY(n)>(b+t)/2)p.setY(n,high+(10-Math.abs(p.getZ(n)))*slope+.17)
        }
        coatWall(g,0,s,barn,buckets[1])
      })
    }
    for(let j=-5;j<=5;j++){
      const x=j*3.03
      if(stage===2||stage===1&&j>=0&&j<=4)continue
      box(0,beam,x,high+4.28*slope-.32,s*5.72,.46,.54,11.44/Math.cos(pitch),s*pitch)
    }
    const spans=[]
    for(let j=-8;j<=8;j++){
      if(stage===2)break
      const broken=stage===1&&j>=0&&j<=6
      const len=broken?1.6+rng()*6:11.52
      const start=broken&&s>0?11.52-len:0
      if(broken&&j>2&&s>0)continue
      spans[j+8]=[start/Math.cos(pitch),(start+len)/Math.cos(pitch)]
      box(4,broken?0x755845:0x786353,j*2,high+(10-start-len*.5)*slope+.38,s*(start+len*.5),2.012,.53,len/Math.cos(pitch),s*pitch,0,0,decking)
    }
    if(stage!==2){
      tileset.slope(s,high,pitch,spans)
      // Advance the facade's original random sequence so changing the roof
      // does not relocate impact marks, shutters, window damage or ivy.
      for(let i=-16;i<=(stage?0:16);i++){
        scars();scars()
        if(scars()>.09){scars();scars()}
        if(s===1)scars()
        if(scars()<.21){scars();scars()}
      }
      // Gable trim, attic vents, lintels and iron wall ties.
      for(const d of [-1,1]){
        box(0,beam,s*16.13,high+4.63*slope,d*5.17,.56,.82,11.35/Math.cos(pitch),pitch*d)
        box(0,beam,s*16.09,high*.51,9.37*d,.46,high,.63)
        box(0,beam,s*16.08,high*.51,3.79*d,.49,high,.34)
      }
      for(const p of gable)casement(box,panes,{...p,x:s*16.025,z:p.x,yaw:s*Math.PI/2},type,stage)
      box(0,beam,s*16.12,high-.29,0,.55,.72,20)
      box(0,0x282622,s*16.25,high+1.85,0,.31,1.95,2.41)
      for(let l=0;l<5;l++)box(0,beam,s*16.47,high+1.05+l*.37,0,.24,.18,2.52,.0,0,.28)
      const edge=stage===1&&s>0?16:34
      box(0,0x47382c,edge/2-17,high-1.5*slope,s*11.5,edge,.52,.49)
      box(0,0x59554e,-15.6,high*.48,s*10.36,.28,high,.29)
      for(const x of [-15.62,15.62]){
        if(stage===1&&s>0&&x>0)continue
        box(0,beam,x,high*.5,s*10.13,.69,high,.54)
      }
      if(timber){
        // Stop the bottom plate at the jamb instead of crossing the threshold.
        for(const [left,right] of [[-17,door.x-door.w/2],[door.x+door.w/2,edge-17]]){
          if(right>left)box(0,beam,(left+right)/2,1.1,s*10.19,right-left,.54,.48)
        }
        for(const y of [high>16?high/2:8.97,high-.67])box(0,beam,edge/2-17,y,s*10.19,edge,.54,.48)
        for(const x of [-14.41,-8,-2,4,9.72,14.93]){
          if(stage===1&&s>0&&x>0)continue
          box(0,beam,x,high/2,s*10.19,.48,high,.46)
        }
      }
      for(const p of front){
        const {x,y}=p,z=s*10.24
        // Retain the original six tint samples so window edits do not
        // reshuffle the roof tiles, impact marks and ivy of existing houses.
        const tints=Array.from({length:6},()=>scars()<.2?0:scars())
        const boarded=scars()<.16
        casement(box,panes,{...p,z:10.065*s,yaw:s>0?0:Math.PI,boarded,tints},type,stage)
        for(const sign of [-1,1])box(2,0xb69e8a,x+sign*1.5,y-2.78,z,.45,.54,.63)
        if(boarded){
          for(const d of [-1,1])box(4,0xb19169,x,y+d*.55,z+.32*s,3.76,.36,.16,0,0,d*.51)
        }
        for(const side of [-1,1]){
          if(scars()<.13)continue
          const sag=scars()<.17?-.41:0
          const tilt=sag*.26*side
          box(0,shutter,x+side*2.18,y+sag,z,.94,4.46,.23,0,0,tilt)
          for(let n=0;n<9;n++){
            const offset=-1.91+.47*n
            if(scars()>.1)box(0,shutter,x+side*2.18-tilt*offset,y+sag+offset,z+.14*s,.9,.29,.12,s*.2,0,tilt)
          }
          for(const h of [-1,1])box(0,0x39332b,x+side*2.22-tilt*h*1.49,y+sag+h*1.49,z+.15*s,1.07,.17,.11,0,0,tilt)
        }
      }
      if(door)entryFrame(box,door,s,barn,stage,tileset)
      if(high>16&&stage===0){
        for(const x of [-9,7]){
          const dormer={...attic,x,y:high+4.73}
          cutWall(x-2.315,x+2.315,high+2.4,high+6.4,[dormer],(u,w,b,t)=>{
            box(4,0xb59b84,u,(b+t)/2,s*6,w,t-b,4.62)
          })
          casement(box,panes,{...dormer,z:s*8.31,yaw:s>0?0:Math.PI},type,stage)
          for(const side of [-1,1]){
            box(4,0x776352,x+side*1.38,high+6.88,s*6,3.47,.36,6,0,0,-side*.49,decking)
            tileset.dormer(x+side*1.38,high+6.88,s*6,side)
          }
          tileset.dormerRidge(x,high+7.87,s*6)
        }
      }
    }
  }
  // Rusted downpipes, rain gutters and clumps of ivy rooted at the foundation.
  for(const s of [-1,1]){
    const end=s>0&&stage?0:16
    if(stage<2){
      box(0,0x4d4840,(end-16)/2,high-1.44*slope,s*11.69,end+16,.31,.35)
      const edge=-15.85
      box(0,0x766657,edge,high*.44,s*10.72,.31,high*.9,.29)
      box(0,0x655141,edge,high-.98,s*11.19,.34,.34,1.46,-s*.35)
      for(let j=1;j<high-1;j+=3)box(0,0x3e3731,edge,j,s*10.72,.46,.19,.43)
    }
    for(const sign of [-1,1]){
      const height=stage?1.8:2+scars()**2*high*.83
      for(let j=0;j<height*8;j++){
        const y=scars()*height,x=sign*(14.69-(scars()-.4)*(3.8-2.7*y/height))
        const r=.21+scars()*.41
        box(0,scars()<.55?0x44452a:0x697040,x,y,s*(10.51+scars()*.27),r,.12,r*1.32,scars()*2,scars()*3,scars())
      }
    }
  }
  if(stage<2){
    // A segmented bed follows the same sag as the overlying ridge.
    for(let j=-17;j<(stage?-1:17);j+=2)box(0,0x56453b,j+1,high+10*slope+.61,0,2.015,.474,.718)
    tileset.ridge(high+10*slope,stage)
    buckets[3].push(tileset.geometry())
  }
  if(stage){
    const x0=stage===1?8:0
    for(let j=0;j<100*stage;j++){
      const x=x0+(rng()-.5)*(stage===1?16:39),z=(rng()-.4)*29
      box(j%3?2:3,j%4?0x8b7661:0x52473f,x,.73+rng()*1.7,z,.72+rng()*2.3,.63+rng(),1+rng(),rng(),rng()*6,rng())
    }
    for(let j=0;j<9;j++)box(4,0x64422e,x0+(rng()-.5)*17,2.6+rng()*1.8,(rng()-.5)*19,.81,.85,9+rng()*10,rng()*.46,rng()*3)
  }
  const group=new T.Group()
  group.userData={peak:high+10*slope,slope}
  group.name=['Casa de labranza','Casa de piedra','Granero','Cabaña','Casa de entramado','Taller rural'][type]
  // Apply the same settling deformation to walls, frames and glass.
  const materials=[...mats,glass]
  for(const [i,pieces] of [...buckets,panes].entries())if(pieces.length){
    const merged=mergeGeometries(pieces)
    const point=merged.attributes.position
    // Interpolate the clearance, not the shadow. A full-height panel and
    // the narrow courses around an opening must shade identically.
    const clearance=i===1||i===2?new Float32Array(point.count):null
    for(let n=0;n<point.count;n++){
      const x=point.getX(n),y=point.getY(n),z=point.getZ(n)
      if(clearance){
        const open=stage===2||stage===1&&x>0
        clearance[n]=open?30:high+(10-Math.abs(z))*slope-y
      }
      const sag=Math.max(0,1-x*x/280)*Math.min(1,Math.max(0,y/high))**2
      point.setY(n,y-sag*(.58+.23*Math.cos(x*.33+type)+.12*Math.sin(z*.64)))
      point.setX(n,x+.015*y*Math.cos(type*7)+.038*Math.sin(y*.86))
    }
    if(clearance)merged.setAttribute('eaveDistance',new T.BufferAttribute(clearance,1))
    merged.computeVertexNormals()
    const m=new T.Mesh(merged,materials[i])
    m.castShadow=materials[i]!==glass
    m.receiveShadow=true
    group.add(m)
  }
  cache.set(key,group)
  return group
}

export function villageScene(scene){
  const styles=[]
  const buildings=houses.map(({x,z,w,h},i)=>{
    let type=(i*5+Math.floor(i/5)+Math.floor(x/342)+60)%6
    const nearby=styles.filter(b=>Math.hypot(b.x-x,b.z-z)<104)
    for(let j=0;j<5&&nearby.some(b=>b.type===type);j++)type=(type+1)%6
    styles.push({x,z,type})
    const root=new T.Group()
    root.position.set(x,altitude(x,z),z)
    root.rotation.y=orientation(x,z)
    root.scale.set(w/32,.98+w/1500,h/20)
    const stage=Math.abs(Math.sin(x*2.71+z))>.94||Math.abs(x+382)<6&&z<0?1:0
    const variant=Math.floor(random(5043+i*3721)()*4)
    root.add(cottage(type,stage,variant,root.scale.x));scene.add(root)
    return {root,x,z,type,variant,stage,eave:eaves[type],hp:stage?62:100}
  })
  return {
    tint:c=>mats.forEach(m=>m.color.set(c)),
    impact(e){
      let damaged
      for(const b of buildings){
        const d=dist(b,e)
        if(d>45||b.stage===2)continue
        b.hp-=e.force*Math.max(0,1-d/46)
        const stage=b.hp<=0?2:b.hp<76?1:0
        if(stage>b.stage){
          b.stage=stage;b.root.clear();b.root.add(cottage(b.type,stage,b.variant,b.root.scale.x))
          b.when=e.when;damaged=b
        }
      }
      return damaged
    },
    update(t){
      for(const b of buildings)if(b.when!==undefined){
        const u=(t-b.when)*5
        b.root.rotation.z=.027*Math.exp(-u)*Math.sin(u*6)
        if(u>6){b.root.rotation.z=0;b.when=undefined}
      }
    }
  }
}
