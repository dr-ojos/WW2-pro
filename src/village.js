import {doorHeight} from './scale.js'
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
    vertexColors:true,roughness:.88,normalScale:new T.Vector2(1.15,1.15)})
}
const mats=[layer(),layer(plaster,plasterRelief),layer(brick,brickRelief),layer(tiles,roofRelief),layer(wood)]
Object.assign(mats[4],timberMaps)
weatherBuildings(mats)
const cache=new Map(),unitBox=new T.BoxGeometry()
export function cottage(type,stage=0){
  const key=type*3+stage
  if(cache.has(key))return cache.get(key).clone()
  const scars=random(1265+type*932),rng=random(931+type),buckets=mats.map(()=>[])
  const high=[11,18,13,12,18,14][type],barn=type===2,timber=type===3||type===4
  const wall=[0xffe9c0,0xd9d6c9,0xe0bbb3,0xd3bea2,0xffebbd,0xe9d0ad][type]
  const roof=[0xf9c69d,0x7492ad,0xb8896d,0xc3a586,0x908780,0xafa29b][type]
  const shutter=[0x4f6555,0x405661,0x553c2d,0x6e4733,0x414c41,0x496469][type]
  const beam=0x4d3829,ash=0x312620,stone=0x91806a
  function box(mat,col,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    const framing=mat===0&&[beam,ash,shutter,0x7c7060,0x968676,0xc6bf9b].includes(col)
    if(framing)mat=4
    const g=unitBox.clone(),color=new T.Color(col)
    if(framing)color.set(col===shutter?0x9cc4af:col===beam?0xb19980:0xeadbb5).multiplyScalar(2.1)
    else if(mat===4)color.multiplyScalar(1.85)
    const {uv,normal}=g.attributes
    const repeat=mat===3?13:mat===4?6:13
    const c=[]
    for(let i=0;i<uv.count;i++){
      const side=Math.abs(normal.getX(i)),top=Math.abs(normal.getY(i))
      uv.setXY(i,((uv.getX(i)-.5)*(side?d:w)+(side?-z*normal.getX(i):x))/repeat,((uv.getY(i)-.5)*(top?d:h)+y)/repeat)
      if(framing){
        const p=g.attributes.position
        const len=h>w?p.getY(i)*h:p.getX(i)*w
        const side=h>w?p.getX(i):p.getY(i)
        uv.setXY(i,.117+.111*(Math.abs(Math.floor(x*9+y*3))%8)+side*.084,len*.112)
      }
      const edge=y+(g.attributes.position.getY(i)*h)
      const shade=mat===1||mat===2?Math.max(.44,1-Math.exp(-Math.abs(edge-high))*.34-Math.exp(-Math.abs(edge)*.33)*.58):1
      c.push(color.r*shade,color.g*shade,color.b*shade)
    }
    g.setAttribute('color',new T.Float32BufferAttribute(c,3))
    g.scale(w,h,d).rotateX(rx).rotateZ(rz).rotateY(ry).translate(x,y,z)
    buckets[mat].push(g)
  }
  box(2,0xab9782,0,-1.48,0,32.6,4.2,20.8)
  box(4,0x7f6654,0,.7,0,32,.26,20)
  const slope=type===4?.86:type===2?.48:.67
  const pitch=Math.atan(slope)
  for(const s of [-1,1]){
    for(let j=-7;j<=7;j++){
      const x=j*2.12
      const breach=stage===2||stage===1&&j>1&&s===1
      const height=breach?1.7+Math.pow(Math.abs(j)/7,3)*5+rng()*3:high
      box(barn?2:1,breach?0x837665:wall,x,height/2,s*9.65,2.125,height,.83)
      if(!breach&&scars()<.6){
        for(let n=0;n<8;n++){
          const px=x+(scars()-.5)*1.8,py=1+scars()**2*5.8
          const size=scars()*.21+.09
          box(0,0x3d3732,px,py,s*10.078,size*1.5,size,.07,0,0,scars()*3)
        }
      }
      if(breach)box(2,0x564037,x,height,s*9.65,2.14,.5,.95,0,0,rng()*.36-.18)
    }
    for(let j=-5;j<=5;j++){
      const height=stage===2?1.8+4*rng()+(s<0?1.8:0):high+(5-Math.abs(j))*1.84*slope
      box(barn?2:1,stage===2?0x998673:wall,15.57*s,height/2,j*1.8,.91,height,1.81)
      if(stage!==2){
        const wallGeo=buckets[barn?2:1].at(-1),p=wallGeo.attributes.position
        for(let n=0;n<p.count;n++)if(p.getY(n)>0)p.setY(n,high+(10-Math.abs(p.getZ(n)))*slope+.17)
      }
    }
    for(let j=-5;j<=5;j++){
      const x=j*3.03
      if(stage===2||stage===1&&j>=0&&j<=4)continue
      box(0,beam,x,high+4.8*slope-.38,s*5.3,.46,.54,12.4/Math.cos(pitch),s*pitch)
    }
    for(let j=-8;j<=8;j++){
      if(stage===2)break
      const broken=stage===1&&j>=0&&j<=6
      const len=broken?1.6+rng()*6:11.52
      const start=broken&&s>0?11.52-len:0
      if(broken&&j>2&&s>0)continue
      box(3,broken?0x80614b:roof,j*2,high+(10-start-len*.5)*slope+.38,s*(start+len*.5),2.012,.53,len/Math.cos(pitch),s*pitch)
    }
    if(stage!==2){
      // Raised eaves, chipped courses and uneven ridge caps.
      for(let i=-16;i<=16;i++){
        if(stage&&i>0)continue
        const length=.68+scars()*.38,z=11.18+scars()*.25
        if(scars()>.09)box(3,scars()<.23?0x926a54:roof,i,high+(10-z)*slope+.56,s*z,.98,.32,length,s*pitch,0,scars()*.07)
        if(s===1)box(3,roof,i,high+10*slope+1.05,0,1.01,.4,1.04,0,0,scars()*.105)
        if(scars()<.21){
          const off=1+scars()*8
          box(3,0xd8b79c,i,high+(10-off)*slope+.61,s*off,.68,.18,.97,s*pitch,scars()*.31)
        }
      }
      // Gable trim, attic vents, lintels and iron wall ties.
      for(const d of [-1,1]){
        box(0,beam,s*16.13,high+4.63*slope,d*5.17,.56,.82,11.35/Math.cos(pitch),pitch*d)
        box(0,beam,s*16.09,high*.51,9.37*d,.46,high,.63)
        box(0,beam,s*16.08,high*.51,4.43*d,.49,high,.34)
        const zz=d*5.95
        box(0,0x3c342b,s*16.21,5,zz,.41,4.69,3.34)
        box(0,0x263033,s*16.45,5,zz,.18,4.2,2.92)
        box(0,0xb4a78b,s*16.58,5,zz,.15,4.23,.17)
        box(0,0xb4a78b,s*16.58,5.1,zz,.15,.17,2.97)
        box(0,stone,s*16.26,2.59,zz,1,.37,4.15)
      }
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
        for(const y of [1.1,high/2,high-.67])box(0,beam,edge/2-17,y,s*10.19,edge,.54,.48)
        for(let i=-2;i<=2;i++){
          if(stage===1&&s>0&&i>=0)continue
          box(0,beam,i*6.25,high/2,s*10.19,.48,high,.46)
        }
      }
      for(const x of [-11,-5,1,7,12.39]){
        if(stage===1&&s>0&&x>0)continue
        for(const y of high>16?[4.9,13.2]:[5.7]){
          if(x===1&&y<6)continue
          if(barn&&Math.abs(x)<9)continue
          const z=s*10.24
          box(0,0x3d332c,x,y,z,3.38,4.7,.34)
          box(0,0x0f1518,x,y,z+.21*s,2.95,4.25,.15)
          for(const side of [-1,1]){
            box(4,0x9a8361,x+side*1.55,y,z+.32*s,.24,4.53,.65)
            for(let row=0;row<3;row++){
              if(scars()<.2)continue
              box(0,scars()<.4?0x435052:0x283031,x+side*.75,y+1.4-row*1.4,z+.3*s,1.27,1.24,.06)
            }
          }
          box(0,0x7c7060,x,y-.67,z+.34*s,3,.12,.15)
          box(0,0x44392e,x,y+2.14,z+.38*s,3.61,.18,.73)
          for(const sign of [-1,1]){
            box(0,0x625543,x+sign*1.68,y+2.41,z+.34*s,.45,.85,.65)
            box(2,0xb69e8a,x+sign*1.58,y-2.67,z+.26*s,.49,.59,.68)
          }
          if(scars()<.16){
            for(const d of [-1,1])box(4,0xb19169,x,y+d*.55,z+.62*s,3.76,.36,.16,0,0,d*.51)
          }
          box(0,0xc6bf9b,x,y,z+.34*s,.17,4.3,.14)
          box(0,0x968676,x,y+.41,z+.33*s,3.06,.15,.16)
          box(0,stone,x,y-2.41,z+.13*s,3.96,.42,.98)
          box(0,0xbbaa8e,x,y+2.4,z,3.88,.42,.69)
          for(const side of [-1,1]){
            if(scars()<.13)continue
            const sag=scars()<.17?-.41:0
            box(0,shutter,x+side*2.18,y+sag,z,.94,4.46,.23,0,0,sag*.26*side)
            for(let n=0;n<9;n++)if(scars()>.1)box(0,shutter,x+side*2.18,y+sag-1.91+.47*n,z+.14*s,.9,.29,.12,s*.2)
            for(const h of [-1,1])box(0,0x39332b,x+side*2.22,y+h*1.49,z+.15*s,1.07,.17,.11)
          }
        }
      }
      if(stage===0||s<0){
        const w=barn?12:2.85,h=barn?10:doorHeight+.91
        box(0,beam,1,h*.5,s*10.26,w+.78,h+1,.5)
        box(4,0xd8b99e,1,h*.5,s*10.57,w,h,.29)
        for(let j=1;j<(barn?10:5);j++)box(0,0x33251c,1-w/2+j*w/(barn?10:5),h*.5,s*10.73,.045,h,.05)
        for(const y of [1.7,h-1])box(0,ash,1,y,s*10.78,w,.25,.21)
        box(0,0xb49456,2,3.36,s*10.81,.22,.22,.24)
        box(0,stone,1,.5,s*11.27,w+.8,.91,2.1)
        if(!barn)box(3,roof,1,h+1.4,s*11.1,4.68,.42,3.1,s*.31)
      }
      if(high>16&&stage===0){
        for(const x of [-9,7]){
          box(4,0xb59b84,x,high+4.4,s*6,4.63,4,4.62)
          box(0,0x243236,x,high+4.88,s*8.45,2.45,2.83,.28)
          box(0,0xa49a82,x,high+4.83,s*8.65,2.52,.21,.16)
          box(0,0xe9d6b3,x,high+4.88,s*8.64,.18,2.83,.15)
          for(const side of [-1,1])box(3,roof,x+side*1.38,high+6.88,s*6,3.47,.42,6,0,0,-side*.49)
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
    box(3,roof,stage?-9:0,high+10*slope+.78,0,stage?16:34,.62,.9)
    if(!barn){
      box(2,0xd4b5a0,-11,high+10*slope,2,2.45,9.4,2.52)
      box(0,stone,-11,high+10*slope+4.75,2,3.12,.62,3.11)
      for(const x of [-.66,.66])box(0,0x693e2b,-11+x,high+10*slope+5.66,2,.87,1.28,1.1)
    }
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
  group.name=['Casa de labranza','Casa de piedra','Granero','Cabaña','Casa de entramado','Taller rural'][type]
  for(const [i,pieces] of buckets.entries())if(pieces.length){
    const merged=mergeGeometries(pieces)
    const point=merged.attributes.position
    for(let n=0;n<point.count;n++){
      const x=point.getX(n),y=point.getY(n),z=point.getZ(n)
      const sag=Math.max(0,1-x*x/280)*Math.min(1,Math.max(0,y/high))**2
      point.setY(n,y-sag*(.58+.23*Math.cos(x*.33+type)+.12*Math.sin(z*.64)))
      point.setX(n,x+.015*y*Math.cos(type*7)+.038*Math.sin(y*.86))
    }
    merged.computeVertexNormals()
    const m=new T.Mesh(merged,mats[i])
    m.castShadow=m.receiveShadow=true;group.add(m)
  }
  cache.set(key,group)
  return group.clone()
}

export function villageScene(scene){
  const buildings=houses.map(({x,z,w,h},i)=>{
    const type=(i*5+Math.floor(i/5)+Math.floor(x/342)+60)%6
    const root=new T.Group()
    root.position.set(x,altitude(x,z),z)
    root.rotation.y=orientation(x,z)
    root.scale.set(w/32,.98+w/1500,h/20)
    const stage=Math.abs(Math.sin(x*2.71+z))>.94||Math.abs(x+382)<6&&z<0?1:0
    root.add(cottage(type,stage));scene.add(root)
    return {root,x,z,type,stage,hp:stage?62:100}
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
          b.stage=stage;b.root.clear();b.root.add(cottage(b.type,stage))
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
