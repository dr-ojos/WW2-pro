import * as T from 'three'
import {bocage,H,lane,random,river,road} from './world.js'
import {deadwood} from './deadwood.js'
import {barkMaps} from './farm.js'
import {deepenShade} from './shade.js'

// A tussock of folded blades. The outer leaves curl down, while long
// vertical flower stems carry last season's dark brown seed heads.
function sedge(seed,tall){
  const r=random(seed),pos=[],colors=[],indices=[]
  function blade(x,z,a,h,reach,w,droop,tint){
    const base=pos.length/3,dx=Math.cos(a),dz=Math.sin(a)
    for(let i=0;i<=3;i++){
      const t=i/3,d=reach*t*(.23+.77*t),y=h*t-droop*t**3
      const width=w*(1-.98*t**2)
      for(const sign of [-1,1]){
        pos.push(x+d*dx+sign*dz*width,y+sign*.29*width,z+d*dz-sign*dx*width)
        const color=new T.Color(tint).multiplyScalar(.18+1.04*t)
        colors.push(color.r,color.g,color.b)
      }
      const j=base+2*i
      if(i)indices.push(j-2,j-1,j,j-1,j+1,j)
    }
  }
  for(let i=0;i<16;i++){
    const a=i*2.4+r(),reach=.09+r()*.38,h=.78+r()*.4-.53*reach
    blade(Math.cos(a)*reach*.39,Math.sin(a)*reach*.39,a,h,reach,.029+r()*.026,
      reach*(tall?.51:1.13),[0xabb561,0xc8bc71,0x9ca055,0xaca254,0xe3d393][i%5])
  }
  if(tall)for(let i=0;i<5;i++){
    const a=r()*6.28,x=r()*.39-.195,z=r()*.39-.195,h=.82+r()*.34
    blade(x,z,a,h,.131,.013,0,0xc6b26a)
    const start=pos.length/3
    for(let j=0;j<3;j++)for(let k=0;k<4;k++){
      const rad=j===2?.009:.031,angle=k*Math.PI*.5
      pos.push(x+Math.cos(a)*(.113+j*.013)+rad*Math.sin(angle),h-.056+.082*j,
        z+Math.sin(a)*(.113+j*.013)+rad*Math.cos(angle))
      colors.push(.35,.18,.068)
      if(j){
        const p=start+j*4+k,q=start+j*4+(k+1)%4
        indices.push(p-4,q-4,p,q-4,q,p)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(indices);g.computeVertexNormals()
  return g
}

export function plantShore(bank,put,shadows,plants,bays){
  const r=random(197744),plain=bocage.plain
  const reed=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  reed.userData.wind='reed'
  reed.onBeforeCompile=s=>{
    deepenShade(s,.53)
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      normal=normalize(normal*faceDirection+vec3(0.,.46,.12));
    `)
  }
  const sedges=[sedge(671,false),sedge(452,true)]
  const timber=new T.MeshStandardMaterial({...barkMaps,vertexColors:true,roughness:.9})
  const logs=[deadwood('log',false,0),deadwood('log',false,1)]
  const clear=(x,z)=>Math.abs(z)<H/2&&Math.abs(z-lane(z).z)>32&&!road(x,z)&&
    !bays.some(b=>Math.abs(b.x-x)<13&&Math.abs(b.z-z)<18)
  for(const side of [-1,1]){
    const shore=(z,d)=>river(z)+side*(plain.width(z,side)+d)
    // Beds are made of several smaller patches, separated by bare mud.
    // Follow the curve of the shore, letting the outer tips stand in water.
    for(let z=-H/2;z<H/2;z+=5+r()*12){
      const {rock,marsh,bar}=plain.bank(z,side)
      if(r()>.34+.63*marsh-.14*rock)continue
      const long=5+r()*16,depth=2+r()*(4+7*marsh),base=-2+r()*(10+9*bar)
      const tall=r()<.21+.69*marsh
      const tone=new T.Color([0xc9bf92,0xb2c591,0xd3bf8a,0xa2bc76][Math.floor(4*r())])
      const h=(tall?3.1:1.7)+r()*(1.5+1.6*marsh)
      for(let j=0;j<9+long*depth*.116;j++){
        const a=r()*6.28,t=Math.sqrt(r()),pz=z+Math.sin(a)*long*t
        const d=base+Math.cos(a)*depth*t,px=shore(pz,d)
        if(d< -6||!clear(px,pz))continue
        const height=h*(1.21-.53*t)*(.62+r()*.86),w=height*(.71+r()*.52)
        const color=tone.clone().multiplyScalar(.46+r()*.64)
        put(px,-.14,pz,w,height,w,color,0,r()*6.28,0,sedges[tall&&r()<.58?1:0],reed)
        shadows.push([px,pz,w*.74,null,.45])
        if(d<5)bank.shade(px,pz,w*1.41)
      }
    }
    // Wet hollows behind the first bank carry detached reed beds. Leave
    // wide stretches of the opposite meadow open and add scattered scrub.
    const scatter=random(2507+side)
    for(let z=-H/2;z<H/2;z+=16+scatter()*25){
      const {marsh,copse}=plain.bank(z,side)
      if(scatter()>.33+.62*marsh+.26*copse)continue
      const depth=9+scatter()*(23+16*marsh),length=9+scatter()*19
      const color=new T.Color(scatter()<.55?0x9ab274:0xd1a460)
      for(let j=0;j<18+marsh*26;j++){
        const a=scatter()*6.28,t=Math.sqrt(scatter()),pz=z+length*t*Math.sin(a)
        const d=depth+t*Math.cos(a)*(6+marsh*13),x=shore(pz,d)
        if(!clear(x,pz))continue
        const w=(3+scatter()*4)*(1.2-.47*t),h=w*(.4+.53*marsh)
        if(j<4&&scatter()<.47+.43*copse){
          plants.push({type:3,x,z:pz,h:w,size:w*1.65,color:0xa2b789,spin:scatter()*6.28})
        }else{
          put(x,-.12,pz,w,h,w,color.clone().multiplyScalar(.58+.48*scatter()),0,scatter()*6.28,0,
            sedges[marsh>.59&&scatter()<.74?1:0],reed)
          shadows.push([x,pz,w*.67,null,.43])
        }
      }
    }
    for(let z=-H/2;z<H/2;z+=3+r()*7){
      const {rock,marsh,copse}=plain.bank(z,side)
      if(r()<.13+.83*rock){
        const d=(r()-.45)*(12+rock*13),x=shore(z,d)
        const w=1.36+r()**1.6*(4.4+10*rock)
        if(clear(x,z))bank.cluster(x,z,side,w,1.2+r()*2.7,2+r()*5,r()*3.14)
      }
      if(r()<.21+.61*copse-.14*marsh){
        const count=1+Math.floor(r()*(2+5*copse))
        for(let i=0;i<count;i++){
          const pz=z+(r()-.5)*26,x=shore(pz,4+r()*(i?33:18))
          if(!clear(x,pz))continue
          const tree=i===0&&r()<.45+.49*copse&&Math.abs(pz-lane(pz).z)>46
          const size=tree?12+r()*15:3+r()*7.6
          const color=new T.Color(tree?0xb5be9a:0xc2ca8d).multiplyScalar(.62+r()*.55)
          plants.push({type:tree?0:3,x,z:pz,h:size*(tree?1.14:.81),size,color,spin:r()*6.28})
          bank.shade(x,pz,size*1.25)
        }
      }
    }
    // Fractures leave blocks of different sizes on the outside of a bend.
    for(let z=-H/2;z<H/2;z+=14+scatter()*32){
      const {rock,bar}=plain.bank(z,side)
      const outcrop=rock>.44&&scatter()<rock
      const n=outcrop?7:2
      for(let i=0;i<n;i++){
        const pz=z+(scatter()-.5)*18,x=shore(pz,scatter()*(outcrop?24:11+bar*11)-3)
        const w=outcrop?3+scatter()**1.5*12:.4+scatter()*2.6
        if(clear(x,pz))bank.cluster(x,pz,side,w,outcrop?3.38:1.3,4+scatter()*3,side*.31+scatter()*.64)
      }
    }
    for(let z=-H/2+37;z<H/2;z+=64+r()*147){
      const x=shore(z,2+r()*4),length=9+r()*15
      if(!clear(x,z)||Math.abs(z-lane(z).z)<51)continue
      const angle=Math.atan2(-side*(4+r()*10),r()*26-13)
      put(x,.42,z,length*.82,length,length*.82,0x86745e,Math.PI*.5+.047,angle,0,logs[r()<.5?0:1],timber)
      for(let i=0;i<length*.86;i+=2){
        const a=x+Math.sin(angle)*i,b=z+Math.cos(angle)*i
        shadows.push([a,b,2.2,null,.54]);bank.shade(a,b,2.6)
      }
    }
  }
  return [reed,timber]
}
