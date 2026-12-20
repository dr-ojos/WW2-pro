import {block,masonryFinish} from './street-stone.js'
import {apronGLSL} from './courtyards.js'
import {railway} from './railway.js'
import * as T from 'three'
import {streets,plazas,monuments,railways,segments,gap,plaza,wallDistance,nearRails} from './stalingrad-map.js'
import {power,span,fallenPower,fallenLamp} from './utility.js'
import {altitude,random,houses,ruins} from './world.js'

// Paint all sidewalks before the carriageways so the curb never crosses a junction.
// RGB separates asphalt, setts and pedestrian paving. The shader adds mortar at
// world resolution, independent of the relatively coarse network mask.
export function pavingMap(){
  const c=document.createElement('canvas')
  c.width=3600;c.height=2400
  const ctx=c.getContext('2d')
  ctx.fillStyle='black';ctx.fillRect(0,0,c.width,c.height);ctx.translate(1800,1200)
  ctx.lineCap=ctx.lineJoin='round'
  for(const edge of [true,false])for(const s of streets){
    ctx.strokeStyle=edge?'blue':s.width>=29?'red':'lime'
    ctx.lineWidth=s.width+(edge?(s.width>16?13:6):0)
    ctx.beginPath();for(const [x,z] of s.points)ctx.lineTo(x,z)
    ctx.stroke()
  }
  for(const p of plazas){
    ctx.fillStyle='blue';ctx.fillRect(p.x-p.w/2,p.z-p.h/2,p.w,p.h)
    ctx.fillStyle='lime';ctx.fillRect(p.x-p.w/2+10,p.z-p.h/2+10,p.w-20,p.h-20)
    ctx.lineWidth=2;ctx.strokeStyle='blue'
    if(p.z===800){
      // Broad pedestrian promenade and a double stone border.
      for(const inset of [16,21])ctx.strokeRect(p.x-p.w/2+inset,p.z-p.h/2+inset,p.w-2*inset,p.h-2*inset)
      ctx.fillStyle='blue';ctx.fillRect(p.x-9,p.z-p.h/2,18,p.h)
    }
    for(const m of monuments){
      if(Math.abs(m.x-p.x)>p.w/2)continue
      ctx.beginPath();ctx.arc(m.x,m.z,m.r+5,0,Math.PI*2);ctx.stroke()
    }
  }
  for(const rail of railways){
    ctx.strokeStyle='#ff00ff';ctx.lineWidth=10.5;ctx.beginPath()
    for(const [x,z] of rail)ctx.lineTo(x,z)
    ctx.stroke()
  }
  return new T.CanvasTexture(c)
}
export const pavingGLSL=`
  vec3 pavement=texture2D(urbanMap,vMapUv).rgb;
  vec2 metres=vMapUv*vec2(3600.,2400.);
  ${apronGLSL}
  float ballast=min(pavement.r,pavement.b);
  float walkway=pavement.b-ballast;
  vec2 row=metres/mix(vec2(1.24,.78),vec2(4.4,3.),walkway);
  row.x+=mod(floor(row.y),2.)*.5*(1.-walkway);
  vec2 pixel=fwidth(row);
  vec2 edge=abs(fract(row)-.5);
  float seam=smoothstep(.37,.49,max(edge.x,edge.y));
  float fade=1.-smoothstep(.22,1.18,max(pixel.x,pixel.y));
  vec2 tileId=floor(row);
  float variation=fract(sin(dot(tileId,vec2(17.13,74.81)))*2313.76);
  vec3 stones=mix(vec3(.23,.211,.186),vec3(.39,.368,.328),walkway);
  stones*=.89+fade*(.42*(variation-.5)-.49*seam);
  vec3 tar=vec3(.075,.078,.08)*(.57+.86*grit.b);
  vec3 paving=mix(stones,tar,pavement.r);
  float scars=smoothstep(.58,.74,.53*sod.g+.47*field.r+.22*(grit.b-.5));
  float intact=clamp(dot(pavement,vec3(1.)),0.,1.)*(.94-.51*scars);
  paving*=.47+.65*field.g+.46*grit.b-.22*depth;
  paving*=1.-.55*smoothstep(.63,.77,sod.g*.69+field.r*.31+.15*(grit.b-.5));
  float gravel=texture2D(wearTex,metres*.46).g;
  vec3 bedStone=vec3(.113,.096,.081)*(.26+1.55*gravel+.65*(grit.g-.5));
  paving=mix(paving,bedStone,smoothstep(.14,.82,ballast+.32*(grit.r-.5)));
  base=mix(base,paving,intact*(1.-water*.68)*(1.-.83*ash));
`

export function avenues(put,shadows,ties,box,plants,stoneMesh){
  const r=random(194210),cylinder=new T.CylinderGeometry(.5,.5,1,24)
  const cone=new T.CylinderGeometry(.16,.5,1,4),globe=new T.SphereGeometry(.5,9,7)
  const light=0xbeb7a4,stone=0x8b8377,dark=0x433f3b,iron=0x282c2c
  const lines=streets.flatMap(s=>segments(s.points).map(l=>({...l,r:s.width/2})))
  // Raised granite curbs, cast iron posts and double lanterns along major avenues.
  for(const l of lines){
    const sign=side=>Math.atan2(side*l.dx,-side*l.dz)
    const n=Math.ceil(l.length/5)
    for(const side of [-1,1])for(let i=0;i<n;i++){
      const f=(i+.5)*l.length/n
      const x=l.x+l.dx*f-side*(l.r+.32)*l.dz,z=l.z+l.dz*f+side*(l.r+.32)*l.dx
      if(plaza(x,z)||nearRails(x,z,4)||lines.some(other=>other!==l&&gap(x,z,other)<2))continue
      if(r()>.04){
        const slope=(altitude(x+l.dx*2,z+l.dz*2)-altitude(x-l.dx*2,z-l.dz*2))/4
        put(x,.17,z,l.length/n-.08,.43,.74,r()>.25?0x756f65:0x908779,0,-l.angle,Math.atan(slope),box,masonryFinish)
      }
      if(l.r<14||i%16!==7)continue
      const px=x-side*2*l.dz,pz=z+side*2*l.dx
      const tall=r()>.17
      if(Math.sin(px*.131+pz*.47)<-.44&&!nearRails(px,pz,22)&&!ruins.some(b=>wallDistance(b,px,pz)<14)){
        fallenLamp(put,shadows,px,pz,l,side)
        continue
      }
      const lamp=put.prop('lamp',px,pz,1.16,1.16,0,()=>{
        put(px,1.2,pz,1.16,2.4,1.16,iron,0,0,0,cylinder)
        put(px,tall?8:4,pz,.44,tall?16:8,.44,iron,0,0,0,cylinder)
        if(!tall)return
        put(px,15,pz,5,.29,.29,iron,0,-sign(side))
        for(const a of [-2,2]){
          const u=px-a*l.dz,v=pz+a*l.dx
          put(u,16.1,v,1.34,2.1,1.34,0xd6c8a6,0,0,0,globe)
          put(u,17.1,v,1.65,.4,1.65,iron,0,0,0,cone)
        }
      })
      lamp.glass=tall
    }
  }
  // Remnants of the overhead network run along the east-west boulevards.
  for(const l of lines){
    if(l.r<14||Math.abs(l.dx)<.87)continue
    let last
    for(let t=38;t<l.length;t+=67){
      const x=l.x+t*l.dx+l.dz*(l.r+5),z=l.z+t*l.dz-l.dx*(l.r+5)
      if(plaza(x,z)||nearRails(x,z,4)||lines.some(o=>o!==l&&gap(x,z,o)<4)){last=null;continue}
      const lean=(r()-.5)*.12
      const n=Math.floor(t/67)
      const broken=r()<.21||(n+Math.round(l.z/109))%4===1
      let post
      const prop=put.prop('pole',x,z,.67,.67,0,()=>{
        post=power(put,shadows,x,z,lean,broken,n)
      })
      if(broken&&!nearRails(x,z,23))fallenPower(put,shadows,x,z,l.r)
      prop.lean=lean
      post.prop=prop
      if(last)put.cable(last,post,()=>span(put,last,post))
      last=post
    }
  }
  function planter(x,z,size){
    if(houses.some(b=>wallDistance(b,x,z)<10)||monuments.some(m=>Math.hypot(x-m.x,z-m.z)<m.r+9))return
    const len=15
    put(x,.22,z,len,.52,7,0x524237,0,0,0,box,masonryFinish)
    for(const s of [-1,1]){
      put.prop('wall',x,z+s*3.65,len+.8,.6,0,()=>{
        for(let j=-2;j<=2;j++)put(x+j*3.16,.43,z+s*3.65,3.14,.89,.62,0x766e61,0,0,.018*Math.sin(j+x),block,masonryFinish)
      })
      put.prop('wall',x+s*len/2,z,.6,7,0,()=>{
        for(let j=-1;j<=1;j++)put(x+s*len/2,.43,z+j*2.33,2.31,.89,.62,0x766e61,0,Math.PI/2,.018*Math.sin(j+z),block,masonryFinish)
      })
      plants.push({type:3,x:x+s*4,z,size:3.5,color:0xb99659,h:3.2,width:5,spin:r()*6})
    }
    plants.push({type:0,burn:Math.sin(x*.17+z)>.04,x,z,size,h:size*1.14,width:size*.84,color:r()>.5?0xe5b36c:0xbaad73,spin:r()*6})
    shadows.push([x,z,10,null,.71])
  }
  for(const p of plazas){
    for(const s of [-1,1])for(const side of [-1,1]){
      const x=p.x+side*(p.w/2-13),z=p.z+s*(p.h/2-13)
      if(lines.some(l=>gap(x,z,l)<4))continue
      put.prop('lamp',x,z,2.3,2.3,0,()=>{
        put(x,1.6,z,2.3,3.2,2.3,iron,0,0,0,cylinder)
        put(x,9,z,.65,18,.65,iron,0,0,0,cylinder)
        for(const i of [-1,0,1]){
          if(i)put(x+i*1.2,16,z,3.2,.35,.35,iron,0,0,i*.72)
          put(x+i*2.4,i?18:19.8,z,2.32,2.44,2.32,0xefe1be,0,0,0,globe)
        }
      })
    }
    for(const side of [-1,1])for(const j of [-2,-1,0,1,2]){
      const x=p.x+(j+.5)*p.w*.155,z=p.z+side*(p.h/2-8)
      if(lines.some(l=>gap(x,z,l)<5)||r()<.21)continue
      planter(x,z,11+r()*9)
    }
  }
  // A planted strip beside the assembly avenue.
  for(const x of [-465,-394,-283,-239,-187])planter(x,-33,12+r()*6)
  railway(put,shadows,box,ties,stoneMesh)
  for(const p of plazas){
    for(const s of [-1,1])for(let i=-2;i<=2;i++){
      const x=p.x+i*p.w*.17,z=p.z+s*(p.h/2-8)
      if(lines.some(l=>gap(x,z,l)<3))continue
      put.prop('bench',x,z,9,2.4,0,()=>{
        for(const d of [-3,3])put(x+d,.64,z,.49,1.36,2.1,iron)
        for(let j=0;j<3;j++)put(x,1.42,z+j*.73-.73,9,.25,.67,0x614634)
        for(let j=0;j<3;j++)put(x,1.83+j*.55,z+s*1.1,9,.46,.23,0x634635)
      })
      shadows.push([x,z,6,null,.73])
    }
  }
  for(const {x,z,kind} of monuments){
    const base=altitude(x,z)
    const piece=(px,y,pz,w,h,d,c,geo=box,angle=0)=>put(x+px,base+y-altitude(x+px,z+pz),z+pz,w,h,d,c,0,angle,0,geo)
    if(kind==='fountain'){
      piece(0,.52,0,25,1.04,25,stone,cylinder)
      piece(0,1.1,0,22,.21,22,0x464642,cylinder)
      for(let j=0;j<36;j++){
        const t=j*Math.PI/18
        if(j!==8&&j!==9)piece(11.8*Math.cos(t),1.38,11.8*Math.sin(t),1.64,1.42,2.08,light,box,-t)
      }
      piece(0,2.1,0,4,3.9,4,stone,cylinder)
      piece(0,4.4,0,11,.84,11,light,cylinder)
      piece(0,5.8,0,2.7,2.5,2.7,stone,cylinder)
      piece(0,7.1,0,5,.66,5,light,cylinder)
    }else{
      for(let i=0;i<4;i++)piece(0,.36+i*.71,0,21-2.7*i,.74,21-2.7*i,stone)
      piece(0,5,0,9,5,9,0x66504a)
      piece(0,7.6,0,11,.72,11,light)
      piece(0,5,4.55,5.8,2.8,.22,iron)
      const h=kind==='obelisk'?24:10
      piece(0,8+h/2,0,11,h,11,0x9a7962,cone,Math.PI/4)
      piece(0,8+h,0,1.48,1,1.48,0x645049)
    }
    shadows.push([x,z,24,null,.75])
  }
}
