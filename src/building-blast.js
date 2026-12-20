import {Vector4} from 'three'
import {random,clamp} from './world.js'
import {firelight} from './flames.js'
import {windAt} from './wind.js'

const wind=new Vector4()
export const feedTime=10
const period=5.8
export const plumeLife=feedTime+period

// Dust shed by the rising fragments, then a heavier front of crushed masonry.
// The 25-frame expansion plays once. The drifting smoke uses a separate loop.
function eruption(e,t,puff){
  const {x,y,z,size:s}=e,r=random(e.seed+961)
  for(let j=0;j<9;j++){
    const a=j*2.4+r()*.75,reach=s*(7+r()*14),lift=s*(8+r()*18)
    const lag=r()*.085,age=t-lag,scale=s*(.72+r()*.55)
    if(age<0)continue
    for(let k=0;k<4;k++){
      const f=.34+.22*k,u=Math.max(0,age-.03*k)
      const d=f*reach*(1-Math.exp(-u*5.6))
      const h=f*lift*(1-Math.exp(-u*5.2))-13*u*u
      const w=scale*(4.8+12*u)*(1.33-.68*f)
      const alpha=Math.min(1,u*20)*Math.max(0,1-u/1.36)**1.4
      if(h<0||!alpha)continue
      puff(x+Math.cos(a)*d,y+h,z+Math.sin(a)*d,w,w*1.35,alpha,
        j%2?0x94826e:0x5c524b,Math.sin(a)*.67,-.03-u*.38,j*6+u*16+k)
    }
  }
  for(let i=0;i<7;i++){
    const a=i*2.4+r()*.67,u=(t-.05-r()*.18)/2.4
    const radius=s*(7+r()*9),scale=s*(.78+r()*.42)
    if(u<=0||u>=1)continue
    const d=radius*(1-Math.exp(-u*9)),w=scale*(14+u*26)
    puff(x+d*Math.cos(a)+u*4,y+3+s*u*7,z+d*Math.sin(a),w,w*.86,
      Math.min(1,u*9)*(1-u)**1.3,i%3?0xb29e83:0x827567,.38*Math.sin(a),0,24*Math.sqrt(u))
  }
}

function plume(e,t,puff){
  const {x,y,z,size:s,stop,structure}=e,r=random(e.seed+764)
  // The first billows shoot out of the breach. Successive parcels feed a
  // narrower stem which bends, broadens and thins as the gases cool.
  for(let j=0;j<36;j++){
    const head=j<7,phase=r(),a=r()*6.28,scale=.81+r()*.41,lift=.87+r()*.28
    const delay=head?.025*j:.16+(j-7+phase)*period/29
    if(t<delay)continue
    const age=head?t-delay:(t-delay)%period,born=t-age
    if(age>=period||(!head&&born>=stop))continue
    const u=age/period,roll=1-Math.exp(-age*3.6)
    const feed=head?1:clamp((feedTime-born)/2.2,0,1)
    const opacity=feed*Math.min(1,age*9)*(1-u)**(head?.93:.72)
    const spread=(head?11:3.1)*roll+age*1.48
    const radius=spread*scale*s
    const height=lift*((head?22:5)*roll+age*13)*s
    const w=((head?15:10)+roll*13+age*6.4)*scale*s
    // Sample the gust at emission, without changing the live tree uniforms.
    windAt(e.when+born,wind)
    const travel=age*(2.3+age*.88)*wind.w
    const dx=wind.y*travel+radius*Math.cos(a+age*.39)
    const dz=wind.z*travel+radius*Math.sin(a+age*.39)
    const shade=head?0x82786c:phase<.32?0x5e5953:0x413d3b
    const source=head?y:structure.source+(y-structure.source)*Math.exp(-born*1.8)
    puff(x+dx,source+height,z+dz,w,w*(1.12+phase*.24),opacity,shade,
      .48*Math.sin(a+age*.58),-.025-u*u*.68,phase*64+age*(7+4*phase))
  }
}

export function buildingBlast(e,t,puff,glow,flames,light){
  const {x,y,z,size:s}=e
  if(t<1.2){
    const u=t/1.2,flash=Math.max(0,1-t/.39)**3
    const intensity=6100*s*s*flash
    if(intensity>light.intensity){light.position.set(x,y+4,z);light.intensity=intensity}
    glow(x,y+4,z,57*s,43*s,flash*.82,0xff9946,0,1)
    glow(x,y+3,z,23*s,20*s,flash*1.18,0xffefbf,0,.47)
    const w=s*(14+32*(1-Math.exp(-t*16)))
    const flip=e.seed&1?1:-1
    flames(x,y+w*.24+u*12,z,w,w*.94,flip*.14,.5,
      1-clamp((u-.44)/.56,0,1),1.6+22.4*(1.48*u-.48*u*u),flip,2)
    firelight(flames,glow,e,t,light)
  }
  if(t<2.65)eruption(e,t,puff)
  plume(e,t,puff)
}
